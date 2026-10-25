
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: {
    params: Promise<{ certificateNumber: string }>;
  }
) {
  try {
    const { certificateNumber } = await context.params;
    const number = certificateNumber.trim();

    if (!number) {
      return NextResponse.json(
        {
          success: false,
          message: "Certificate number is required.",
        },
        { status: 400 }
      );
    }

    // Public verification: no login or token is required.
    const certificate = await prisma.certificate.findUnique({
      where: {
        certificateNumber: number,
      },
      select: {
        certificateNumber: true,
        title: true,
        issuedAt: true,
        status: true,
        type: true,
        user: {
          select: { name: true },
        },
        event: {
          select: {
            title: true,
            startDate: true,
            ngo: {
              select: { name: true },
            },
          },
        },
      },
    });

    if (
      !certificate ||
      certificate.type !== "EVENT" ||
      !certificate.user ||
      !certificate.event
    ) {
      return NextResponse.json(
        {
          success: true,
          data: {
            valid: false,
            status: "NOT_FOUND",
            message: "Certificate not found.",
          },
        },
        {
          status: 404,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const valid = certificate.status === "VERIFIED";

    const message =
      certificate.status === "VERIFIED"
        ? "This certificate is valid."
        : certificate.status === "REVOKED"
          ? "This certificate has been revoked."
          : "This certificate is not currently verified.";

    return NextResponse.json(
      {
        success: true,
        data: {
          valid,
          status: certificate.status,
          message,
          certificateNumber: certificate.certificateNumber,
          title: certificate.title,
          participantName: certificate.user.name,
          eventName: certificate.event.title,
          organizationName: certificate.event.ngo.name,
          eventDate: certificate.event.startDate.toISOString(),
          issuedAt: certificate.issuedAt.toISOString(),
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("Public certificate verification error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify the certificate right now.",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
