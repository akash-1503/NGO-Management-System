
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { ErrorSeverity } from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { generateOtp, hashOtp } from "../../../../lib/email-otp";
import { sendVerificationOtpEmail } from "../../../../lib/email";
import { logSystemError } from "../../../../lib/system-error";

import {
  otpSendEmailLimit,
  otpSendIpLimit,
  getOtpEmailRateLimitKey,
  getOtpIpRateLimitKey,
} from "../../../../lib/otp-rate-limit";

const OTP_EXPIRY_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;

function getClientIp(req: Request): string {
  // These headers must be supplied by your trusted hosting proxy.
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
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request." },
        { status: 400 }
      );
    }

    const emailValue = (body as Record<string, unknown>).email;

    const email =
      typeof emailValue === "string"
        ? emailValue.trim().toLowerCase()
        : "";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email || email.length > 254 || !emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, message: "Enter a valid email address." },
        { status: 400 }
      );
    }

    // Apply independent email and IP rate limits.
    const ip = getClientIp(req);

    const [emailLimit, ipLimit] = await Promise.all([
      otpSendEmailLimit.limit(getOtpEmailRateLimitKey(email)),
      otpSendIpLimit.limit(getOtpIpRateLimitKey(ip)),
    ]);

    if (!emailLimit.success || !ipLimit.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many OTP requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(
                emailLimit.success ? 0 : emailLimit.reset,
                ipLimit.success ? 0 : ipLimit.reset
              ) > Date.now()
                ? Math.ceil(
                    (
                      Math.max(
                        emailLimit.success ? 0 : emailLimit.reset,
                        ipLimit.success ? 0 : ipLimit.reset
                      ) - Date.now()
                    ) / 1000
                  )
                : 60
            ),
          },
        }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        email,
        isDeleted: false,
      },
      select: {
        id: true,
        email: true,
        emailVerified: true,
      },
    });

    // Avoid revealing whether an email is registered.
    if (!user || user.emailVerified) {
      return NextResponse.json({
        success: true,
        message:
          "If this email requires verification, a verification code will be sent.",
      });
    }

    const existingOtp =
      await prisma.emailVerificationOtp.findUnique({
        where: { userId: user.id },
        select: { lastSentAt: true },
      });

    if (existingOtp) {
      const elapsedSeconds =
        (Date.now() - existingOtp.lastSentAt.getTime()) / 1000;

      if (elapsedSeconds < RESEND_COOLDOWN_SECONDS) {
        const retryAfter = Math.ceil(
          RESEND_COOLDOWN_SECONDS - elapsedSeconds
        );

        return NextResponse.json(
          {
            success: false,
            message: `Please wait ${retryAfter} seconds before requesting another code.`,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(retryAfter),
            },
          }
        );
      }
    }

    const otp = generateOtp();
    const codeHash = hashOtp(otp);

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000
    );

    // Store the hash, never the original OTP.
    await prisma.emailVerificationOtp.upsert({
      where: {
        userId: user.id,
      },
      create: {
        userId: user.id,
        codeHash,
        expiresAt,
        attempts: 0,
        lastSentAt: now,
      },
      update: {
        codeHash,
        expiresAt,
        attempts: 0,
        lastSentAt: now,
      },
    });

    try {
      await sendVerificationOtpEmail({
        to: user.email,
        otp,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      });
    } catch (emailError) {
      // Remove this OTP if its email could not be sent.
      await prisma.emailVerificationOtp.deleteMany({
        where: {
          userId: user.id,
          codeHash,
        },
      });

      throw emailError;
    }

    return NextResponse.json({
      success: true,
      message: "Verification code sent successfully.",
    });
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
      message: "Unexpected server error while sending email verification OTP.",
      errorType,
      endpoint: "/api/auth/send-otp",
      method: "POST",
      statusCode: 500,
      ngoId: null,
      userId: null,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "send_email_verification_otp",
      },
    });

    console.error("SEND OTP API FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Unable to send verification code. Please try again.",
        requestId,
      },
      { status: 500 }
    );
  }
}
