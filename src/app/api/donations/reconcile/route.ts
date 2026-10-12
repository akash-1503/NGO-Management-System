
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DonationStatus, Role } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";
import { razorpay } from "../../../../lib/razorpay";

export const runtime = "nodejs";

const PAGE_SIZE = 100;
const MAX_PAGES = 5;

type RazorpayOrderPayment = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
  captured?: boolean;
};

type RazorpayPaymentsResponse = {
  items?: RazorpayOrderPayment[];
  count?: number;
};

type ReconciliationStatus =
  | "MATCHED"
  | "AMOUNT_MISMATCH"
  | "PENDING"
  | "MISSING_PAYMENT"
  | "MULTIPLE_CAPTURED_PAYMENTS"
  | "REFUND_REVIEW";

function amountInPaise(amount: unknown): number | null {
  const rupees = Number(amount);

  if (!Number.isFinite(rupees) || rupees <= 0) {
    return null;
  }

  const paise = Math.round(rupees * 100);

  return Number.isSafeInteger(paise) ? paise : null;
}

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate the current user.
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return jsonError("Please log in.", 401);
    }

    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return jsonError("Invalid or expired session.", 401);
    }

    if (!payload?.id) {
      return jsonError("Invalid authentication token.", 401);
    }

    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        isDeleted: false,
      },
      select: {
        id: true,
        role: true,
        status: true,
        ngoId: true,
      },
    });

    if (!user) {
      return jsonError("User account not found.", 404);
    }

    if (user.status !== "ACTIVE") {
      return jsonError("Your account is not active.", 403);
    }

    if (user.role !== Role.USER || !user.ngoId) {
      return jsonError(
        "Not authorized to reconcile this donation.",
        403
      );
    }

    // 2. Validate the requested donation ID.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid JSON request body.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonError("Invalid request data.", 400);
    }

    const donationId = (body as Record<string, unknown>).donationId;

    if (
      typeof donationId !== "string" ||
      !donationId.trim() ||
      donationId.length > 128
    ) {
      return jsonError("A valid donationId is required.", 400);
    }

    // 3. Restrict access to this donor's donation in their NGO.
    const donation = await prisma.donation.findFirst({
      where: {
        id: donationId.trim(),
        userId: user.id,
        ngoId: user.ngoId,
        donationMode: "ONLINE",
      },
    });

    if (!donation) {
      return jsonError("Donation not found.", 404);
    }

    if (!donation.razorpayOrderId) {
      return NextResponse.json(
        {
          success: true,
          message: "No Razorpay order is attached to this donation.",
          data: {
            donationId: donation.id,
            status: donation.status,
            reconciliationStatus: "MISSING_PAYMENT" satisfies ReconciliationStatus,
            checkedPaymentCount: 0,
          },
        },
        { status: 200 }
      );
    }

    const expectedPaise = amountInPaise(donation.amount);

    if (expectedPaise === null) {
      console.error("Invalid stored donation amount.", {
        donationId: donation.id,
      });

      return jsonError("Stored donation amount is invalid.", 500);
    }

    // 4. Fetch payment attempts page by page.
    // Do not conclude that a payment is missing or failed if the
    // maximum number of pages is reached before the last page.
    const payments: RazorpayOrderPayment[] = [];
    let paginationComplete = false;

    for (let page = 0; page < MAX_PAGES; page++) {
      const skip = page * PAGE_SIZE;

      const fetchPayments = razorpay.orders.fetchPayments as unknown as (
        orderId: string,
        options: { count: number; skip: number }
      ) => Promise<RazorpayPaymentsResponse>;

      const response = await fetchPayments(
        donation.razorpayOrderId,
        {
          count: PAGE_SIZE,
          skip,
        }
      );

      const items = response.items ?? [];

      if (!Array.isArray(items)) {
        throw new Error("Invalid Razorpay payments response.");
      }

      payments.push(...items);

      if (items.length < PAGE_SIZE) {
        paginationComplete = true;
        break;
      }
    }

    // The API returned a full final page at the cap. There may be
    // more records, so this result must not be treated as exhaustive.
    const capturedPayments = payments.filter(
      (payment) =>
        payment.order_id === donation.razorpayOrderId &&
        payment.status === "captured"
    );

    // 5. Multiple captured payments require investigation.
    // Do not arbitrarily select one or overwrite a successful record.
    if (capturedPayments.length > 1) {
      console.error("Multiple captured payments for one donation order.", {
        donationId: donation.id,
        orderId: donation.razorpayOrderId,
        paymentIds: capturedPayments.map((payment) => payment.id),
      });

      return NextResponse.json({
        success: true,
        message:
          "Multiple captured payments were found. Manual review is required.",
        data: {
          donationId: donation.id,
          status: donation.status,
          reconciliationStatus:
            "MULTIPLE_CAPTURED_PAYMENTS" satisfies ReconciliationStatus,
          checkedPaymentCount: payments.length,
          paginationComplete,
          capturedPaymentIds: capturedPayments.map(
            (payment) => payment.id
          ),
        },
      });
    }

    const capturedPayment = capturedPayments[0];

    if (capturedPayment) {
      // 6. Verify currency and amount before changing the database.
      if (
        capturedPayment.currency !== "INR" ||
        !Number.isSafeInteger(capturedPayment.amount) ||
        capturedPayment.amount !== expectedPaise
      ) {
        console.error("Razorpay amount/currency mismatch.", {
          donationId: donation.id,
          orderId: donation.razorpayOrderId,
          paymentId: capturedPayment.id,
        });

        return NextResponse.json({
          success: true,
          message:
            "Captured payment does not match the stored donation amount or currency.",
          data: {
            donationId: donation.id,
            status: donation.status,
            reconciliationStatus:
              "AMOUNT_MISMATCH" satisfies ReconciliationStatus,
            checkedPaymentCount: payments.length,
            paginationComplete,
          },
        });
      }

      // Do not re-activate a refunded donation.
      if (donation.status === DonationStatus.REFUNDED) {
        return NextResponse.json({
          success: true,
          message:
            "A captured payment exists for a refunded donation. Manual refund review is required.",
          data: {
            donationId: donation.id,
            status: donation.status,
            reconciliationStatus:
              "REFUND_REVIEW" satisfies ReconciliationStatus,
            razorpayPaymentId: capturedPayment.id,
            checkedPaymentCount: payments.length,
            paginationComplete,
          },
        });
      }

      // A successful donation must not be reassigned to a different payment.
      if (donation.status === DonationStatus.SUCCESS) {
        if (donation.razorpayPaymentId !== capturedPayment.id) {
          console.error("Successful donation payment ID conflict.", {
            donationId: donation.id,
            existingPaymentId: donation.razorpayPaymentId,
            discoveredPaymentId: capturedPayment.id,
          });

          return NextResponse.json(
            {
              success: false,
              message:
                "The successful donation is linked to a different payment. Manual review is required.",
              data: {
                donationId: donation.id,
                reconciliationStatus:
                  "MULTIPLE_CAPTURED_PAYMENTS" satisfies ReconciliationStatus,
              },
            },
            { status: 409 }
          );
        }

        return NextResponse.json({
          success: true,
          message: "Donation and captured payment match.",
          data: {
            donationId: donation.id,
            status: donation.status,
            reconciliationStatus:
              "MATCHED" satisfies ReconciliationStatus,
            razorpayPaymentId: capturedPayment.id,
            checkedPaymentCount: payments.length,
            paginationComplete,
          },
        });
      }

      // 7. Conditionally update only unresolved donation states.
      // The same payment ID is allowed for an idempotent retry.
      const result = await prisma.donation.updateMany({
        where: {
          id: donation.id,
          userId: user.id,
          ngoId: user.ngoId,
          donationMode: "ONLINE",
          razorpayOrderId: donation.razorpayOrderId,
          status: {
            in: [
              DonationStatus.PENDING,
              DonationStatus.FAILED,
            ],
          },
          OR: [
            { razorpayPaymentId: null },
            { razorpayPaymentId: capturedPayment.id },
          ],
        },
        data: {
          status: DonationStatus.SUCCESS,
          razorpayPaymentId: capturedPayment.id,
          transactionId: capturedPayment.id,
        },
      });

      if (result.count === 1) {
        return NextResponse.json({
          success: true,
          message: "Captured payment reconciled successfully.",
          data: {
            donationId: donation.id,
            status: DonationStatus.SUCCESS,
            reconciliationStatus:
              "MATCHED" satisfies ReconciliationStatus,
            razorpayPaymentId: capturedPayment.id,
            checkedPaymentCount: payments.length,
            paginationComplete,
          },
        });
      }

      // Another request may have updated the donation concurrently.
      const latest = await prisma.donation.findFirst({
        where: {
          id: donation.id,
          userId: user.id,
          ngoId: user.ngoId,
        },
        select: {
          status: true,
          razorpayPaymentId: true,
        },
      });

      if (
        latest?.status === DonationStatus.SUCCESS &&
        latest.razorpayPaymentId === capturedPayment.id
      ) {
        return NextResponse.json({
          success: true,
          message: "Payment was already reconciled.",
          data: {
            donationId: donation.id,
            status: latest.status,
            reconciliationStatus:
              "MATCHED" satisfies ReconciliationStatus,
            razorpayPaymentId: latest.razorpayPaymentId,
            checkedPaymentCount: payments.length,
            paginationComplete,
          },
        });
      }

      return NextResponse.json(
        {
          success: false,
          message:
            "Donation changed during reconciliation. Check its status.",
        },
        { status: 409 }
      );
    }

    // 8. Do not classify an incomplete payment list as missing or failed.
    if (!paginationComplete) {
      return NextResponse.json({
        success: true,
        message:
          "Reconciliation was incomplete because the payment page limit was reached.",
        data: {
          donationId: donation.id,
          status: donation.status,
          reconciliationStatus:
            "PENDING" satisfies ReconciliationStatus,
          checkedPaymentCount: payments.length,
          paginationComplete: false,
        },
      });
    }

    // 9. If no captured payment exists, determine whether all attempts
    // failed. Do not mark FAILED when an attempt is pending, authorized,
    // unknown, or missing.
    const hasPayments = payments.length > 0;

    const allAttemptsFailed =
      hasPayments &&
      payments.every(
        (payment) =>
          payment.order_id === donation.razorpayOrderId &&
          payment.status === "failed"
      );

    if (allAttemptsFailed) {
      // Never overwrite SUCCESS or REFUNDED.
      await prisma.donation.updateMany({
        where: {
          id: donation.id,
          userId: user.id,
          ngoId: user.ngoId,
          status: DonationStatus.PENDING,
          razorpayOrderId: donation.razorpayOrderId,
        },
        data: {
          status: DonationStatus.FAILED,
        },
      });

      const latest = await prisma.donation.findFirst({
        where: {
          id: donation.id,
          userId: user.id,
          ngoId: user.ngoId,
        },
        select: {
          status: true,
          razorpayPaymentId: true,
        },
      });

      return NextResponse.json({
        success: true,
        message: "All payment attempts failed.",
        data: {
          donationId: donation.id,
          status: latest?.status ?? donation.status,
          reconciliationStatus:
            "PENDING" satisfies ReconciliationStatus,
          razorpayPaymentId: latest?.razorpayPaymentId ?? null,
          checkedPaymentCount: payments.length,
          paginationComplete: true,
        },
      });
    }

    // No payment record is not the same as a failed payment.
    const reconciliationStatus: ReconciliationStatus = hasPayments
      ? "PENDING"
      : "MISSING_PAYMENT";

    return NextResponse.json({
      success: true,
      message: hasPayments
        ? "No captured payment was found. The donation remains unresolved."
        : "No payment records were found for this order.",
      data: {
        donationId: donation.id,
        status: donation.status,
        reconciliationStatus,
        razorpayPaymentId: donation.razorpayPaymentId,
        checkedPaymentCount: payments.length,
        paginationComplete: true,
      },
    });
  } catch (error) {
    console.error("DONATION RECONCILIATION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to reconcile this donation right now.",
      },
      { status: 500 }
    );
  }
}
