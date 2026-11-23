
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { Role } from "@prisma/client";

// Existing route protection rules
const protectionRules: {
  prefix: string;
  allowedRoles: Role[];
}[] = [
  { prefix: "/superadmin", allowedRoles: [Role.SUPER_ADMIN] },
  { prefix: "/admin", allowedRoles: [Role.ADMIN] },
  { prefix: "/volunteer", allowedRoles: [Role.VOLUNTEER] },
  { prefix: "/user", allowedRoles: [Role.USER] },
  { prefix: "/api/superadmin", allowedRoles: [Role.SUPER_ADMIN] },
  { prefix: "/api/admin", allowedRoles: [Role.ADMIN] },
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Identify protected routes
  const rule = protectionRules.find(
    (r) =>
      pathname === r.prefix ||
      pathname.startsWith(`${r.prefix}/`)
  );

  if (!rule) {
    return NextResponse.next();
  }

  // Read authentication cookie
  const token = request.cookies.get("token")?.value;

  if (!token) {
    return NextResponse.redirect(
      new URL("/login", request.url)
    );
  }

  try {
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const secret = new TextEncoder().encode(jwtSecret);

    // Verify signature, expiry and expected algorithm
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });

    // Validate required JWT claims
    if (
      typeof payload.id !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.role !== "string" ||
      !Object.values(Role).includes(payload.role as Role)
    ) {
      throw new Error("Invalid JWT payload.");
    }

    const userRole = payload.role as Role;

    // Check role permissions
    if (!rule.allowedRoles.includes(userRole)) {
      return NextResponse.redirect(
        new URL("/unauthorized", request.url)
      );
    }

    return NextResponse.next();

  } catch (error) {
    console.error(
      "[PROXY_JWT_ERROR]",
      error instanceof Error ? error.name : "UNKNOWN_ERROR"
    );

    const response = NextResponse.redirect(
      new URL("/login", request.url)
    );

    response.cookies.set("token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return response;
  }
}

// Existing protected route matchers
export const config = {
  matcher: [
    "/superadmin/:path*",
    "/admin/:path*",
    "/volunteer/:path*",
    "/user/:path*",
    "/api/superadmin/:path*",
    "/api/admin/:path*",
  ],
};
