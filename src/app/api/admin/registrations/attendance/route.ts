import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { verifyToken } from "../../../../../lib/jwt";

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate the admin
    const token = req.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);

    if (
      !payload ||
      !payload.id ||
      !["ADMIN", "SUPER_ADMIN"].includes(payload.role)
    ) {
      return NextResponse.json(
        { error: "Unauthorized access." },
        { status: 403 }
      );
    }

    // 2. Verify the admin against the database
    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        ngoId: payload.ngoId,
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
        isDeleted: false,
      },
      select: {
        id: true,
        ngoId: true,
      },
    });

    if (!admin || !admin.ngoId) {
      return NextResponse.json(
        { error: "Admin account or NGO association not found." },
        { status: 403 }
      );
    }

    // 3. Validate the request
    const body = await req.json().catch(() => null);

    const registrationId =
      typeof body?.registrationId === "string"
        ? body.registrationId.trim()
        : "";

    const status = body?.status;

    if (!registrationId || !["PRESENT", "ABSENT"].includes(status)) {
      return NextResponse.json(
        {
          error: "A valid registrationId and status (PRESENT or ABSENT) are required.",
        },
        { status: 400 }
      );
    }

    // 4. Find the registration and verify NGO ownership
    const registration = await prisma.eventRegistration.findUnique({
      where: {
        id: registrationId,
      },
      select: {
        id: true,
        userId: true,
        eventId: true,
        event: {
          select: {
            id: true,
            ngoId: true,
            status: true,
            isDeleted: true,
          },
        },
      },
    });

    if (
      !registration ||
      registration.event.ngoId !== admin.ngoId ||
      registration.event.isDeleted ||
      registration.event.status === "CANCELLED"
    ) {
      return NextResponse.json(
        { error: "Registration or eligible event not found." },
        { status: 404 }
      );
    }

    // 5. Save or update participant attendance
    const attendance = await prisma.participantAttendance.upsert({
      where: {
        userId_eventId: {
          userId: registration.userId,
          eventId: registration.eventId,
        },
      },
      update: {
        status,
        markedById: admin.id,
      },
      create: {
        userId: registration.userId,
        eventId: registration.eventId,
        status,
        markedById: admin.id,
      },
      select: {
        id: true,
        userId: true,
        eventId: true,
        status: true,
        markedById: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(
      {
        message: "Participant attendance saved successfully.",
        attendance,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin participant attendance error:", error);

    return NextResponse.json(
      { error: "Failed to save participant attendance." },
      { status: 500 }
    );
  }
}