
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { contactRateLimit } from "../../../lib/contact-rate-limit";

const resend = new Resend(process.env.RESEND_API_KEY);

const MAX_MESSAGE_LENGTH = 5000;

function isValidEmail(email: string): boolean {
  return (
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export async function POST(request: NextRequest) {
  try {
    // 1. Check server configuration.
    if (!process.env.RESEND_API_KEY) {
      console.error("RESEND_API_KEY is not configured.");
      return NextResponse.json(
        { success: false, message: "Email service is not configured." },
        { status: 500 },
      );
    }

    // 2. Parse the request body.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid request." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;

    // 3. Validate the contact form fields.
    const name =
      typeof input.name === "string" ? input.name.trim() : "";
    const email =
      typeof input.email === "string"
        ? input.email.trim().toLowerCase()
        : "";
    const subject =
      typeof input.subject === "string" ? input.subject.trim() : "";
    const message =
      typeof input.message === "string" ? input.message.trim() : "";

    if (
      !name ||
      name.length > 120 ||
      !isValidEmail(email) ||
      !subject ||
      subject.length > 200 ||
      !message ||
      message.length > MAX_MESSAGE_LENGTH
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Please enter a valid name, email, subject, and message (maximum 5000 characters).",
        },
        { status: 400 },
      );
    }

    // 4. Verify the Cloudflare Turnstile token.
    const turnstileToken =
      typeof input.turnstileToken === "string"
        ? input.turnstileToken
        : "";

    if (!turnstileToken || !process.env.TURNSTILE_SECRET_KEY) {
      return NextResponse.json(
        {
          success: false,
          message: "Please complete the security check.",
        },
        { status: 400 },
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim();

    if (!ip) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to verify your request. Please try again.",
        },
        { status: 503 },
      );
    }

    const verificationResponse = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          secret: process.env.TURNSTILE_SECRET_KEY,
          response: turnstileToken,
          remoteip: ip,
        }),
        cache: "no-store",
      },
    );

    if (!verificationResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          message: "Security verification is unavailable.",
        },
        { status: 503 },
      );
    }

    const verification = await verificationResponse.json();

if (!verification.success) {
  console.error(
    "Turnstile verification failed:",
    verification["error-codes"],
  );

  return NextResponse.json(
    {
      success: false,
      message: "Security verification failed. Please try again.",
    },
    { status: 400 },
  );
}

    // 5. Apply rate limiting before sending email.
    try {
      const { success, reset } = await contactRateLimit.limit(ip);

      if (!success) {
        return NextResponse.json(
          {
            success: false,
            message:
              "You've sent too many messages. Please try again in a few minutes.",
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(
                Math.max(1, Math.ceil((reset - Date.now()) / 1000)),
              ),
            },
          },
        );
      }
    } catch (error) {
      console.error("Contact rate limiter error:", error);

      // Fail closed if rate limiting is unavailable.
      return NextResponse.json(
        {
          success: false,
          message: "The contact service is temporarily unavailable.",
        },
        { status: 503 },
      );
    }

    // 6. Check the email destination and sender.
    const to = process.env.CONTACT_EMAIL;
    const from = process.env.RESEND_FROM_EMAIL;

    if (!to || !from) {
      console.error("CONTACT_EMAIL or RESEND_FROM_EMAIL is missing.");
      return NextResponse.json(
        { success: false, message: "Email service is not configured." },
        { status: 500 },
      );
    }

    // 7. Send the email through Resend.
    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      replyTo: email,
      subject: `Contact form: ${subject}`,
      text: [
        "New message from the NishkamNGO contact form",
        "",
        `Name: ${name}`,
        `Email: ${email}`,
        `Subject: ${subject}`,
        "",
        "Message:",
        message,
      ].join("\n"),
    });

    if (error) {
      console.error("Resend contact email error:", error);
      return NextResponse.json(
        {
          success: false,
          message: "We couldn't send your message. Please try again later.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Your message has been sent successfully.",
      id: data?.id,
    });
  } catch (error) {
    console.error("Contact form API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong. Please try again later.",
      },
      { status: 500 },
    );
  }
}
