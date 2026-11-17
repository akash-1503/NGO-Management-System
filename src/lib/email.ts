
import { Resend } from "resend";

export interface SendVerificationOtpEmailParams {
  to: string;
  otp: string;
  expiresInMinutes?: number;
}

/**
 * Send an email verification OTP using Resend.
 *
 * The OTP must be generated and securely hashed
 * by the calling API before storing it in the database.
 */
export async function sendVerificationOtpEmail({
  to,
  otp,
  expiresInMinutes = 10,
}: SendVerificationOtpEmailParams): Promise<{ id: string }> {
  // 1. Check environment configuration.
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  if (!from) {
    throw new Error("RESEND_FROM_EMAIL is not configured.");
  }

  // 2. Validate email and OTP inputs.
  const normalizedEmail = to.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (
    !normalizedEmail ||
    normalizedEmail.length > 254 ||
    !emailRegex.test(normalizedEmail)
  ) {
    throw new Error("Invalid recipient email address.");
  }

  if (!/^\d{6}$/.test(otp)) {
    throw new Error("OTP must contain exactly 6 digits.");
  }

  if (
    !Number.isInteger(expiresInMinutes) ||
    expiresInMinutes < 1 ||
    expiresInMinutes > 30
  ) {
    throw new Error("Invalid OTP expiration duration.");
  }

  // 3. Initialize Resend.
  const resend = new Resend(apiKey);

  // 4. Prepare email content.
  const subject = "Verify your email - Nishkam Samarpan Foundation";

  const text = [
    "Welcome to Nishkam Samarpan Foundation!",
    "",
    "Use the following verification code to verify your email address:",
    "",
    `Your OTP: ${otp}`,
    "",
    `This code expires in ${expiresInMinutes} minutes.`,
    "",
    "If you did not request this verification, please ignore this email.",
    "",
    "Nishkam Samarpan Foundation",
  ].join("\n");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Verify your email</title>
      </head>

      <body style="
        margin: 0;
        padding: 30px 15px;
        background-color: #f5f7f5;
        font-family: Arial, Helvetica, sans-serif;
      ">
        <div style="
          max-width: 520px;
          margin: 0 auto;
          padding: 35px 25px;
          background-color: #ffffff;
          border-radius: 16px;
          border: 1px solid #e5e7eb;
        ">
          <h2 style="
            margin: 0 0 15px;
            color: #166534;
            text-align: center;
          ">
            Verify Your Email Address
          </h2>

          <p style="
            color: #4b5563;
            font-size: 15px;
            line-height: 1.6;
            text-align: center;
          ">
            Welcome to Nishkam Samarpan Foundation!
            Please use the verification code below to complete
            your registration.
          </p>

          <div style="
            margin: 28px 0;
            padding: 20px;
            background-color: #f0fdf4;
            border: 1px dashed #16a34a;
            border-radius: 12px;
            text-align: center;
          ">
            <div style="
              margin-bottom: 10px;
              color: #6b7280;
              font-size: 12px;
              font-weight: bold;
              letter-spacing: 2px;
            ">
              YOUR VERIFICATION CODE
            </div>

            <div style="
              color: #166534;
              font-size: 34px;
              font-weight: bold;
              letter-spacing: 8px;
            ">
              ${otp}
            </div>
          </div>

          <p style="
            color: #4b5563;
            font-size: 14px;
            text-align: center;
          ">
            This verification code expires in
            <strong>${expiresInMinutes} minutes</strong>.
          </p>

          <p style="
            margin-top: 25px;
            color: #9ca3af;
            font-size: 12px;
            line-height: 1.6;
            text-align: center;
          ">
            If you did not request this verification,
            please ignore this email.
          </p>

          <hr style="
            margin: 25px 0;
            border: none;
            border-top: 1px solid #e5e7eb;
          " />

          <p style="
            margin: 0;
            color: #166534;
            font-size: 13px;
            font-weight: bold;
            text-align: center;
          ">
            Nishkam Samarpan Foundation
          </p>
        </div>
      </body>
    </html>
  `;

  // 5. Send through Resend.
  const { data, error } = await resend.emails.send({
    from,
    to: [normalizedEmail],
    subject,
    text,
    html,
  });

  if (error) {
    console.error("Resend OTP email delivery error:", {
      name: error.name,
      message: error.message,
    });

    throw new Error(`Resend email failed: ${error.message}`);
  }

  if (!data?.id) {
    throw new Error("Resend did not return an email ID.");
  }

  return {
    id: data.id,
  };
}
