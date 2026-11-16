
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { ErrorSeverity, UserStatus } from "@prisma/client";
import { Role} from "@prisma/client";
import { prisma } from "../../../../lib/prisma";
import { verifyPassword } from "../../../../lib/auth";
import { generateToken } from "../../../../lib/jwt";
import { logSystemError } from "../../../../lib/system-error";

export async function POST(req: Request) {
  const requestId = randomUUID();

  let logUserId: string | null = null;
  let logNgoId: string | null = null;

  try {
    // 1. Read and validate request body.
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid JSON request body.",
        },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid login request.",
        },
        { status: 400 }
      );
    }

    const { email, password } = body as Record<
      string,
      unknown
    >;

    // 2. Normalize input.
    const normalizedEmail =
      typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

    // 3. Validate input.
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      !normalizedEmail ||
      !emailRegex.test(normalizedEmail) ||
      typeof password !== "string" ||
      password.length < 8
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Validation Failed",
        },
        { status: 400 }
      );
    }

    // 4. Find user.
    const user = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        isDeleted: false,
      },
    });

    // 5. User not found.
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Email or Password",
        },
        { status: 401 }
      );
    }

    logUserId = user.id;
    logNgoId = user.ngoId;

    // 6. Check password availability.
    if (!user.password) {
      return NextResponse.json(
        {
          success: false,
          message: "Account has no password",
        },
        { status: 400 }
      );
    }

    // 7. Check account status.
    if (user.status !== UserStatus.ACTIVE) {
      return NextResponse.json(
        {
          success: false,
          message: "Account is inactive",
        },
        { status: 403 }
      );
    }

    // 8. Verify password.
    const isPasswordValid = await verifyPassword(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Email or Password",
        },
        { status: 401 }
      );
    }

    // 9. Require email verification before issuing a JWT.
// Require email verification only for public user accounts.
// Admin and Super Admin accounts can log in without OTP verification.
if (
  user.role === Role.USER &&
  !user.emailVerified
) {
  return NextResponse.json(
    {
      success: false,
      message: "Please verify your email address before logging in.",
      requiresEmailVerification: true,
    },
    { status: 403 }
  );
}

    // 9. Generate JWT.
 const token = generateToken({
  id: user.id,
  ngoId: user.ngoId ?? null,
  role: user.role,
  email: user.email,
});

    // Do not log the email, password, or JWT.

    // 10. Create response.
    const response = NextResponse.json(
      {
        success: true,
        message: "Login Successful",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
        },
      },
      { status: 200 }
    );

    // 11. Set JWT cookie.
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;

  } catch (error) {
    const errorType =
      error instanceof Error
        ? error.name
        : "UNKNOWN_ERROR";

    // Log unexpected server failures only.
    await logSystemError({
      error,
      message: "Unexpected server error during user login.",
      errorType,
      endpoint: "/api/auth/login",
      method: "POST",
      statusCode: 500,
      ngoId: logNgoId,
      userId: logUserId,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "user_login",
      },
    });

    console.error("LOGIN API FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Unable to process login request.",
      },
      { status: 500 }
    );
  }
}
