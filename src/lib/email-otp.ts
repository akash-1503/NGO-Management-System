
import {
  createHmac,
  randomInt,
  timingSafeEqual,
} from "crypto";

const OTP_LENGTH = 6;

function getOtpSecret(): string {
  const secret = process.env.OTP_HASH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      "OTP_HASH_SECRET must be configured with at least 32 characters."
    );
  }

  return secret;
}

/**
 * Generate a cryptographically secure six-digit OTP.
 */
export function generateOtp(): string {
  return randomInt(0, 1_000_000)
    .toString()
    .padStart(OTP_LENGTH, "0");
}

/**
 * Hash an OTP using HMAC-SHA256 and a server-side secret.
 * Store only this hash in the database.
 */
export function hashOtp(otp: string): string {
  if (!/^\d{6}$/.test(otp)) {
    throw new Error("OTP must contain exactly six digits.");
  }

  return createHmac("sha256", getOtpSecret())
    .update(otp)
    .digest("hex");
}

/**
 * Compare an entered OTP with the stored hash.
 */
export function verifyOtp(
  enteredOtp: string,
  storedHash: string
): boolean {
  if (!/^\d{6}$/.test(enteredOtp)) {
    return false;
  }

  if (!/^[a-f0-9]{64}$/i.test(storedHash)) {
    return false;
  }

  const enteredHash = Buffer.from(
    hashOtp(enteredOtp),
    "hex"
  );

  const savedHash = Buffer.from(storedHash, "hex");

  return timingSafeEqual(enteredHash, savedHash);
}
