import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";

async function authenticateAdmin(req: NextRequest) {
  try {
    const token = req.cookies.get("token")?.value ?? "";

    if (!token) {
      return {
        success: false as const,
        response: NextResponse.json(
          {
            success: false,
            message: "Unauthorized.",
          },
          { status: 401 }
        ),
      };
    }

    let payload;

    try {
      payload = await verifyToken(token);
    } catch (error) {
      console.error("JWT verification failed:", error);

      return {
        success: false as const,
        response: NextResponse.json(
          {
            success: false,
            message: "Invalid or expired authentication token.",
          },
          { status: 401 }
        ),
      };
    }

    if (!payload) {
      return {
        success: false as const,
        response: NextResponse.json(
          {
            success: false,
            message: "Invalid or expired authentication token.",
          },
          { status: 401 }
        ),
      };
    }

    if (payload.role !== Role.ADMIN) {
      return {
        success: false as const,
        response: NextResponse.json(
          {
            success: false,
            message: "Access denied. Admin access required.",
          },
          { status: 403 }
        ),
      };
    }

    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        role: Role.ADMIN,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        ngoId: true,
      },
    });

    if (!admin) {
      return {
        success: false as const,
        response: NextResponse.json(
          {
            success: false,
            message: "Admin account not found.",
          },
          { status: 404 }
        ),
      };
    }

    if (!admin.ngoId) {
      return {
        success: false as const,
        response: NextResponse.json(
          {
            success: false,
            message: "Admin is not associated with an NGO.",
          },
          { status: 403 }
        ),
      };
    }

    return {
      success: true as const,
      admin: {
        ...admin,
        ngoId: admin.ngoId,
      },
    };
  } catch (error) {
    console.error("authenticateAdmin ERROR:", error);

    return {
      success: false as const,
      response: NextResponse.json(
        {
          success: false,
          message: "Authentication failed.",
        },
        { status: 401 }
      ),
    };
  }
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateAdmin(req);

    if (!auth.success) {
      return auth.response;
    }

    const { admin } = auth;
    // Calculate today's date using Indian Standard Time
    const todayIST = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const startOfToday = new Date(
      `${todayIST}T00:00:00+05:30`
    );

    const startOfTomorrow = new Date(
      startOfToday.getTime() + 24 * 60 * 60 * 1000
    );
    // Dashboard Statistics
    const [
      totalUsers,
      totalVolunteers,
      totalPrograms,
      donation,
      events,
      campaigns,
      recentDonationsRaw,
      totalMedia,
      recentUploads,
      latestGalleryPost,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.volunteer.count(),
      prisma.program.count(),
      prisma.donation.aggregate({
        _sum: {
          amount: true,
        },
      }),

      // Get recently posted events
      prisma.event.findMany({
        where: {
          isDeleted: false,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 5,
      }),

      // Get recently posted campaigns
      prisma.campaign.findMany({
        where: {
          isDeleted: false,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 5,
      }),

      // Recent donations
      prisma.donation.findMany({
        take: 5,
        orderBy: {
          createdAt: "desc",
        },
        include: {
          user: true,
          campaign: true,
        },
      }),

      // Old Total Media query
      prisma.galleryMedia.count({
        where: {
          galleryPost: {
            ngoId: admin.ngoId,
            isDeleted: false,
          },
        },
      }),

      // Old Recent Uploads query
      prisma.galleryMedia.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          },
          galleryPost: {
            ngoId: admin.ngoId,
            isDeleted: false,
          },
        },
      }),

      // -----------------------------------------
      // Gallery - Latest Upload
      // -----------------------------------------
      prisma.galleryPost.findFirst({
        where: {
          ngoId: admin.ngoId,
          isDeleted: false,
          isPublished: true,
        },
        orderBy: {
          createdAt: "desc",
        },
        select: {
          id: true,
          title: true,
          thumbnailUrl: true,
          createdAt: true,
        },
      }),
    ]);

    // Convert Events into Activity format
    // -----------------------------------------

    const eventActivities = events.map((event) => ({
      id: event.id,
      type: "EVENT",
      title: event.title,
      date: event.startDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time: event.startDate.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      location: event.venue ?? event.city ?? "N/A",
      status: event.status,
      createdAt: event.createdAt,
    }));

    // -----------------------------------------
    // Convert Campaigns into Activity format
    // -----------------------------------------

    const campaignActivities = campaigns.map((campaign) => ({
      id: campaign.id,
      type: "CAMPAIGN",
      title: campaign.title,
      date: campaign.startDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      time: "",
      location: "Campaign",
      status: campaign.status,
      createdAt: campaign.createdAt,
    }));

    // -----------------------------------------
    // Combine Events + Campaigns
    // Sort by recently created
    // -----------------------------------------

    const activities = [
      ...eventActivities,
      ...campaignActivities,
    ]
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      )
      .slice(0, 2);

    // -----------------------------------------
    // Format Recent Donations
    // -----------------------------------------

    const recentDonations = recentDonationsRaw.map((d) => ({
      name: d.user?.name || "Unknown",
      campaign: d.campaign?.title || "General",
      date: d.createdAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      amount: `₹${d.amount.toLocaleString()}`,
    }));

    // -----------------------------------------
    // Response
    // -----------------------------------------

    return NextResponse.json({
      success: true,
      message: "Dashboard data fetched successfully",

      stats: {
        totalUsers,
        totalVolunteers,
        totalPrograms,
        totalDonations: donation._sum.amount ?? 0,
      },

      activities,

      recentDonations,

      gallery: {
        totalMedia,
        recentUploads,

        latestUpload: latestGalleryPost
          ? {
            id: latestGalleryPost.id,
            title: latestGalleryPost.title,
            imageUrl: latestGalleryPost.thumbnailUrl,
            createdAt: latestGalleryPost.createdAt,
          }
          : null,
      },

      monthlyDonations: [
        20,
        35,
        40,
        50,
        65,
        75,
        80,
        60,
        50,
        45,
        30,
        25,
      ],
    });
  } catch (error) {
    console.error("Dashboard Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load dashboard data",
      },
      {
        status: 500,
      }
    );
  }
}
