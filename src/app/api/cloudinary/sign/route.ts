
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { Role, ErrorSeverity } from "@prisma/client";

import { verifyToken } from "../../../../lib/jwt";
import { prisma } from "../../../../lib/prisma";
import cloudinary from "../../../../lib/cloudinary";
import { logSystemError } from "../../../../lib/system-error";

import {
  ALLOWED_CLOUDINARY_FOLDERS,
  CLOUDINARY_FOLDERS,
} from "../../../../lib/cloudinary-folders";

export async function POST(req: Request) {
  const requestId = randomUUID();
  const endpoint = new URL(req.url).pathname;

  let logUserId: string | null = null;
  let logNgoId: string | null = null;

  try {
    // 1. Get authentication token.
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required.",
        },
        { status: 401 }
      );
    }

    // 2. Verify JWT.
    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired authentication token.",
        },
        { status: 401 }
      );
    }

    if (!payload) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid authentication token.",
        },
        { status: 401 }
      );
    }

    // 3. Verify authenticated user from database.
    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        isDeleted: false,
      },
      select: {
        id: true,
        role: true,
        ngoId: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "User account not found.",
        },
        { status: 403 }
      );
    }

    logUserId = user.id;
    logNgoId = user.ngoId;

    // 4. Read request body.
    const body = await req.json();
    const paramsToSign = body?.paramsToSign;

    if (
      !paramsToSign ||
      typeof paramsToSign !== "object" ||
      Array.isArray(paramsToSign)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Cloudinary signature parameters.",
        },
        { status: 400 }
      );
    }

    // 5. Validate Cloudinary folder.
    const folder = paramsToSign.folder;

    if (
      typeof folder !== "string" ||
      !ALLOWED_CLOUDINARY_FOLDERS.has(
        folder as Parameters<
          typeof ALLOWED_CLOUDINARY_FOLDERS.has
        >[0]
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Cloudinary folder.",
        },
        { status: 400 }
      );
    }

    // 6. Authorize folder based on user role.
    const profileAvatarFolder =
      CLOUDINARY_FOLDERS.profile.avatar;

    const isProfileAvatarUpload =
      folder === profileAvatarFolder;

    const canManageNgoMedia =
      user.role === Role.ADMIN ||
      user.role === Role.SUPER_ADMIN;

    if (!isProfileAvatarUpload && !canManageNgoMedia) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You are only allowed to upload a profile photo.",
        },
        { status: 403 }
      );
    }

    // 7. NGO validation for admin-managed media.
    if (canManageNgoMedia && !user.ngoId) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Administrator is not associated with an NGO.",
        },
        { status: 403 }
      );
    }

    // 8. Validate timestamp.
    if (
      typeof paramsToSign.timestamp !== "number" &&
      typeof paramsToSign.timestamp !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Cloudinary timestamp.",
        },
        { status: 400 }
      );
    }

    // 9. Validate upload preset.
    if (
      paramsToSign.upload_preset !==
      process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Cloudinary upload preset.",
        },
        { status: 400 }
      );
    }

    // 10. Check Cloudinary secret.
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!apiSecret) {
      await logSystemError({
        error: new Error("CLOUDINARY_API_SECRET is not configured."),
        message:
          "Cloudinary signature generation failed because the API secret is missing.",
        errorType: "CLOUDINARY_CONFIGURATION_ERROR",
        endpoint,
        method: "POST",
        statusCode: 500,
        ngoId: logNgoId,
        userId: logUserId,
        severity: ErrorSeverity.CRITICAL,
        requestId,
        metadata: {
          source: "api",
          operation: "cloudinary_signature",
          missingConfiguration: "CLOUDINARY_API_SECRET",
        },
      });

      return NextResponse.json(
        {
          success: false,
          message:
            "Cloudinary server configuration is incomplete.",
        },
        { status: 500 }
      );
    }

    // 11. Generate Cloudinary signature.
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      apiSecret
    );

    // 12. Return signature.
    return NextResponse.json({
      success: true,
      signature,
      apiKey: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
    });
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
      message:
        "Unexpected server failure while generating a Cloudinary upload signature.",
      errorType,
      endpoint,
      method: "POST",
      statusCode: 500,
      ngoId: logNgoId,
      userId: logUserId,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "cloudinary_signature",
      },
    });

    console.error("CLOUDINARY SIGNATURE FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message:
          "Unable to generate Cloudinary upload signature.",
      },
      { status: 500 }
    );
  }
}
