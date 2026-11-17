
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

type GalleryMediaPurpose =
  | "COVER"
  | "GALLERY_IMAGE"
  | "GALLERY_VIDEO";

const GALLERY_UPLOAD_CONFIG: Record<
  GalleryMediaPurpose,
  { folder: string; presetEnv: string }
> = {
  COVER: {
    folder: CLOUDINARY_FOLDERS.gallery.covers,
    presetEnv: "CLOUDINARY_COVER_UPLOAD_PRESET",
  },
  GALLERY_IMAGE: {
    folder: CLOUDINARY_FOLDERS.gallery.images,
    presetEnv: "CLOUDINARY_GALLERY_IMAGE_UPLOAD_PRESET",
  },
  GALLERY_VIDEO: {
    folder: CLOUDINARY_FOLDERS.gallery.videos,
    presetEnv: "CLOUDINARY_GALLERY_VIDEO_UPLOAD_PRESET",
  },
};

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

    // 4. Read and validate request body.
    const body = await req.json();
    const paramsToSign = body?.paramsToSign;
    const mediaPurpose = body?.mediaPurpose as
      | GalleryMediaPurpose
      | undefined;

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

    // Only accept the folder and timestamp from the client.
    // The upload preset is always selected by the server.
    const folder = paramsToSign.folder;
    const rawTimestamp = paramsToSign.timestamp;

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

    // 5. Authorize folder based on user role.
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

    // 6. NGO validation for admin-managed media.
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

    // 7. Validate timestamp.
    const timestamp =
      typeof rawTimestamp === "number"
        ? rawTimestamp
        : typeof rawTimestamp === "string" &&
          rawTimestamp.trim() !== ""
          ? Number(rawTimestamp)
          : NaN;

    if (
      !Number.isSafeInteger(timestamp) ||
      timestamp <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Cloudinary timestamp.",
        },
        { status: 400 }
      );
    }

    // 8. Select the upload preset on the server.
    let selectedPreset: string | undefined;

    const galleryConfig = Object.values(
      GALLERY_UPLOAD_CONFIG
    ).find((config) => config.folder === folder);

    if (galleryConfig) {
      // Gallery folders require an explicit matching purpose.
      if (
        !mediaPurpose ||
        !Object.prototype.hasOwnProperty.call(
          GALLERY_UPLOAD_CONFIG,
          mediaPurpose
        ) ||
        GALLERY_UPLOAD_CONFIG[mediaPurpose].folder !== folder
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Gallery upload purpose does not match the requested folder.",
          },
          { status: 400 }
        );
      }

      selectedPreset = process.env[galleryConfig.presetEnv];
      console.info("Cloudinary gallery preset diagnostic:", {
        folder,
        mediaPurpose,
        presetEnv: galleryConfig.presetEnv,
        presetConfigured: Boolean(selectedPreset),
        deployment: process.env.VERCEL_ENV ?? "local",
      });
    } else {
      // Preserve the existing preset for profile and other
      // previously supported upload folders.
      if (mediaPurpose !== undefined) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Gallery media purpose is not valid for this folder.",
          },
          { status: 400 }
        );
      }

      selectedPreset =
        process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
    }

    if (!selectedPreset) {
      await logSystemError({
        error: new Error(
          `Cloudinary upload preset is not configured for folder: ${folder}`
        ),
        message:
          "Cloudinary signature generation failed because the required upload preset is missing.",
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
          folder,
          mediaPurpose: mediaPurpose ?? null,
        },
      });

      return NextResponse.json(
        {
          success: false,
          message:
            "Cloudinary upload configuration is incomplete.",
        },
        { status: 500 }
      );
    }

    // 9. Check Cloudinary credentials.
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const apiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;

    if (!apiSecret || !apiKey) {
      const missingConfiguration = [
        !apiSecret ? "CLOUDINARY_API_SECRET" : null,
        !apiKey ? "NEXT_PUBLIC_CLOUDINARY_API_KEY" : null,
      ].filter(Boolean);

      await logSystemError({
        error: new Error(
          `Missing Cloudinary configuration: ${missingConfiguration.join(", ")}`
        ),
        message:
          "Cloudinary signature generation failed because required credentials are missing.",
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
          missingConfiguration,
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

    // 10. Build signature parameters using server-selected preset.
    const signatureParams = {
      folder,
      timestamp,
      upload_preset: selectedPreset,
    };

    const signature = cloudinary.utils.api_sign_request(
      signatureParams,
      apiSecret
    );

    // 11. Return signature and selected preset.
    return NextResponse.json({
      success: true,
      signature,
      apiKey,
      uploadPreset: selectedPreset,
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
