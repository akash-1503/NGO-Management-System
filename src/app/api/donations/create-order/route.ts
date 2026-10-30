
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import {
  Role,
  DonationMode,
  DonationStatus,
  ErrorSeverity,
} from "@prisma/client";

import { logSystemError } from "../../../../lib/system-error";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";
import { razorpay } from "../../../../lib/razorpay";
import { createGuestDonationToken } from "../../../../lib/guest-donation-token";

const MAX_DONATION_AMOUNT = 10_000_000;
const MAX_REMARKS_LENGTH = 1000;

type DonorDetails = {
  donorName: string;
  donorEmail: string;
  donorPhone: string;
};

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { success: false, message },
    { status },
  );
}

function isValidEmail(email: string): boolean {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

function validateDonorDetails(
  value: Record<string, unknown>,
): DonorDetails | null {
  const donorName =
    typeof value.donorName === "string"
      ? value.donorName.trim()
      : "";

  const donorEmail =
    typeof value.donorEmail === "string"
      ? value.donorEmail.trim().toLowerCase()
      : "";

  const donorPhone =
    typeof value.donorPhone === "string"
      ? value.donorPhone.trim()
      : "";

  const phoneDigits = donorPhone.replace(/\D/g, "");

  if (!donorName || donorName.length > 120) {
    return null;
  }

  if (!isValidEmail(donorEmail)) {
    return null;
  }

  if (
    donorPhone.length > 25 ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15 ||
    !/^[+\d()\s.-]+$/.test(donorPhone)
  ) {
    return null;
  }

  return {
    donorName,
    donorEmail,
    donorPhone,
  };
}

export async function POST(request: NextRequest) {
  const requestId = randomUUID();

  let logUserId: string | null = null;
  let logNgoId: string | null = null;

  try {
    // 1. Parse and validate the request body.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return errorResponse("Invalid JSON request body.", 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return errorResponse("Invalid donation request.", 400);
    }

    const input = body as Record<string, unknown>;

    const amount = Number(input.amount);

    if (
      !Number.isFinite(amount) ||
      amount < 1 ||
      amount > MAX_DONATION_AMOUNT ||
      Math.round(amount * 100) !== amount * 100
    ) {
      return errorResponse(
        "Enter a valid donation amount between ₹1 and ₹1,00,00,000, with no more than two decimal places.",
        400,
      );
    }

    const amountInPaise = Math.round(amount * 100);

    if (!Number.isSafeInteger(amountInPaise)) {
      return errorResponse("Invalid donation amount.", 400);
    }

    const campaignId =
      typeof input.campaignId === "string" &&
      input.campaignId.trim()
        ? input.campaignId.trim()
        : null;

    if (
      input.campaignId !== undefined &&
      input.campaignId !== null &&
      typeof input.campaignId !== "string"
    ) {
      return errorResponse("Invalid campaign selection.", 400);
    }

    const remarks =
      typeof input.remarks === "string"
        ? input.remarks.trim() || null
        : null;

    if (
      typeof input.remarks !== "undefined" &&
      input.remarks !== null &&
      typeof input.remarks !== "string"
    ) {
      return errorResponse("Invalid donation remarks.", 400);
    }

    if (remarks && remarks.length > MAX_REMARKS_LENGTH) {
      return errorResponse(
        `Remarks cannot exceed ${MAX_REMARKS_LENGTH} characters.`,
        400,
      );
    }

    // 2. Determine whether this is an authenticated donation or a guest donation.
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    let user: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      role: Role;
      status: string;
      ngoId: string | null;
    } | null = null;

    if (token) {
      let payload;

      try {
        payload = verifyToken(token);
      } catch {
        return errorResponse(
          "Your session is invalid or expired. Please log in again.",
          401,
        );
      }

      if (!payload?.id) {
        return errorResponse("Invalid authentication token.", 401);
      }

      user = await prisma.user.findFirst({
        where: {
          id: payload.id,
          isDeleted: false,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          ngoId: true,
        },
      });

      if (!user) {
        return errorResponse("User account not found.", 404);
      }
      logUserId = user.id;

      if (user.status !== "ACTIVE") {
        return errorResponse("Your account is not active.", 403);
      }

      if (user.role !== Role.USER) {
        return errorResponse(
          "Only users can create online donations.",
          403,
        );
      }

      if (!user.ngoId) {
        return errorResponse(
          "Your account is not associated with an NGO.",
          400,
        );
      }
    }

    // 3. Validate guest donor details.
    // Authenticated donations continue to use the user's saved profile.
    let donor: DonorDetails;

    if (user) {
      const donorName = user.name.trim();
      const donorEmail = user.email?.trim().toLowerCase() ?? "";
      const donorPhone = user.phone?.trim() ?? "";

      if (
        !donorName ||
        donorName.length > 120 ||
        !isValidEmail(donorEmail) ||
        donorPhone.replace(/\D/g, "").length < 7 ||
        donorPhone.replace(/\D/g, "").length > 15
      ) {
        return errorResponse(
          "Please update your profile with a valid name, email address, and phone number before donating.",
          400,
        );
      }

      donor = {
        donorName,
        donorEmail,
        donorPhone,
      };
    } else {
      const guestDonor = validateDonorDetails(input);

      if (!guestDonor) {
        return errorResponse(
          "Enter a valid name, email address, and phone number.",
          400,
        );
      }

      donor = guestDonor;
    }

    // 4. Resolve the NGO on the server.
    // Guests may donate only when exactly one non-deleted NGO exists.
    let ngoId: string;

    if (user) {
      ngoId = user.ngoId!;

      const associatedNgo = await prisma.nGO.findFirst({
        where: {
          id: ngoId,
          isDeleted: false,
        },
        select: {
          id: true,
        },
      });

      if (!associatedNgo) {
        return errorResponse(
          "Your associated NGO could not be found.",
          400,
        );
      }
    } else {
      const ngos = await prisma.nGO.findMany({
        where: {
          isDeleted: false,
        },
        select: {
          id: true,
        },
        take: 2,
      });

      if (ngos.length === 0) {
        return errorResponse(
          "Donations are temporarily unavailable because no active NGO is configured.",
          503,
        );
      }

      if (ngos.length !== 1) {
        return errorResponse(
          "Donations are temporarily unavailable because the public NGO configuration is ambiguous.",
          503,
        );
      }

      ngoId = ngos[0].id;
    }
    logNgoId = ngoId;
    // 5. Validate the selected campaign against this NGO.
    let campaign: {
      id: string;
      title: string;
    } | null = null;

    if (campaignId) {
      const selectedCampaign = await prisma.campaign.findFirst({
        where: {
          id: campaignId,
          ngoId,
          isDeleted: false,
          status: "ACTIVE",
        },
        select: {
          id: true,
          title: true,
        },
      });

      if (!selectedCampaign) {
        return errorResponse(
          "The selected campaign is unavailable. Please choose an active campaign.",
          400,
        );
      }

      campaign = selectedCampaign;
    }

    // 6. Create the Razorpay order on the server.
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `donation_${Date.now()}`,
      notes: {
        donationType: user ? "authenticated" : "guest",
        userId: user?.id ?? "",
        ngoId,
        campaignId: campaign?.id ?? "",
      },
    });

    // 7. Create a pending donation.
    const donation = await prisma.donation.create({
      data: {
        ngoId,
        userId: user?.id ?? null,
        campaignId: campaign?.id ?? null,

        donorName: donor.donorName,
        donorEmail: donor.donorEmail,
        donorPhone: donor.donorPhone,

        amount,

        donationMode: DonationMode.ONLINE,
        paymentMethod: "RAZORPAY",
        status: DonationStatus.PENDING,

        remarks,
        razorpayOrderId: razorpayOrder.id,
        donatedByAdmin: false,
      },
    });

    // 8. Issue a guest token only after the pending donation exists.
    // Authenticated donations do not need this token.
    let guestVerificationToken: string | undefined;

    if (!user) {
      guestVerificationToken = createGuestDonationToken({
        donationId: donation.id,
        orderId: razorpayOrder.id,
      });
    }

    // 9. Return the checkout details.
    return NextResponse.json({
      success: true,
      message: "Razorpay order created successfully.",
      data: {
        donationId: donation.id,
        orderId: razorpayOrder.id,
        amount,
        amountInPaise,
        currency: "INR",
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        campaign,
        ...(guestVerificationToken
          ? { guestVerificationToken }
          : {}),
        requestId,
      },
    });
  } catch (error) {
  const errorType =
    error instanceof Error
      ? error.name
      : "UNKNOWN_ERROR";

  await logSystemError({
    error,
    message: "Unexpected failure while creating a Razorpay donation order.",
    errorType,
    endpoint: "/api/donations/create-order",
    method: "POST",
    statusCode: 500,
    ngoId: logNgoId,
    userId: logUserId,
    severity: ErrorSeverity.ERROR,
    requestId,
    metadata: {
      source: "api",
      operation: "create_razorpay_order",
    },
  });

  console.error("CREATE RAZORPAY ORDER FAILED:", {
    requestId,
    errorType,
  });

  return NextResponse.json(
    {
      success: false,
      message: "Unable to create payment order.",
    },
    { status: 500 },
  );
}
}