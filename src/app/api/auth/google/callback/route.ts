
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "../../../../../lib/prisma";
import { Role, ErrorSeverity } from "@prisma/client";
import { generateToken } from "../../../../../lib/jwt";
import { logSystemError } from "../../../../../lib/system-error";

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfo {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(req: NextRequest) {
  const requestId = randomUUID();
  const endpoint = new URL(req.url).pathname;

  let logUserId: string | null = null;
  let logNgoId: string | null = null;

  // Redirect helper also clears the temporary OAuth state cookie.
  const loginRedirect = (error: string) => {
    const response = NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error)}`, req.url)
    );

    response.cookies.delete("google_oauth_state");
    return response;
  };

  try {
    const url = new URL(req.url);

    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const googleError = url.searchParams.get("error");

    // 1. Google authorization error (including user cancellation).
    if (googleError) {
      return loginRedirect("google_auth_failed");
    }

    // 2. Authorization code validation.
    if (!code) {
      return loginRedirect("missing_google_code");
    }

    // 3. OAuth state validation (CSRF protection).
    const savedState = req.cookies.get("google_oauth_state")?.value;

    if (!state || !savedState || state !== savedState) {
      console.error("GOOGLE OAUTH STATE VALIDATION FAILED", {
        requestId,
      });

      return loginRedirect("invalid_google_state");
    }

    // 4. Environment configuration.
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
      const missingConfiguration = [
        !clientId && "GOOGLE_CLIENT_ID",
        !clientSecret && "GOOGLE_CLIENT_SECRET",
        !redirectUri && "GOOGLE_REDIRECT_URI",
      ].filter(Boolean);

      await logSystemError({
        error: new Error("Google OAuth configuration is incomplete."),
        message: "Google OAuth callback configuration is incomplete.",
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
          operation: "google_oauth_callback",
          missingConfiguration,
        },
      });

      return loginRedirect("google_configuration_error");
    }

    // 5. Exchange authorization code for Google tokens.
    const tokenResponse = await fetch(
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }).toString(),
        cache: "no-store",
      }
    );

    const tokenData =
      (await tokenResponse.json()) as GoogleTokenResponse;

    if (!tokenResponse.ok || !tokenData.access_token) {
      // Do not log tokenData: provider responses may contain credentials.
      console.error("GOOGLE TOKEN EXCHANGE FAILED", {
        requestId,
        status: tokenResponse.status,
      });

      return loginRedirect("google_token_failed");
    }

    // 6. Retrieve Google user information.
    const googleUserResponse = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
        cache: "no-store",
      }
    );

    const googleUser =
      (await googleUserResponse.json()) as GoogleUserInfo;

    if (!googleUserResponse.ok || !googleUser.email) {
      console.error("GOOGLE USER INFO REQUEST FAILED", {
        requestId,
        status: googleUserResponse.status,
      });

      return loginRedirect("google_user_failed");
    }

    // 7. Require a verified Google email.
    if (googleUser.email_verified !== true) {
      return loginRedirect("google_email_not_verified");
    }

    const email = googleUser.email.trim().toLowerCase();

    // 8. Single NGO configuration.
    const ngo = await prisma.nGO.findFirst({
      select: {
        id: true,
        name: true,
      },
    });

    if (!ngo) {
      await logSystemError({
        error: new Error("No NGO is configured in the database."),
        message: "Google OAuth cannot continue because no NGO was found.",
        errorType: "NGO_CONFIGURATION_ERROR",
        endpoint,
        method: "GET",
        statusCode: 500,
        ngoId: null,
        userId: null,
        severity: ErrorSeverity.CRITICAL,
        requestId,
        metadata: {
          source: "api",
          operation: "google_oauth_callback",
        },
      });

      return loginRedirect("ngo_not_configured");
    }

    logNgoId = ngo.id;

    // 9. Find existing user.
    let user = await prisma.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        role: true,
        status: true,
        ngoId: true,
        isDeleted: true,
      },
    });

    // 10. Existing user.
    if (user) {
      logUserId = user.id;

      if (user.isDeleted) {
        return loginRedirect("account_deleted");
      }

      if (String(user.status) !== "ACTIVE") {
        return loginRedirect("account_inactive");
      }

      // Check NGO association.
      if (user.ngoId && user.ngoId !== ngo.id) {
        console.error("GOOGLE OAUTH NGO ASSOCIATION MISMATCH", {
          requestId,
          userId: user.id,
        });

        return loginRedirect("invalid_ngo_association");
      }

      // Update existing user.
      user = await prisma.user.update({
        where: {
          id: user.id,
        },
        data: {
          isRegisteredAccount: true,
          ...(googleUser.picture
            ? { image: googleUser.picture }
            : {}),
          ...(googleUser.name && !user.name
            ? { name: googleUser.name }
            : {}),
          ...(user.ngoId === null
            ? { ngoId: ngo.id }
            : {}),
          emailVerified: new Date(),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          image: true,
          role: true,
          status: true,
          ngoId: true,
          isDeleted: true,
        },
      });
    }

    // 11. Create new Google user.
    if (!user) {
      user = await prisma.user.create({
        data: {
          name: googleUser.name || email.split("@")[0],
          email,
          password: null,
          image: googleUser.picture || null,
          role: Role.USER,
          ngoId: ngo.id,
          emailVerified: new Date(),
          isDeleted: false,
          isRegisteredAccount: true,
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          image: true,
          role: true,
          status: true,
          ngoId: true,
          isDeleted: true,
        },
      });
    }

    logUserId = user.id;
    logNgoId = user.ngoId;

    // 12. Generate existing JWT.
    const jwtToken = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      ngoId: user.ngoId,
    });

    // 13. Determine dashboard.
    let dashboard = "/dashboard";

    switch (user.role) {
      case Role.SUPER_ADMIN:
        dashboard = "/superadmin";
        break;

      case Role.ADMIN:
        dashboard = "/admin";
        break;

      case Role.VOLUNTEER:
        dashboard = "/volunteer";
        break;

      case Role.USER:
      default:
        dashboard = "/user";
        break;
    }

    // 14. Redirect and set authentication cookie.
    const response = NextResponse.redirect(
      new URL(dashboard, req.url)
    );

    response.cookies.set("token", jwtToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    // Remove temporary OAuth state cookie.
    response.cookies.delete("google_oauth_state");

    return response;
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
      message: "Unexpected server failure during Google OAuth callback.",
      errorType,
      endpoint,
      method: "GET",
      statusCode: 500,
      ngoId: logNgoId,
      userId: logUserId,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "google_oauth_callback",
      },
    });

    console.error("GOOGLE OAUTH CALLBACK FAILED", {
      requestId,
      errorType,
    });

    return loginRedirect("google_login_failed");
  }
}
