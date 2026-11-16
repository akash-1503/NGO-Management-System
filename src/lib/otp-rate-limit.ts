
import { createHash } from "crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

if (!url || !token) {
  throw new Error("Upstash rate limiting is not configured.");
}

const redis = new Redis({ url, token });

function hashIdentifier(value: string): string {
  return createHash("sha256")
    .update(value.trim().toLowerCase())
    .digest("hex");
}

// OTP sending limits
export const otpSendEmailLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(3, "10 m"),
  prefix: "nishkam:otp:send:email",
  analytics: false,
});

export const otpSendIpLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, "10 m"),
  prefix: "nishkam:otp:send:ip",
  analytics: false,
});

// OTP verification limits
export const otpVerifyEmailLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, "10 m"),
  prefix: "nishkam:otp:verify:email",
  analytics: false,
});

export const otpVerifyIpLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(20, "10 m"),
  prefix: "nishkam:otp:verify:ip",
});

// Use normalized, hashed identifiers rather than raw email addresses.
export function getOtpEmailRateLimitKey(email: string): string {
  return hashIdentifier(email);
}

// IP addresses are hashed before being used as Redis identifiers.
export function getOtpIpRateLimitKey(ip: string): string {
  return hashIdentifier(ip);
}
