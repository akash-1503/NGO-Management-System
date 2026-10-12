
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { DonationStatus } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";

export const runtime = "nodejs";

type RazorpayPayment = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
  captured?: boolean;
};

type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    payment?: {
      entity?: RazorpayPayment;
    };
  };
};

function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest();

  const received = Buffer.from(signature, "hex");

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

function amountInPaise(amount: unknown): number | null {
  const rupees = Number(amount);

  if (!Number.isFinite(rupees) || rupees <= 0) {
    return null;
  }

  const paise = Math.round(rupees * 100);

  return Number.isSafeInteger(paise) ? paise : null;
}

export async function POST(request: NextRequest) {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!secret) {
      console.error("RAZORPAY_WEBHOOK_SECRET is not configured.");

      return NextResponse.json(
        { success: false, message: "Webhook configuration error." },
        { status: 500 }
      );
    }

    const signature = request.headers.get("x-razorpay-signature");

    if (!signature) {
      return NextResponse.json(
        { success: false, message: "Missing webhook signature." },
        { status: 400 }
      );
    }

    // Verify the exact raw request body before parsing JSON.
    const rawBody = await request.text();

    if (!verifyWebhookSignature(rawBody, signature, secret)) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook signature." },
        { status: 400 }
      );
    }

    let event: RazorpayWebhookEvent;

    try {
      event = JSON.parse(rawBody) as RazorpayWebhookEvent;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid webhook JSON." },
        { status: 400 }
      );
    }

    // Ignore events that this handler is not responsible for.
    if (
      event.event !== "payment.captured" &&
      event.event !== "payment.failed"
    ) {
      return NextResponse.json({
        success: true,
        message: "Event ignored.",
      });
    }

    const payment = event.payload?.payment?.entity;

    if (
      !payment ||
      typeof payment.id !== "string" ||
      typeof payment.order_id !== "string" ||
      !payment.order_id
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid payment event payload." },
        { status: 400 }
      );
    }

    const donation = await prisma.donation.findFirst({
      where: {
        razorpayOrderId: payment.order_id,
        donationMode: "ONLINE",
      },
    });

    // Return a retryable error if the donation record is not yet visible.
    if (!donation) {
      console.error("No donation found for Razorpay order.", {
        orderId: payment.order_id,
        paymentId: payment.id,
      });

      return NextResponse.json(
        { success: false, message: "Donation record not found yet." },
        { status: 500 }
      );
    }

    if (event.event === "payment.failed") {
      // Never let a delayed failure event overwrite a successful payment.
      if (
        donation.status === DonationStatus.SUCCESS ||
        donation.status === DonationStatus.REFUNDED
      ) {
        return NextResponse.json({
          success: true,
          message: "Donation already has a terminal status.",
        });
      }

      // Only move a pending donation to failed.
      // A later captured event can recover it.
      await prisma.donation.updateMany({
        where: {
          id: donation.id,
          status: DonationStatus.PENDING,
          razorpayOrderId: payment.order_id,
        },
        data: {
          status: DonationStatus.FAILED,
        },
      });

      return NextResponse.json({
        success: true,
        message: "Payment failure event processed.",
      });
    }

    // A captured event must represent an actual captured INR payment.
    const expectedPaise = amountInPaise(donation.amount);

    if (
      payment.status !== "captured" ||
      payment.currency !== "INR" ||
      expectedPaise === null ||
      payment.amount !== expectedPaise
    ) {
      console.error("Captured webhook payment did not match donation.", {
        donationId: donation.id,
        orderId: payment.order_id,
        paymentId: payment.id,
      });

      // Return an error so this mismatch is visible and can be retried
      // after investigation. Do not mark the donation successful.
      return NextResponse.json(
        { success: false, message: "Payment does not match donation." },
        { status: 400 }
      );
    }

    // A duplicate captured event for the same successful payment is safe.
    if (donation.status === DonationStatus.SUCCESS) {
      if (donation.razorpayPaymentId === payment.id) {
        return NextResponse.json({
          success: true,
          message: "Payment was already processed.",
        });
      }

      console.error("Successful donation has a different payment ID.", {
        donationId: donation.id,
        orderId: payment.order_id,
        incomingPaymentId: payment.id,
      });

      return NextResponse.json(
        { success: false, message: "Payment ID conflict requires review." },
        { status: 409 }
      );
    }

    if (donation.status === DonationStatus.REFUNDED) {
      return NextResponse.json({
        success: true,
        message: "Refunded donation was not changed.",
      });
    }

    // Conditional update protects against concurrent webhook deliveries.
    const result = await prisma.donation.updateMany({
      where: {
        id: donation.id,
        donationMode: "ONLINE",
        razorpayOrderId: payment.order_id,
        status: {
          in: [DonationStatus.PENDING, DonationStatus.FAILED],
        },
        OR: [
          { razorpayPaymentId: null },
          { razorpayPaymentId: payment.id },
        ],
      },
      data: {
        status: DonationStatus.SUCCESS,
        razorpayPaymentId: payment.id,
        transactionId: payment.id,
      },
    });

    if (result.count === 0) {
      const latest = await prisma.donation.findUnique({
        where: { id: donation.id },
        select: {
          status: true,
          razorpayPaymentId: true,
        },
      });

      if (
        latest?.status === DonationStatus.SUCCESS &&
        latest.razorpayPaymentId === payment.id
      ) {
        return NextResponse.json({
          success: true,
          message: "Payment was already processed.",
        });
      }

      console.error("Webhook could not update donation safely.", {
        donationId: donation.id,
        paymentId: payment.id,
      });

      return NextResponse.json(
        { success: false, message: "Donation state conflict." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Captured payment processed successfully.",
    });
  } catch (error) {
    console.error("RAZORPAY WEBHOOK ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
