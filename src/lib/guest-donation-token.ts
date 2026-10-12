
import "server-only";

import crypto from "node:crypto";

const TOKEN_VERSION = 1;
const TOKEN_TTL_SECONDS = 2 * 60 * 60; // 2 hours

type GuestDonationTokenPayload = {
  v: typeof TOKEN_VERSION;
  donationId: string;
  orderId: string;
  iat: number;
  exp: number;
};

export type GuestDonationTokenInput = {
  donationId: string;
  orderId: string;
};

function getTokenSecret(): string {
  const secret = process.env.GUEST_DONATION_TOKEN_SECRET;

  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error(
      "GUEST_DONATION_TOKEN_SECRET must contain at least 32 bytes.",
    );
  }

  return secret;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getTokenSecret())
    .update(encodedPayload, "utf8")
    .digest("base64url");
}

/**
 * Creates a short-lived token bound to one donation and one Razorpay order.
 * Call this only on the server, after the pending donation has been created.
 */
export function createGuestDonationToken(
  input: GuestDonationTokenInput,
): string {
  if (
    !input.donationId.trim() ||
    !input.orderId.trim()
  ) {
    throw new Error("Donation ID and Razorpay order ID are required.");
  }

  const now = Math.floor(Date.now() / 1000);

  const payload: GuestDonationTokenPayload = {
    v: TOKEN_VERSION,
    donationId: input.donationId,
    orderId: input.orderId,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };

  const encodedPayload = Buffer.from(
    JSON.stringify(payload),
    "utf8",
  ).toString("base64url");

  const signature = signPayload(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies the token signature, expiry, and donation/order binding.
 * Returns false for invalid tokens instead of exposing token details.
 */
export function verifyGuestDonationToken(
  token: unknown,
  expected: GuestDonationTokenInput,
): boolean {
  try {
    if (
      typeof token !== "string" ||
      token.length === 0 ||
      token.length > 4096 ||
      !expected.donationId.trim() ||
      !expected.orderId.trim()
    ) {
      return false;
    }

    const parts = token.split(".");

    if (parts.length !== 2) {
      return false;
    }

    const [encodedPayload, receivedSignature] = parts;

    if (
      !encodedPayload ||
      !receivedSignature ||
      !/^[A-Za-z0-9_-]+$/.test(encodedPayload) ||
      !/^[A-Za-z0-9_-]{43}$/.test(receivedSignature)
    ) {
      return false;
    }

    const expectedSignature = Buffer.from(
      signPayload(encodedPayload),
      "base64url",
    );

    const actualSignature = Buffer.from(
      receivedSignature,
      "base64url",
    );

    if (
      expectedSignature.length !== actualSignature.length ||
      !crypto.timingSafeEqual(expectedSignature, actualSignature)
    ) {
      return false;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<GuestDonationTokenPayload>;

    const now = Math.floor(Date.now() / 1000);

    if (
      payload.v !== TOKEN_VERSION ||
      typeof payload.donationId !== "string" ||
      typeof payload.orderId !== "string" ||
      !Number.isSafeInteger(payload.iat) ||
      !Number.isSafeInteger(payload.exp) ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number"
    ) {
      return false;
    }

    // Reject expired tokens and malformed or excessively long validity windows.
    if (
      payload.exp <= now ||
      payload.iat > now + 60 ||
      payload.exp <= payload.iat ||
      payload.exp - payload.iat > TOKEN_TTL_SECONDS
    ) {
      return false;
    }

    return (
      payload.donationId === expected.donationId &&
      payload.orderId === expected.orderId
    );
  } catch {
    // Includes missing configuration, invalid JSON, and malformed tokens.
    return false;
  }
}
