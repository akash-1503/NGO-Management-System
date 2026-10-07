import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { verifyToken } from "@/src/lib/jwt";
import { Role } from "@prisma/client";

export async function GET(req: NextRequest) {
    try {
        // ---------------------------------------------------------
        // 1. Authentication
        // ---------------------------------------------------------

        const token = req.cookies.get("token")?.value;

        if (!token) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Unauthorized",
                },
                { status: 401 }
            );
        }

        const payload = await verifyToken(token);

        if (!payload) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid or expired token",
                },
                { status: 401 }
            );
        }

        // ---------------------------------------------------------
        // 2. Validate current user
        // ---------------------------------------------------------

        const currentUser = await prisma.user.findFirst({
            where: {
                id: payload.id,
                isDeleted: false,
            },
            select: {
                id: true,
                name: true,
                email: true,
                image: true,
                role: true,
                ngoId: true,
                status: true,
            },
        });

        if (!currentUser) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Current user not found",
                },
                { status: 404 }
            );
        }

        if (!currentUser.ngoId) {
            return NextResponse.json(
                {
                    success: false,
                    message: "User is not associated with an NGO",
                },
                { status: 403 }
            );
        }

        // ---------------------------------------------------------
        // 3. Determine who this user can message
        // ---------------------------------------------------------

        let allowedRole: Role;

        if (
            currentUser.role === Role.ADMIN ||
            currentUser.role === Role.SUPER_ADMIN
        ) {
            // Admin → Volunteers
            allowedRole = Role.VOLUNTEER;
        } else if (currentUser.role === Role.VOLUNTEER) {
            // Volunteer → Admin
            allowedRole = Role.ADMIN;
        } else {
            return NextResponse.json(
                {
                    success: false,
                    message: "You are not allowed to use messaging",
                },
                { status: 403 }
            );
        }

        // ---------------------------------------------------------
        // 4. Fetch allowed people from same NGO
        // ---------------------------------------------------------

        const users = await prisma.user.findMany({
            where: {
                ngoId: currentUser.ngoId,
                role: allowedRole,
                isDeleted: false,
                status: "ACTIVE",
                id: {
                    not: currentUser.id,
                },
            },
            select: {
                id: true,
                name: true,
                email: true,
                image: true,
                role: true,
                status: true,
            },
            orderBy: {
                name: "asc",
            },
        });

        // ---------------------------------------------------------
        // 5. Response
        // ---------------------------------------------------------

        return NextResponse.json({
            success: true,
            currentUser: {
                id: currentUser.id,
                name: currentUser.name,
                role: currentUser.role,
            },
            users,
        });
    } catch (error) {
        console.error("GET /api/messaging-users ERROR:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load messaging users",
            },
            { status: 500 }
        );
    }
}