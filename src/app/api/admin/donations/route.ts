import { NextRequest, NextResponse } from "next/server";
import {
  DonationMode,
  DonationStatus,
  Role,
} from "@prisma/client";
import { cookies } from "next/headers";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";
import crypto from "node:crypto";

async function getAdminUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    throw new Error("UNAUTHORIZED");
  }

  let payload;

  try {
    payload = verifyToken(token);
  } catch {
    throw new Error("INVALID_TOKEN");
  }

  if (!payload?.id) {
    throw new Error("INVALID_TOKEN");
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
    throw new Error("USER_NOT_FOUND");
  }

  if (
    user.role !== Role.ADMIN &&
    user.role !== Role.SUPER_ADMIN
  ) {
    throw new Error("FORBIDDEN");
  }

  if (user.status !== "ACTIVE") {
    throw new Error("INACTIVE_USER");
  }

  if (!user.ngoId) {
    throw new Error("NO_NGO");
  }

  return user;
}

/* =========================================================
   GET — LOAD ALL DONATIONS FOR ADMIN'S NGO
========================================================= */

export async function GET() {
  try {
    const user = await getAdminUser();

    const donations = await prisma.donation.findMany({
      where: {
        ngoId: user.ngoId!,
      },
      include: {
        campaign: {
          select: {
            id: true,
            title: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: {
        donatedAt: "desc",
      },
    });

    const successfulDonations = donations.filter(
      (donation) => donation.status === DonationStatus.SUCCESS
    );

    const onlineDonations = successfulDonations.filter(
      (donation) =>
        donation.donationMode === DonationMode.ONLINE
    );

    const offlineDonations = successfulDonations.filter(
      (donation) =>
        donation.donationMode === DonationMode.OFFLINE
    );

    const onlineAmount = onlineDonations.reduce(
      (total, donation) => total + Number(donation.amount),
      0
    );

    const offlineAmount = offlineDonations.reduce(
      (total, donation) => total + Number(donation.amount),
      0
    );

    return NextResponse.json({
      success: true,
      data: {
        donations: donations.map((donation) => ({
          id: donation.id,

          donorName: donation.donorName,
          donorEmail: donation.donorEmail,
          donorPhone: donation.donorPhone,

          amount: Number(donation.amount),

          donationMode: donation.donationMode,
          paymentMethod: donation.paymentMethod,

          status: donation.status,

          remarks: donation.remarks,

          campaign: donation.campaign
            ? {
                id: donation.campaign.id,
                title: donation.campaign.title,
              }
            : null,

          razorpayOrderId: donation.razorpayOrderId,
          razorpayPaymentId: donation.razorpayPaymentId,

          transactionId: donation.transactionId,

          receiptNumber: donation.receiptNumber,

          donatedByAdmin: donation.donatedByAdmin,

          donatedAt: donation.donatedAt.toISOString(),
          createdAt: donation.createdAt.toISOString(),
        })),

        summary: {
          totalDonations: donations.length,
          successfulDonations: successfulDonations.length,

          onlineCount: onlineDonations.length,
          offlineCount: offlineDonations.length,

          onlineAmount,
          offlineAmount,

          totalAmount: onlineAmount + offlineAmount,
        },
      },
    });
  } catch (error) {
    console.error("ADMIN DONATIONS GET ERROR:", error);

    const message =
      error instanceof Error ? error.message : "";

    if (
      message === "UNAUTHORIZED" ||
      message === "INVALID_TOKEN"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in.",
        },
        { status: 401 }
      );
    }

    if (message === "FORBIDDEN") {
      return NextResponse.json(
        {
          success: false,
          message: "You are not authorized to view donations.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to load donations.",
      },
      { status: 500 }
    );
  }
}

/* =========================================================
   POST — CREATE OFFLINE DONATION
========================================================= */

export async function POST(request: NextRequest) {
  try {
    const user = await getAdminUser();

    const body = await request.json();

    const {
      donorName,
      donorEmail,
      donorPhone,
      amount,
      campaignId,
      paymentMethod,
      donatedAt,
      remarks,
    } = body;

    if (
      typeof donorName !== "string" ||
      !donorName.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Donor name is required.",
        },
        { status: 400 }
      );
    }

    const numericAmount = Number(amount);

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid donation amount.",
        },
        { status: 400 }
      );
    }

    if (
      typeof paymentMethod !== "string" ||
      !paymentMethod.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Payment method is required.",
        },
        { status: 400 }
      );
    }

    let campaign = null;

    if (campaignId) {
      campaign = await prisma.campaign.findFirst({
        where: {
          id: campaignId,
          ngoId: user.ngoId!,
          isDeleted: false,
        },
        select: {
          id: true,
          title: true,
        },
      });

      if (!campaign) {
        return NextResponse.json(
          {
            success: false,
            message: "Selected campaign was not found.",
          },
          { status: 404 }
        );
      }
    }

    let donationDate = new Date();

    if (donatedAt) {
      const parsedDate = new Date(
        `${donatedAt}T12:00:00.000Z`
      );

      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid donation date.",
          },
          { status: 400 }
        );
      }

      donationDate = parsedDate;
    }

const donation = await prisma.donation.create({
  data: {
    ngoId: user.ngoId!,
    userId: null,
    campaignId: campaign?.id ?? null,

    receiptNumber: `DON-${crypto.randomUUID()}`,

    donorName: donorName.trim(),

        donorEmail:
          typeof donorEmail === "string"
            ? donorEmail.trim() || null
            : null,

        donorPhone:
          typeof donorPhone === "string"
            ? donorPhone.trim() || null
            : null,

        amount: numericAmount,

        donationMode: DonationMode.OFFLINE,

        paymentMethod: paymentMethod.trim(),

        status: DonationStatus.SUCCESS,

        remarks:
          typeof remarks === "string"
            ? remarks.trim() || null
            : null,

        donatedByAdmin: true,

        donatedAt: donationDate,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Offline donation added successfully.",
        data: {
          id: donation.id,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("ADMIN OFFLINE DONATION ERROR:", error);

    const message =
      error instanceof Error ? error.message : "";

    if (
      message === "UNAUTHORIZED" ||
      message === "INVALID_TOKEN"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please log in.",
        },
        { status: 401 }
      );
    }

    if (message === "FORBIDDEN") {
      return NextResponse.json(
        {
          success: false,
          message: "You are not authorized to add donations.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create offline donation.",
      },
      { status: 500 }
    );
  }
}