import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";

export async function GET(req: NextRequest) {
  try {
    // 1. Authenticate
    const token = req.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);

    if (!payload) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // 2. Authorize admin
    if (
      payload.role !== "ADMIN" &&
      payload.role !== "SUPER_ADMIN"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Access denied. Insufficient permissions.",
        },
        { status: 403 }
      );
    }

    if (!payload.ngoId) {
      return NextResponse.json(
        {
          success: false,
          message: "No NGO association found for this admin.",
        },
        { status: 400 }
      );
    }

    // 3. Fetch registrations belonging to this NGO
    const registrations = await prisma.eventRegistration.findMany({
      where: {
        source: "ONLINE",

        event: {
          ngoId: payload.ngoId,
          isDeleted: false,
        },
      },

      orderBy: {
        registeredAt: "desc",
      },

      select: {
        id: true,
        userId: true,
        eventId: true,
        registeredAt: true,
        source: true,

        user: {
          select: {
            name: true,
            email: true,
          },
        },

        event: {
          select: {
            id: true,
            title: true,
            status: true,
            startDate: true,
            venue: true,
            address: true,
            city: true,
          },
        },
      },
    });

    const availableEvents = await prisma.event.findMany({
      where: {
        ngoId: payload.ngoId,
        isDeleted: false,
        status: { in: ["UPCOMING", "ACTIVE"] },
      },
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        title: true,
        status: true,
        startDate: true,
      },
    });
    // 4. Fetch attendance records for the registered participants
    const userIds = [...new Set(registrations.map((r) => r.userId))];
    const eventIds = [...new Set(registrations.map((r) => r.eventId))];

    const attendanceRecords =
      registrations.length > 0
        ? await prisma.participantAttendance.findMany({
          where: {
            userId: { in: userIds },
            eventId: { in: eventIds },
            event: {
              ngoId: payload.ngoId,
              isDeleted: false,
            },
          },
          select: {
            userId: true,
            eventId: true,
            status: true,
          },
        })
        : [];

    const attendanceMap = new Map(
      attendanceRecords.map((attendance) => [
        `${attendance.userId}:${attendance.eventId}`,
        attendance.status,
      ])
    );

    // 5. Calculate statistics
    const upcomingEventIds = new Set(
      registrations
        .filter((registration) => registration.event.status === "UPCOMING")
        .map((registration) => registration.event.id)
    );

    const stats = {
      totalRegistrations: registrations.length,
      upcomingEvents: upcomingEventIds.size,
      latestRegistration:
        registrations.length > 0
          ? registrations[0].registeredAt.toISOString()
          : null,
    };

    // 6. Format response for the existing frontend
    const formattedRegistrations = registrations.map((registration) => {
      const eventLocation = [
        registration.event.venue,
        registration.event.address,
        registration.event.city,
      ]
        .filter(Boolean)
        .join(", ");

      return {
        id: registration.id,
        eventId: registration.eventId,
        userName: registration.user.name ?? "Unknown User",
        userEmail: registration.user.email,
        eventName: registration.event.title,
        eventStatus: registration.event.status,
        eventDate: registration.event.startDate.toISOString(),
        eventLocation: eventLocation || "Location not specified",
        registeredAt: registration.registeredAt.toISOString(),
        source: registration.source,
        attendanceStatus:
          attendanceMap.get(
            `${registration.userId}:${registration.eventId}`
          ) ?? "NOT_MARKED",
      };
    });

    // 7. Return data
    return NextResponse.json(
      {
        success: true,
        data: {
          registrations: formattedRegistrations,
          stats,
          availableEvents,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/admin/registrations ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load registrations.",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate the admin.
    const token = req.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);

    if (
      !payload?.id ||
      !["ADMIN", "SUPER_ADMIN"].includes(payload.role)
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 403 }
      );
    }

    if (!payload.ngoId) {
      return NextResponse.json(
        { success: false, message: "Admin NGO association is required." },
        { status: 403 }
      );
    }

    // Confirm that the admin is still active and belongs to this NGO.
    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        ngoId: payload.ngoId,
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
        status: "ACTIVE",
        isDeleted: false,
      },
      select: {
        id: true,
        ngoId: true,
      },
    });

    if (!admin?.ngoId) {
      return NextResponse.json(
        { success: false, message: "Active admin or NGO not found." },
        { status: 403 }
      );
    }

    // 2. Validate the request.
    const body = await req.json().catch(() => null);

    const name =
      typeof body?.name === "string" ? body.name.trim() : "";

    const email =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const eventId =
      typeof body?.eventId === "string" ? body.eventId.trim() : "";

    if (!name || name.length > 120) {
      return NextResponse.json(
        { success: false, message: "Enter a valid participant name (maximum 120 characters)." },
        { status: 400 }
      );
    }

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { success: false, message: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (!eventId) {
      return NextResponse.json(
        { success: false, message: "Select an event." },
        { status: 400 }
      );
    }

    // 3. Verify that the event belongs to this NGO and accepts walk-ins.
    const event = await prisma.event.findFirst({
      where: {
        id: eventId,
        ngoId: admin.ngoId,
        isDeleted: false,
        status: { in: ["UPCOMING", "ACTIVE"] },
      },
      select: {
        id: true,
        title: true,
        status: true,
        maxParticipants: true,
      },
    });

    if (!event) {
      return NextResponse.json(
        {
          success: false,
          message: "Event not found, cancelled, completed, or unavailable for registration.",
        },
        { status: 404 }
      );
    }

    // 4. Reuse an account by email, or create a regular USER.
    // Never invent a password or attach another NGO's account.
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        ngoId: true,
        role: true,
        status: true,
        isDeleted: true,
      },
    });

    if (existingUser) {
      if (existingUser.isDeleted || existingUser.status !== "ACTIVE") {
        return NextResponse.json(
          {
            success: false,
            message: "This email belongs to an inactive account. Review it before registering.",
          },
          { status: 409 }
        );
      }

      if (existingUser.ngoId !== admin.ngoId) {
        return NextResponse.json(
          {
            success: false,
            message: "This email is associated with another NGO or has no NGO association. Review it manually.",
          },
          { status: 409 }
        );
      }

      if (existingUser.role !== "USER") {
        return NextResponse.json(
          {
            success: false,
            message: "This email belongs to a non-participant account. Use a regular participant account.",
          },
          { status: 409 }
        );
      }
    }

    // 5. Check for an existing registration before creating anything.
    if (existingUser) {
      const existingRegistration =
        await prisma.eventRegistration.findUnique({
          where: {
            userId_eventId: {
              userId: existingUser.id,
              eventId: event.id,
            },
          },
          select: { id: true, source: true },
        });

      if (existingRegistration) {
        return NextResponse.json(
          {
            success: false,
            message: "This participant is already registered for the event.",
            data: existingRegistration,
          },
          { status: 409 }
        );
      }
    }

    // 6. Create the user if needed, registration, and attendance
    // atomically. A failure rolls back all writes in this transaction.
    const result = await prisma.$transaction(async (tx) => {
      const participant = existingUser
        ? await tx.user.findFirst({
          where: {
            id: existingUser.id,
            email,
            ngoId: admin.ngoId,
            role: "USER",
            status: "ACTIVE",
            isDeleted: false,
          },
          select: { id: true, name: true, email: true },
        })
        : await tx.user.create({
          data: {
            name,
            email,
            ngoId: admin.ngoId,
            role: "USER",
            status: "ACTIVE",
            password: null,
            isRegisteredAccount: false,
          },
          select: {
            id: true,
            name: true,
            email: true,
          },
        });

      if (!participant) {
        throw new Error("PARTICIPANT_ACCOUNT_CHANGED");
      }

      const registration = await tx.eventRegistration.create({
        data: {
          userId: participant.id,
          eventId: event.id,
          source: "OFFLINE",
        },
        select: {
          id: true,
          userId: true,
          eventId: true,
          registeredAt: true,
          source: true,
        },
      });

      const attendance = await tx.participantAttendance.upsert({
        where: {
          userId_eventId: {
            userId: participant.id,
            eventId: event.id,
          },
        },
        create: {
          userId: participant.id,
          eventId: event.id,
          status: "PRESENT",
          markedById: admin.id,
          checkIn: new Date(),
          remarks: "Present - offline walk-in registration",
        },
        update: {
          status: "PRESENT",
          markedById: admin.id,
          checkIn: new Date(),
          remarks: "Present - offline walk-in registration",
        },
        select: {
          id: true,
          status: true,
          checkIn: true,
        },
      });

      return {
        participant,
        registration,
        attendance,
        accountCreated: !existingUser,
      };
    });

    return NextResponse.json(
      {
        success: true,
        message: result.accountCreated
          ? "Walk-in participant registered. An account was created without login credentials."
          : "Walk-in participant registered successfully.",
        data: {
          ...result,
          event: {
            id: event.id,
            title: event.title,
            status: event.status,
          },
        },
      },
      {
        status: 201,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    const prismaError = error as { code?: string };

    // Handle simultaneous duplicate registration or email creation.
    if (prismaError?.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          message: "This email or event registration already exists. Refresh and check the records.",
        },
        { status: 409 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "PARTICIPANT_ACCOUNT_CHANGED"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Participant account changed during registration. Refresh and try again.",
        },
        { status: 409 }
      );
    }

    console.error("POST /api/admin/registrations ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to register the walk-in participant.",
      },
      { status: 500 }
    );
  }
}
