
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { ErrorSeverity } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { verifyOtp } from "../../../../lib/email-otp";
import { logSystemError } from "../../../../lib/system-error";

import {
  otpVerifyEmailLimit,
  otpVerifyIpLimit,
  getOtpEmailRateLimitKey,
  getOtpIpRateLimitKey,
} from "../../../../lib/otp-rate-limit";

const MAX_OTP_ATTEMPTS = 5;

function getClientIp(req: Request): string {
  // Trust these headers only when supplied by your hosting proxy.
  const forwardedFor = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");

  return (
    forwardedFor?.split(",")[0]?.trim() ||
    realIp?.trim() ||
    "unknown"
  );
}

export async function POST(req: Request) {
  const requestId = randomUUID();

  try {
    // 1. Parse request body.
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

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid verification request.",
        },
        { status: 400 }
      );
    }

    const { email: emailValue, otp: otpValue } =
      body as Record<string, unknown>;

    // 2. Normalize and validate input.
    const email =
      typeof emailValue === "string"
        ? emailValue.trim().toLowerCase()
        : "";

    const otp =
      typeof otpValue === "string"
        ? otpValue.trim()
        : "";

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email || email.length > 254 || !emailRegex.test(email)) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid email address.",
        },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        {
          success: false,
          message: "Enter a valid six-digit verification code.",
        },
        { status: 400 }
      );
    }

    // 3. Apply independent email and IP rate limits.
    const ip = getClientIp(req);

    const [emailLimit, ipLimit] = await Promise.all([
      otpVerifyEmailLimit.limit(getOtpEmailRateLimitKey(email)),
      otpVerifyIpLimit.limit(getOtpIpRateLimitKey(ip)),
    ]);

    if (!emailLimit.success || !ipLimit.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many verification attempts. Please try again later.",
        },
        { status: 429 }
      );
    }

    // 4. Find the user.
    const user = await prisma.user.findFirst({
      where: {
        email,
        isDeleted: false,
      },
      select: {
        id: true,
        emailVerified: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired verification code.",
        },
        { status: 400 }
      );
    }

    // 5. Avoid verifying an account that is already verified.
    if (user.emailVerified) {
      return NextResponse.json({
        success: true,
        message: "Email address is already verified.",
      });
    }

    // 6. Retrieve the stored OTP record.
    const otpRecord =
      await prisma.emailVerificationOtp.findUnique({
        where: {
          userId: user.id,
        },
      });

    if (!otpRecord) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or expired verification code. Request a new code.",
        },
        { status: 400 }
      );
    }

    const now = new Date();

    // 7. Check expiry.
    if (otpRecord.expiresAt.getTime() <= now.getTime()) {
      await prisma.emailVerificationOtp.deleteMany({
        where: {
          userId: user.id,
          codeHash: otpRecord.codeHash,
        },
      });

      return NextResponse.json(
        {
          success: false,
          message: "Verification code has expired. Request a new code.",
        },
        { status: 400 }
      );
    }

    // 8. Check maximum attempts.
    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await prisma.emailVerificationOtp.deleteMany({
        where: {
          userId: user.id,
          codeHash: otpRecord.codeHash,
        },
      });

      return NextResponse.json(
        {
          success: false,
          message: "Maximum verification attempts reached. Request a new code.",
        },
        { status: 400 }
      );
    }

    // 9. Compare submitted OTP with stored HMAC hash.
    const isValidOtp = verifyOtp(otp, otpRecord.codeHash);

    if (!isValidOtp) {
      // Increment attempts atomically, only if the same OTP
      // is still active and has not reached the attempt limit.
      await prisma.emailVerificationOtp.updateMany({
        where: {
          userId: user.id,
          codeHash: otpRecord.codeHash,
          expiresAt: {
            gt: now,
          },
          attempts: {
            lt: MAX_OTP_ATTEMPTS,
          },
        },
        data: {
          attempts: {
            increment: 1,
          },
        },
      });

      const updatedRecord =
        await prisma.emailVerificationOtp.findUnique({
          where: {
            userId: user.id,
          },
          select: {
            attempts: true,
            codeHash: true,
          },
        });

      if (
        updatedRecord &&
        updatedRecord.codeHash === otpRecord.codeHash &&
        updatedRecord.attempts >= MAX_OTP_ATTEMPTS
      ) {
        await prisma.emailVerificationOtp.deleteMany({
          where: {
            userId: user.id,
            codeHash: otpRecord.codeHash,
          },
        });

        return NextResponse.json(
          {
            success: false,
            message: "Maximum verification attempts reached. Request a new code.",
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        {
          success: false,
          message: "Incorrect verification code.",
        },
        { status: 400 }
      );
    }

    // 10. Verify email and consume OTP in one transaction.
    const verified = await prisma.$transaction(async (tx) => {
      const userUpdate = await tx.user.updateMany({
        where: {
          id: user.id,
          isDeleted: false,
          emailVerified: null,
        },
        data: {
          emailVerified: now,
        },
      });

      if (userUpdate.count !== 1) {
        return false;
      }

      // Delete only the exact OTP that was verified.
      const otpDelete = await tx.emailVerificationOtp.deleteMany({
        where: {
          userId: user.id,
          codeHash: otpRecord.codeHash,
          expiresAt: {
            gt: now,
          },
          attempts: {
            lt: MAX_OTP_ATTEMPTS,
          },
        },
      });

      if (otpDelete.count !== 1) {
        throw new Error("OTP could not be consumed safely.");
      }

      return true;
    });

    if (!verified) {
      return NextResponse.json(
        {
          success: false,
          message: "Verification could not be completed. Please try again.",
        },
        { status: 409 }
      );
    }

    // 11. Return success.
    return NextResponse.json({
      success: true,
      message: "Email verified successfully. You can now log in.",
    });
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
      message: "Unexpected server error during email OTP verification.",
      errorType,
      endpoint: "/api/auth/verify-otp",
      method: "POST",
      statusCode: 500,
      ngoId: null,
      userId: null,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "verify_email_otp",
      },
    });

    console.error("VERIFY OTP API FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Unable to verify email. Please try again.",
        requestId,
      },
      { status: 500 }
    );
  }
}
