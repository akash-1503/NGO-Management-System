
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { ErrorSeverity } from "@prisma/client";

import { prisma } from "../../../../../lib/prisma";
import { logSystemError } from "../../../../../lib/system-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ certificateNumber: string }>;
  }
) {
  const requestId = randomUUID();
  const endpoint = new URL(request.url).pathname;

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
          select: {
            name: true,
          },
        },
        event: {
          select: {
            title: true,
            startDate: true,
            ngo: {
              select: {
                name: true,
              },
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
          headers: {
            "Cache-Control": "no-store",
          },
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
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
      message:
        "Unexpected server failure during public certificate verification.",
      errorType,
      endpoint,
      method: "GET",
      statusCode: 500,
      ngoId: null,
      userId: null,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "public_certificate_verification",
      },
    });

    console.error("PUBLIC CERTIFICATE VERIFICATION FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify the certificate right now.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
