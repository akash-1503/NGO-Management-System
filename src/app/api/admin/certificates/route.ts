import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";


export async function GET(req: NextRequest) {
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

    // 2. Confirm the admin account is active.
    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        ngoId: payload.ngoId,
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
        isDeleted: false,
        status: "ACTIVE",
      },
      select: {
        id: true,
        ngoId: true,
      },
    });

    if (!admin?.ngoId) {
      return NextResponse.json(
        { success: false, message: "Admin account not found or inactive." },
        { status: 403 }
      );
    }

    // 3. Load certificates belonging to this NGO.
    const certificates = await prisma.certificate.findMany({
      where: {
        type: "EVENT",
        event: {
          ngoId: admin.ngoId,
          isDeleted: false,
        },
      },
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        certificateNumber: true,
        type: true,
        status: true,
        issuedAt: true,
        user: {
          select: {
            id: true,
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
          },
        },
      },
    });

    // 4. Load completed-event registrations for this NGO.
const registrations = await prisma.eventRegistration.findMany({
  where: {
    event: {
      ngoId: admin.ngoId,
      isDeleted: false,
      status: "COMPLETED",
    },
    user: {
      role: "USER",
      isDeleted: false,
      ngoId: admin.ngoId,
    },
  },
  orderBy: { registeredAt: "desc" },
  select: {
    id: true,
    userId: true,
    eventId: true,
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
        startDate: true,
      },
    },
  },
});
    const availableEvents = await prisma.event.findMany({
      where: {
        ngoId: admin.ngoId,
        isDeleted: false,
        status: {
          in: ["UPCOMING", "ACTIVE"],
        },
      },
      orderBy: {
        startDate: "asc",
      },
      select: {
        id: true,
        title: true,
        status: true,
        startDate: true,
      },
    });

    // 5. Fetch attendance for those registrations.
    const userIds = [
      ...new Set(registrations.map((registration) => registration.userId)),
    ];

    const eventIds = [
      ...new Set(registrations.map((registration) => registration.eventId)),
    ];

    const attendanceRecords =
      registrations.length > 0
        ? await prisma.participantAttendance.findMany({
          where: {
            userId: { in: userIds },
            eventId: { in: eventIds },
            event: {
              ngoId: admin.ngoId,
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

    // 6. Exclude participants who already have a certificate.
    const certificateKeys = new Set(
      certificates
        .filter((certificate) => certificate.user)
        .filter((certificate) => certificate.event)
        .map((certificate) => `${certificate.user!.id}:${certificate.event!.id}`)
    );

    console.log(
  "[CERTIFICATE DEBUG]",
  registrations.map((registration) => ({
    registrationId: registration.id,
    userId: registration.userId,
    eventId: registration.eventId,
    source: registration.source,
    eventName: registration.event.title,
    attendanceStatus:
      attendanceMap.get(
        `${registration.userId}:${registration.eventId}`
      ) ?? "NO ATTENDANCE RECORD",
    alreadyHasCertificate: certificateKeys.has(
      `${registration.userId}:${registration.eventId}`
    ),
  }))
);

 const eligibleParticipants = registrations
  .filter(
    (registration) =>
      attendanceMap.get(
        `${registration.userId}:${registration.eventId}`
      ) === "PRESENT" &&
      !certificateKeys.has(
        `${registration.userId}:${registration.eventId}`
      )
  )
  .map((registration) => ({
    registrationId: registration.id,
    userId: registration.userId,
    eventId: registration.eventId,
    participantName: registration.user.name ?? "Unknown User",
    participantEmail: registration.user.email,
    eventName: registration.event.title,
    eventDate: registration.event.startDate.toISOString(),
  }));

    // 7. Calculate real database statistics.
    const stats = {
      totalCertificates: certificates.length,
      verified: certificates.filter((item) => item.status === "VERIFIED").length,
      revoked: certificates.filter((item) => item.status === "REVOKED").length,
      eventCertificates: certificates.filter((item) => item.type === "EVENT").length,
    };

    return NextResponse.json(
      {
        success: true,
        data: {
          certificates,
          eligibleParticipants,
          stats,
          availableEvents,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("GET /api/admin/certificates ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load certificate management data.",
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

    if (!payload?.id || !["ADMIN", "SUPER_ADMIN"].includes(payload.role)) {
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

    // 2. Verify the admin account in the database.
    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        ngoId: payload.ngoId,
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
        isDeleted: false,
        status: "ACTIVE",
      },
      select: {
        id: true,
        ngoId: true,
      },
    });

    if (!admin || !admin.ngoId) {
      return NextResponse.json(
        { success: false, message: "Admin account not found or inactive." },
        { status: 403 }
      );
    }

    // 3. Validate the request body.
    const body = await req.json().catch(() => null);

    const registrationId =
      typeof body?.registrationId === "string"
        ? body.registrationId.trim()
        : "";

    if (!registrationId) {
      return NextResponse.json(
        { success: false, message: "registrationId is required." },
        { status: 400 }
      );
    }

    // 4. Find the registration and verify event ownership.
    const registration = await prisma.eventRegistration.findFirst({
      where: {
        id: registrationId,
        event: {
          ngoId: admin.ngoId,
          isDeleted: false,
        },
      },
      select: {
        id: true,
        userId: true,
        eventId: true,
         source: true,
        user: {
          select: {
            id: true,
            name: true,
            role: true,
            isDeleted: true,
            ngoId: true,
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            status: true,
            ngoId: true,
            isDeleted: true,
          },
        },
      },
    });

    if (!registration) {
      return NextResponse.json(
        { success: false, message: "Registration not found for this NGO." },
        { status: 404 }
      );
    }

    if (
      registration.user.role !== "USER" ||
      registration.user.isDeleted ||
      registration.user.ngoId !== admin.ngoId
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "The registration is not eligible for a participant certificate.",
        },
        { status: 400 }
      );
    }

    // 5. The event must be completed.
    if (registration.event.status !== "COMPLETED") {
      return NextResponse.json(
        {
          success: false,
          message: "Certificates can only be issued after the event is completed.",
        },
        { status: 400 }
      );
    }

    // 6. The participant must have PRESENT attendance.
    const attendance = await prisma.participantAttendance.findUnique({
      where: {
        userId_eventId: {
          userId: registration.userId,
          eventId: registration.eventId,
        },
      },
      select: {
        status: true,
      },
    });

    if (!attendance || attendance.status !== "PRESENT") {
      return NextResponse.json(
        {
          success: false,
          message: "The participant must be marked PRESENT before a certificate can be issued.",
        },
        { status: 400 }
      );
    }

    // 7. Prevent duplicate certificates for this participant and event.
    const existingCertificate = await prisma.certificate.findFirst({
      where: {
        userId: registration.userId,
        eventId: registration.eventId,
        type: "EVENT",
      },
      select: {
        id: true,
        certificateNumber: true,
        status: true,
      },
    });

    if (existingCertificate) {
      return NextResponse.json(
        {
          success: false,
          message: "A certificate already exists for this participant and event.",
          certificate: existingCertificate,
        },
        { status: 409 }
      );
    }

    // 8. Issue the certificate record.
    const certificateNumber =
      `NGO-EVT-${new Date().getFullYear()}-${randomUUID()
        .replace(/-/g, "")
        .slice(0, 12)
        .toUpperCase()}`;

    const certificate = await prisma.certificate.create({
      data: {
        userId: registration.userId,
        volunteerId: null,
        eventId: registration.eventId,
        type: "EVENT",
        title: `Certificate of Participation - ${registration.event.title}`,
        description: `Awarded to ${registration.user.name} for participating in ${registration.event.title}.`,
        certificateNumber,
        issuedBy: admin.id,
        status: "VERIFIED",
      },
      select: {
        id: true,
        title: true,
        certificateNumber: true,
        type: true,
        eventId: true,
        userId: true,
        issuedAt: true,
        status: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Participant certificate issued successfully.",
        data: certificate,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/certificates ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to issue the certificate.",
      },
      { status: 500 }
    );
  }
}


export async function PATCH(req: NextRequest) {
  try {
    const token = req.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    const payload = verifyToken(token);

    if (
      !payload?.id ||
      !["ADMIN", "SUPER_ADMIN"].includes(payload.role as string)
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access." },
        { status: 403 }
      );
    }

    if (!payload.ngoId) {
      return NextResponse.json(
        { success: false, message: "NGO association is required." },
        { status: 403 }
      );
    }

    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        ngoId: payload.ngoId,
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
        isDeleted: false,
        status: "ACTIVE",
      },
      select: { id: true, ngoId: true },
    });

    if (!admin?.ngoId) {
      return NextResponse.json(
        { success: false, message: "Active admin or NGO association not found." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const certificateId = body?.certificateId;

    if (
      typeof certificateId !== "string" ||
      !certificateId.trim()
    ) {
      return NextResponse.json(
        { success: false, message: "Valid certificate ID is required." },
        { status: 400 }
      );
    }

    const certificate = await prisma.certificate.findFirst({
      where: {
        id: certificateId,
        type: "EVENT",
        event: {
          ngoId: admin.ngoId,
          isDeleted: false,
        },
      },
      select: {
        id: true,
        certificateNumber: true,
        status: true,
      },
    });

    if (!certificate) {
      return NextResponse.json(
        { success: false, message: "Certificate not found." },
        { status: 404 }
      );
    }

    if (certificate.status === "REVOKED") {
      return NextResponse.json(
        {
          success: false,
          message: "Certificate is already revoked.",
          data: {
            certificateNumber: certificate.certificateNumber,
            status: certificate.status,
          },
        },
        { status: 409 }
      );
    }

    if (certificate.status !== "VERIFIED") {
      return NextResponse.json(
        {
          success: false,
          message: "Only verified certificates can be revoked.",
        },
        { status: 400 }
      );
    }

    // Only change VERIFIED to REVOKED.
    // This also protects against simultaneous revocation requests.
    const result = await prisma.certificate.updateMany({
      where: {
        id: certificate.id,
        status: "VERIFIED",
      },
      data: {
        status: "REVOKED",
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Certificate status changed. Refresh and try again.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Certificate revoked successfully.",
        data: {
          id: certificate.id,
          certificateNumber: certificate.certificateNumber,
          status: "REVOKED",
        },
      },
      {
        headers: { "Cache-Control": "no-store" },
      }
    );

  } catch (error) {
    console.error("PATCH /api/admin/certificates ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to revoke certificate." },
      { status: 500 }
    );
  }
}

// DELETE handler starts here
export async function DELETE(req: NextRequest) {

  try {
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
        { success: false, message: "Unauthorized access." },
        { status: 403 }
      );
    }

    if (!payload.ngoId) {
      return NextResponse.json(
        { success: false, message: "NGO association is required." },
        { status: 403 }
      );
    }

    const admin = await prisma.user.findFirst({
      where: {
        id: payload.id,
        ngoId: payload.ngoId,
        role: { in: ["ADMIN", "SUPER_ADMIN"] },
        isDeleted: false,
        status: "ACTIVE",
      },
      select: {
        id: true,
        ngoId: true,
      },
    });

    if (!admin?.ngoId) {
      return NextResponse.json(
        { success: false, message: "Active admin not found." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    const certificateId =
      typeof body?.certificateId === "string"
        ? body.certificateId.trim()
        : "";

    if (!certificateId) {
      return NextResponse.json(
        { success: false, message: "Valid certificate ID is required." },
        { status: 400 }
      );
    }

    // Verify the certificate belongs to this NGO.
    const certificate = await prisma.certificate.findFirst({
      where: {
        id: certificateId,
        type: "EVENT",
        event: {
          ngoId: admin.ngoId,
        },
      },
      select: {
        id: true,
        certificateNumber: true,
      },
    });

    if (!certificate) {
      return NextResponse.json(
        { success: false, message: "Certificate not found." },
        { status: 404 }
      );
    }

    // Permanently delete the certificate database record.
    await prisma.certificate.delete({
      where: { id: certificate.id },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Certificate ${certificate.certificateNumber} permanently deleted.`,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("DELETE /api/admin/certificates ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete certificate." },
      { status: 500 }
    );
  }
}
