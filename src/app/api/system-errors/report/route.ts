
import { NextRequest, NextResponse } from "next/server";
import { ErrorSeverity } from "@prisma/client";
import { randomUUID } from "crypto";

import { prisma } from "../../../../lib/prisma";
import { verifyToken } from "../../../../lib/jwt";
import { logSystemError } from "../../../../lib/system-error";

// Basic per-process rate limit.
// Use a shared rate limiter for multi-instance production deployments.
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

const WINDOW_MS = 60_000;
const MAX_REPORTS_PER_WINDOW = 20;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_STACK_LENGTH = 5000;

const ALLOWED_ERROR_TYPES = new Set([
  "BROWSER_ERROR",
  "UNHANDLED_REJECTION",
  "REACT_ERROR",
]);

function sanitizeText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;

  return value
    .replace(/[\r\n\t]+/g, " ")
    .replace(
      /(authorization\s*[:=]\s*bearer\s+)[^\s,;]+/gi,
      "$1[REDACTED]",
    )
    .replace(
      /((?:password|token|secret|api[_-]?key)\s*[:=]\s*)["']?[^"'\s,;]+["']?/gi,
      "$1[REDACTED]",
    )
    .slice(0, maxLength);
}

function getClientKey(req: NextRequest): string {
  // Configure trusted proxy headers correctly in production.
  // Never use this value as an authenticated user identity.
  const forwardedFor = req.headers.get("x-forwarded-for");
  const address = forwardedFor?.split(",")[0]?.trim();

  return address || "unknown";
}

function isRateLimited(key: string): boolean {
  const now = Date.now();

  // Remove expired entries periodically when requests arrive.
  for (const [storedKey, entry] of rateLimitStore) {
    if (entry.resetAt <= now) rateLimitStore.delete(storedKey);
  }

  const current = rateLimitStore.get(key);

  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + WINDOW_MS,
    });
    return false;
  }

  if (current.count >= MAX_REPORTS_PER_WINDOW) {
    return true;
  }

  current.count += 1;
  return false;
}

export async function POST(req: NextRequest) {
  const requestId = randomUUID();

  try {
    const clientKey = getClientKey(req);

    if (isRateLimited(clientKey)) {
      return NextResponse.json(
        { success: false, message: "Too many error reports." },
        {
          status: 429,
          headers: { "Retry-After": "60" },
        },
      );
    }

    const contentLength = Number(req.headers.get("content-length") || 0);

    if (contentLength > 12_000) {
      return NextResponse.json(
        { success: false, message: "Request is too large." },
        { status: 413 },
      );
    }

    const body: unknown = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid report." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;
    const message = sanitizeText(input.message, MAX_MESSAGE_LENGTH);
    const stack = sanitizeText(input.stack, MAX_STACK_LENGTH);
    const errorType =
      typeof input.errorType === "string" &&
      ALLOWED_ERROR_TYPES.has(input.errorType)
        ? input.errorType
        : "BROWSER_ERROR";

    if (!message?.trim()) {
      return NextResponse.json(
        { success: false, message: "A valid error message is required." },
        { status: 400 },
      );
    }

    // Only accept a same-origin relative pathname, not a full URL or query string.
    const rawEndpoint =
      typeof input.endpoint === "string" ? input.endpoint : "/";

    const endpoint =
      rawEndpoint.startsWith("/") &&
      !rawEndpoint.startsWith("//") &&
      !rawEndpoint.includes("?") &&
      !rawEndpoint.includes("#")
        ? rawEndpoint.slice(0, 300)
        : "/";

    // Client identity fields are deliberately ignored.
    // Identity is derived from the existing verified cookie.
    let userId: string | null = null;
    let ngoId: string | null = null;

    const token = req.cookies.get("token")?.value;

    if (token) {
      try {
        const payload = verifyToken(token);

        const user = await prisma.user.findFirst({
          where: {
            id: payload.id,
            isDeleted: false,
            status: "ACTIVE",
          },
          select: {
            id: true,
            ngoId: true,
          },
        });

        if (user) {
          userId = user.id;
          ngoId = user.ngoId;
        }
      } catch {
        // Invalid tokens are not treated as authenticated identities.
        // Continue as an anonymous report.
      }
    }

    const saved = await logSystemError({
      error: message,
      message,
      errorType,
      endpoint,
      method: "CLIENT",
      ngoId,
      userId,
      severity: ErrorSeverity.ERROR,
      requestId,
      stack: stack ?? null,
      metadata: {
        source: "browser",
        // Do not store arbitrary client-supplied metadata.
      },
    });

    if (!saved) {
      return NextResponse.json(
        { success: false, message: "Unable to record the error report." },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { success: true, message: "Error report received." },
      { status: 201 },
    );
  } catch (error) {
    // Keep server-side details out of the response.
    console.error("SYSTEM ERROR REPORT ENDPOINT FAILED:", {
      requestId,
      error,
    });

    return NextResponse.json(
      { success: false, message: "Unable to process the error report." },
      { status: 500 },
    );
  }
}
