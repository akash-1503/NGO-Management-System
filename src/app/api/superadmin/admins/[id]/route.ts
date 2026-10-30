
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { Role, ErrorSeverity } from "@prisma/client";

import { prisma } from "../../../../../lib/prisma";
import { verifyToken } from "../../../../../lib/jwt";
import { logSystemError } from "../../../../../lib/system-error";

export async function DELETE(
    req: NextRequest,
    context: {
        params: Promise<{ id: string }>;
    }
) {
    const requestId = randomUUID();
    const endpoint = new URL(req.url).pathname;

    let logUserId: string | null = null;
    let logNgoId: string | null = null;

    try {
        // 1. Authenticate Super Admin.
        const token = req.cookies.get("token")?.value;

        if (!token) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Unauthorized.",
                },
                { status: 401 }
            );
        }

        let payload;

        try {
            payload = verifyToken(token);
        } catch {
            return NextResponse.json(
                {
                    success: false,
                    message: "Invalid or expired token.",
                },
                { status: 401 }
            );
        }

        if (!payload || payload.role !== Role.SUPER_ADMIN) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Access denied. Super Admin only.",
                },
                { status: 403 }
            );
        }

        // 2. Verify Super Admin account in database.
        const superAdmin = await prisma.user.findFirst({
            where: {
                id: payload.id,
                role: Role.SUPER_ADMIN,
                isDeleted: false,
            },
            select: {
                id: true,
            },
        });

        if (!superAdmin) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Super Admin account not found.",
                },
                { status: 403 }
            );
        }

        logUserId = superAdmin.id;

        // 3. Get target admin ID.
        const { id } = await context.params;

        if (!id?.trim()) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Administrator ID is required.",
                },
                { status: 400 }
            );
        }

        // 4. Find existing active ADMIN.
        const admin = await prisma.user.findFirst({
            where: {
                id,
                role: Role.ADMIN,
                isDeleted: false,
            },
            select: {
                id: true,
                ngoId: true,
                role: true,
            },
        });

        if (!admin) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Administrator not found or already deactivated.",
                },
                { status: 404 }
            );
        }

        logNgoId = admin.ngoId;

        // 5. Soft-delete administrator.
        // This matches the existing frontend's active status:
        // active = !admin.isDeleted
        const updatedAdmin = await prisma.user.update({
            where: {
                id: admin.id,
            },
            data: {
                isDeleted: true,
            },
            select: {
                id: true,
                isDeleted: true,
            },
        });

        // 6. Return success.
        return NextResponse.json(
            {
                success: true,
                message: "Administrator deactivated successfully.",
                data: {
                    id: updatedAdmin.id,
                    isDeleted: updatedAdmin.isDeleted,
                },
            },
            { status: 200 }
        );
    } catch (error) {
        const errorType =
            error instanceof Error ? error.name : "UNKNOWN_ERROR";

        await logSystemError({
            error,
            message:
                "Unexpected server failure while deactivating an administrator.",
            errorType,
            endpoint,
            method: "DELETE",
            statusCode: 500,
            ngoId: logNgoId,
            userId: logUserId,
            severity: ErrorSeverity.ERROR,
            requestId,
            metadata: {
                source: "api",
                operation: "deactivate_admin",
            },
        });

        console.error("DEACTIVATE ADMIN API FAILED:", {
            requestId,
            errorType,
        });

        return NextResponse.json(
            {
                success: false,
                message: "Unable to deactivate administrator.",
            },
            { status: 500 }
        );
    }
}
