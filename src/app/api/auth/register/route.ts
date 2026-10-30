
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import {
  Role,
  UserStatus,
  ErrorSeverity,
} from "@prisma/client";

import { prisma } from "../../../../lib/prisma";
import { hashPassword } from "../../../../lib/auth";
import { logSystemError } from "../../../../lib/system-error";

export async function POST(req: Request) {
  const requestId = randomUUID();

  let logNgoId: string | null = null;

  try {
    // 1. Read and validate JSON body.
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
          message: "Invalid registration request.",
        },
        { status: 400 }
      );
    }

    const {
      name,
      email,
      password,
      phone,
    } = body as Record<string, unknown>;

    // 2. Normalize input.
    const cleanName =
      typeof name === "string" ? name.trim() : "";

    const cleanEmail =
      typeof email === "string"
        ? email.trim().toLowerCase()
        : "";

    const cleanPhone =
      typeof phone === "string"
        ? phone.trim()
        : "";

    // 3. Validate input.
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\d{10}$/;

    if (!cleanName) {
      return NextResponse.json(
        {
          success: false,
          message: "Name is required",
        },
        { status: 400 }
      );
    }

    if (cleanName.length < 3) {
      return NextResponse.json(
        {
          success: false,
          message: "Name must be at least 3 characters",
        },
        { status: 400 }
      );
    }

    if (!cleanEmail) {
      return NextResponse.json(
        {
          success: false,
          message: "Email is required",
        },
        { status: 400 }
      );
    }

    if (!emailRegex.test(cleanEmail)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid email",
        },
        { status: 400 }
      );
    }

    if (
      typeof password !== "string" ||
      !password
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Password is required",
        },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must be at least 8 characters",
        },
        { status: 400 }
      );
    }

    if (
      phone !== undefined &&
      phone !== null &&
      typeof phone !== "string"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid phone number",
        },
        { status: 400 }
      );
    }

    if (cleanPhone && !phoneRegex.test(cleanPhone)) {
      return NextResponse.json(
        {
          success: false,
          message: "Phone number must contain exactly 10 digits",
        },
        { status: 400 }
      );
    }

    // 4. Check whether email already exists.
    const existingUser = await prisma.user.findFirst({
      where: {
        email: cleanEmail,
        isDeleted: false,
      },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Email already registered",
        },
        { status: 409 }
      );
    }

    // 5. Find NGO.
    const ngo = await prisma.nGO.findFirst({
      where: {
        isDeleted: false,
      },
    });

    if (!ngo) {
      return NextResponse.json(
        {
          success: false,
          message: "NGO not found",
        },
        { status: 404 }
      );
    }

    logNgoId = ngo.id;

    // 6. Hash password.
    const hashedPassword = await hashPassword(password);

    // 7. Create user.
    await prisma.user.create({
      data: {
        ngoId: ngo.id,
        name: cleanName,
        email: cleanEmail,
        password: hashedPassword,
        phone: cleanPhone || null,
        role: Role.USER,
        status: UserStatus.ACTIVE,
        image: null,
        emailVerified: null,
        isDeleted: false,
      },
    });

    // 8. Return success.
    return NextResponse.json(
      {
        success: true,
        message: "Registration Successful",
      },
      { status: 201 }
    );

  } catch (error) {
    const errorType =
      error instanceof Error
        ? error.name
        : "UNKNOWN_ERROR";

    // Log unexpected registration failures.
    await logSystemError({
      error,
      message: "Unexpected server error during user registration.",
      errorType,
      endpoint: "/api/auth/register",
      method: "POST",
      statusCode: 500,
      ngoId: logNgoId,
      userId: null,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
        operation: "user_registration",
      },
    });

    console.error("REGISTRATION API FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Registration Failed",
      },
      { status: 500 }
    );
  }
}
