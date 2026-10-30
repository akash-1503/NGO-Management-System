
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, randomUUID } from "node:crypto";
import { ErrorSeverity } from "@prisma/client";

import { logSystemError } from "../../../../lib/system-error";

export async function GET(req: NextRequest) {
  const requestId = randomUUID();
  const endpoint = new URL(req.url).pathname;

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;

    if (!clientId || !redirectUri) {
      const missingConfig = !clientId
        ? "GOOGLE_CLIENT_ID"
        : "GOOGLE_REDIRECT_URI";

      await logSystemError({
        error: new Error(`${missingConfig} is not configured.`),
        message: `Google OAuth configuration is missing: ${missingConfig}.`,
        errorType: "OAUTH_CONFIGURATION_ERROR",
        endpoint,
        method: "GET",
        statusCode: 500,
        ngoId: null,
        userId: null,
        severity: ErrorSeverity.CRITICAL,
        requestId,
        metadata: {
          source: "api",
          operation: "google_oauth_start",
          missingConfiguration: missingConfig,
        },
      });

      return NextResponse.json(
        {
          success: false,
          message: "Google authentication is not configured.",
        },
        { status: 500 }
      );
    }

    // Generate a cryptographically secure OAuth state.
    const state = randomBytes(32).toString("hex");

    const googleUrl = new URL(
      "https://accounts.google.com/o/oauth2/v2/auth"
    );

    googleUrl.searchParams.set("client_id", clientId);
    googleUrl.searchParams.set("redirect_uri", redirectUri);
    googleUrl.searchParams.set("response_type", "code");
    googleUrl.searchParams.set("scope", "openid email profile");
    googleUrl.searchParams.set("access_type", "online");
    googleUrl.searchParams.set("prompt", "select_account");
    googleUrl.searchParams.set("state", state);

    const response = NextResponse.redirect(googleUrl.toString());

    response.cookies.set("google_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 10 * 60,
    });

    return response;
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
      message: "Unexpected failure while starting Google OAuth authentication.",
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
        operation: "google_oauth_start",
      },
    });

    console.error("GOOGLE OAUTH START FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Unable to start Google authentication.",
      },
      { status: 500 }
    );
  }
}
