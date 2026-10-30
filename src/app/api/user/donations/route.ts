
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Please log in to view your donations." },
        { status: 401 }
      );
    }

    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return NextResponse.json(
        { success: false, message: "Your session is invalid or expired." },
        { status: 401 }
      );
    }

    if (!payload?.id) {
      return NextResponse.json(
        { success: false, message: "Invalid session." },
        { status: 401 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        isDeleted: false,
        status: "ACTIVE",
        role: Role.USER,
      },
      select: {
        id: true,
        ngoId: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Active donor account not found." },
        { status: 403 }
      );
    }

    const donations = await prisma.donation.findMany({
      where: {
        userId: user.id,
        ngoId: user.ngoId ?? undefined,
      },
      select: {
        id: true,
        donorName: true,
        donorEmail: true,
        amount: true,
        donationMode: true,
        paymentMethod: true,
        status: true,
        receiptNumber: true,
        razorpayPaymentId: true,
        transactionId: true,
        donatedAt: true,
        campaign: {
          select: {
            title: true,
          },
        },
      },
      orderBy: {
        donatedAt: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        donations: donations.map((donation) => ({
          ...donation,
          amount: Number(donation.amount),
          donatedAt: donation.donatedAt.toISOString(),
          receiptAvailable: donation.status === "SUCCESS",
        })),
      },
    });
  } catch (error) {
    console.error("USER DONATION HISTORY ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load donation history." },
      { status: 500 }
    );
  }
}
