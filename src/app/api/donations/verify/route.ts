
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { DonationStatus, Role, ErrorSeverity } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";
import { razorpay } from "../../../../lib/razorpay";
import { verifyGuestDonationToken } from "../../../../lib/guest-donation-token";
import { logSystemError } from "../../../../lib/system-error";

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status },
  );
}

export async function POST(request: NextRequest) {
  const requestId = crypto.randomUUID();

  let logUserId: string | null = null;
  let logNgoId: string | null = null;

  try {
    // 1. Parse and validate the request.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse("Invalid payment verification data.", 400);
    }

    const input = body as Record<string, unknown>;

    const donationId = input.donationId;
    const razorpayOrderId = input.razorpayOrderId;
    const razorpayPaymentId = input.razorpayPaymentId;
    const razorpaySignature = input.razorpaySignature;
    const guestVerificationToken = input.guestVerificationToken;

    if (
      typeof donationId !== "string" ||
      !donationId.trim() ||
      typeof razorpayOrderId !== "string" ||
      !razorpayOrderId.trim() ||
      typeof razorpayPaymentId !== "string" ||
      !razorpayPaymentId.trim() ||
      typeof razorpaySignature !== "string" ||
      !/^[a-fA-F0-9]{64}$/.test(razorpaySignature)
    ) {
      return errorResponse(
        "Incomplete or invalid payment verification data.",
        400,
      );
    }

    // 2. Determine whether this is an authenticated donation or a guest donation.
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("token")?.value;

    let authenticatedUser: {
      id: string;
      role: Role;
      status: string;
      ngoId: string | null;
    } | null = null;

    if (sessionToken) {
      // A present but invalid session must not fall back to guest access.
      let payload;

      try {
        payload = verifyToken(sessionToken);
      } catch {
        return errorResponse("Invalid or expired session.", 401);
      }

      if (!payload?.id) {
        return errorResponse("Invalid authentication token.", 401);
      }

      authenticatedUser = await prisma.user.findFirst({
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

      if (!authenticatedUser) {
        return errorResponse("User account not found.", 404);
      }
      logUserId = authenticatedUser.id;
logNgoId = authenticatedUser.ngoId;

      if (authenticatedUser.status !== "ACTIVE") {
        return errorResponse("Your account is not active.", 403);
      }

      if (authenticatedUser.role !== Role.USER) {
        return errorResponse(
          "Only users can verify online donations.",
          403,
        );
      }

      if (!authenticatedUser.ngoId) {
        return errorResponse(
          "Your account is not associated with an NGO.",
          400,
        );
      }
    } else {
      // Guests must prove they received a signed token for this exact
      // donation and Razorpay order when the order was created.
      if (
        typeof guestVerificationToken !== "string" ||
        !verifyGuestDonationToken(guestVerificationToken, {
          donationId,
          orderId: razorpayOrderId,
        })
      ) {
        return errorResponse(
          "Guest donation verification token is invalid or expired.",
          401,
        );
      }
    }

    // 3. Find the donation using the appropriate ownership boundary.
    const donation = await prisma.donation.findFirst({
      where: {
        id: donationId,
        donationMode: "ONLINE",
        ...(authenticatedUser
          ? {
              userId: authenticatedUser.id,
              ngoId: authenticatedUser.ngoId!,
            }
          : {
              userId: null,
            }),
      },
    });

    if (!donation) {
      return errorResponse("Donation record not found.", 404);
    }
    logNgoId = donation.ngoId;

    // 4. Confirm the order matches the database record.
    if (
      !donation.razorpayOrderId ||
      donation.razorpayOrderId !== razorpayOrderId
    ) {
      return errorResponse(
        "Payment order does not match the donation.",
        400,
      );
    }

    // 5. Validate the Razorpay Checkout signature.
    // This uses the API key secret, not the webhook secret.
    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET;

   if (!razorpaySecret) {
  await logSystemError({
    error: new Error("RAZORPAY_KEY_SECRET is not configured."),
    errorType: "PAYMENT_CONFIGURATION_ERROR",
    message: "Razorpay payment verification configuration is missing.",
    endpoint: "/api/donations/verify",
    method: "POST",
    statusCode: 500,
    ngoId: logNgoId,
    userId: logUserId,
    severity: ErrorSeverity.CRITICAL,
    requestId,
    metadata: {
      source: "api",
      operation: "verify_donation_payment",
    },
  });

  return errorResponse("Payment configuration error.", 500);
}

    const expectedSignature = crypto
      .createHmac("sha256", razorpaySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest();

    const receivedSignature = Buffer.from(razorpaySignature, "hex");

    if (
      expectedSignature.length !== receivedSignature.length ||
      !crypto.timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      // An invalid signature must never change the donation status.
      return errorResponse(
        "Payment signature verification failed.",
        400,
      );
    }

    // 6. Fetch the authoritative payment record from Razorpay.
    const payment = await razorpay.payments.fetch(razorpayPaymentId);

    // 7. Verify the payment belongs to the expected order.
    if (payment.order_id !== razorpayOrderId) {
      return errorResponse(
        "Razorpay payment does not match the order.",
        400,
      );
    }

    // 8. Verify the exact amount in paise and the currency.
    const expectedAmountInPaise = Math.round(
      Number(donation.amount) * 100,
    );

    if (
      !Number.isSafeInteger(expectedAmountInPaise) ||
      payment.amount !== expectedAmountInPaise ||
      payment.currency !== "INR"
    ) {
      console.error("Razorpay payment amount/currency mismatch.", {
        donationId: donation.id,
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
      });

      return errorResponse(
        "Payment amount or currency does not match.",
        400,
      );
    }

    // 9. Only a captured payment can confirm a successful donation.
    if (payment.status !== "captured") {
      return errorResponse(
        "Payment has not been captured. Please check the payment status.",
        409,
      );
    }

    // 10. Handle retries idempotently.
    if (donation.status === DonationStatus.SUCCESS) {
      if (donation.razorpayPaymentId === razorpayPaymentId) {
        return NextResponse.json({
          success: true,
          message: "Payment already verified.",
          data: {
            donationId: donation.id,
            status: donation.status,
            razorpayPaymentId: donation.razorpayPaymentId,
          },
        });
      }

      // Never replace a previously successful payment ID.
      return errorResponse(
        "This donation is already associated with another successful payment. Please contact support.",
        409,
      );
    }

    // A refunded donation must not become successful again.
    if (donation.status === DonationStatus.REFUNDED) {
      return errorResponse(
        "This donation is already marked as refunded. Please contact support.",
        409,
      );
    }

    // 11. Atomically update only a compatible donation.
    // FAILED remains eligible to support a successful later attempt.
    const updateResult = await prisma.donation.updateMany({
      where: {
        id: donation.id,
        userId: authenticatedUser ? authenticatedUser.id : null,
        ngoId: donation.ngoId,
        donationMode: "ONLINE",
        status: {
          in: [
            DonationStatus.PENDING,
            DonationStatus.FAILED,
          ],
        },
        OR: [
          { razorpayPaymentId: null },
          { razorpayPaymentId: razorpayPaymentId },
        ],
      },
      data: {
        status: DonationStatus.SUCCESS,
        razorpayPaymentId,
        razorpaySignature,
        transactionId: razorpayPaymentId,
      },
    });

    if (updateResult.count !== 1) {
      // A concurrent verification or webhook may have updated the record.
      const latestDonation = await prisma.donation.findFirst({
        where: {
          id: donation.id,
          userId: authenticatedUser ? authenticatedUser.id : null,
          ngoId: donation.ngoId,
          donationMode: "ONLINE",
        },
        select: {
          id: true,
          status: true,
          razorpayPaymentId: true,
        },
      });

      if (
        latestDonation?.status === DonationStatus.SUCCESS &&
        latestDonation.razorpayPaymentId === razorpayPaymentId
      ) {
        return NextResponse.json({
          success: true,
          message: "Payment already verified.",
          data: {
            donationId: latestDonation.id,
            status: latestDonation.status,
            razorpayPaymentId: latestDonation.razorpayPaymentId,
          },
        });
      }

      return errorResponse(
        "The donation changed during verification. Please refresh and check its status.",
        409,
      );
    }

    // 12. Return the confirmed result.
    return NextResponse.json({
      success: true,
      message: "Payment verified successfully.",
      data: {
        donationId: donation.id,
        status: DonationStatus.SUCCESS,
        razorpayPaymentId,
      },
    });
  } catch (error) {
  const errorType =
    error instanceof Error
      ? error.name
      : "UNKNOWN_ERROR";

  await logSystemError({
    error,
    message: "Unexpected failure during Razorpay donation payment verification.",
    errorType,
    endpoint: "/api/donations/verify",
    method: "POST",
    statusCode: 500,
    ngoId: logNgoId,
    userId: logUserId,
    severity: ErrorSeverity.ERROR,
    requestId,
    metadata: {
      source: "api",
      operation: "verify_donation_payment",
    },
  });

  console.error("DONATION PAYMENT VERIFICATION FAILED:", {
    requestId,
    errorType,
  });

  return errorResponse("Unable to verify payment.", 500);
}
}
