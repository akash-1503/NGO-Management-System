
import { NextRequest, NextResponse } from "next/server";
import {
  Role,
  UserStatus,
  DonationStatus,
  EventStatus,
  ProgramStatus,
  CampaignStatus,
  CertificateStatus,
} from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";

export const dynamic = "force-dynamic";

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",   
  }).format(date);
}

function formatTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export async function GET(req: NextRequest) {
  try {
    // 1. Read and verify the authentication cookie.
    const token = req.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid or expired session" },
        { status: 401 }
      );
    }

    // 2. Allow only regular USER accounts on this dashboard.
    if (payload.role !== Role.USER) {
      return NextResponse.json(
        { success: false, message: "Access denied" },
        { status: 403 }
      );
    }

    const userId = payload.id;
    const now = new Date();

    // 3. Fetch the authenticated user's account.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        isDeleted: true,
        createdAt: true,
        ngoId: true,
      },
    });

    if (!user || user.isDeleted) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    if (user.status !== UserStatus.ACTIVE) {
      return NextResponse.json(
        { success: false, message: "Your account is inactive" },
        { status: 403 }
      );
    }


    // 4. Fetch dashboard information.

    const [
      donationTotal,
      recentDonations,
      registeredEvents,
      totalPrograms,
      totalEvents,
      totalCampaigns,
      certificatesCount,
    ] = await Promise.all([

      // Total successful donations made by this user.
      prisma.donation.aggregate({
        where: {
          userId,
          status: DonationStatus.SUCCESS,
        },
        _sum: {
          amount: true,
        },
      }),

      // This user's five most recent donations.
      prisma.donation.findMany({
        where: { userId },
        orderBy: { donatedAt: "desc" },
        take: 5,
        include: {
          campaign: {
            select: { title: true },
          },
        },
      }),

      // Events registered by this user.
      prisma.eventRegistration.findMany({
        where: {
          userId,
          event: {
            isDeleted: false,
          },
        },
        orderBy: {
          registeredAt: "desc",
        },
        take: 5,
        include: {
          event: {
            select: {
              id: true,
              title: true,
              startDate: true,
              venue: true,
              address: true,
              status: true,
            },
          },
        },
      }),

      // Total programs belonging to this NGO.
      user.ngoId
        ? prisma.program.count({
            where: {
              ngoId: user.ngoId,
              isDeleted: false,
            },
          })
        : Promise.resolve(0),

      // Total events belonging to this NGO.
      user.ngoId
        ? prisma.event.count({
            where: {
              ngoId: user.ngoId,
              isDeleted: false,
            },
          })
        : Promise.resolve(0),

      // Total campaigns belonging to this NGO.
      user.ngoId
        ? prisma.campaign.count({
            where: {
              ngoId: user.ngoId,
              isDeleted: false,
            },
          })
        : Promise.resolve(0),

      // Verified certificates belonging to this user.
      prisma.certificate.count({
        where: {
          userId,
          status: CertificateStatus.VERIFIED,
        },
      }),

    ]);
              

    // 5. Prepare data for the frontend.
  
const dashboardData = {
  user: {
    fullName: user.name,
    memberSince: user.createdAt.toISOString(),
    totalDonated: Number(donationTotal._sum.amount ?? 0),
  },

  stats: {
    totalPrograms,
    totalEvents,
    totalCampaigns,
    certificatesEarned: certificatesCount,
  },

  recentDonations: recentDonations.map((donation) => ({
    id: donation.id,
    amount: Number(donation.amount),
    campaignTitle:
      donation.campaign?.title ?? "General Donation",
    date: formatDate(donation.donatedAt),
    status: donation.status,
  })),

  registeredEvents: registeredEvents.map((registration) => ({
    id: registration.event.id,
    title: registration.event.title,
    date: formatDate(registration.event.startDate),
    time: formatTime(registration.event.startDate),
    location:
      registration.event.venue ??
      registration.event.address ??
      "Location to be announced",
    status: registration.event.status,
  })),
};
    return NextResponse.json({
      success: true,
      data: dashboardData,
    });
  } catch (error) {
    console.error("GET /api/user/dashboard error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch dashboard data",
      },
      { status: 500 }
    );
  }
}
