
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";

export async function GET(req: NextRequest) {
  try {
    // 1. Require authentication.
    const token = req.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Verify the JWT.
    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid or expired session." },
        { status: 401 }
      );
    }

    // 3. Only regular users can access this endpoint.
    if (!payload.id || payload.role !== Role.USER) {
      return NextResponse.json(
        { success: false, message: "Access denied." },
        { status: 403 }
      );
    }

    // 4. Revalidate the account in the database.
    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        role: Role.USER,
        status: "ACTIVE",
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User account is inactive or unavailable." },
        { status: 403 }
      );
    }

    // 5. Fetch certificates belonging only to this user.
    const certificates = await prisma.certificate.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        issuedAt: "desc",
      },
      select: {
        id: true,
        title: true,
        description: true,
        certificateNumber: true,
        type: true,
        certificateUrl: true,
        issuedAt: true,
        status: true,
        event: {
          select: {
            id: true,
            title: true,
            startDate: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: certificates.map((certificate) => ({
          ...certificate,
          issuedAt: certificate.issuedAt.toISOString(),
          event: certificate.event
            ? {
                ...certificate.event,
                startDate: certificate.event.startDate.toISOString(),
              }
            : null,
        })),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/user/certificates ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load your certificates.",
      },
      { status: 500 }
    );
  }
}
