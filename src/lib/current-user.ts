
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { verifyToken } from "./jwt";
import { UserStatus } from "@prisma/client";

export async function getCurrentUser() {
  try {
    // 1. Read authentication cookie.
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return null;
    }

    // 2. Verify JWT signature, algorithm and expiration.
    const payload = verifyToken(token);

    if (!payload?.id) {
      return null;
    }

    // 3. Fetch only an active, non-deleted account.
    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        isDeleted: false,
        status: UserStatus.ACTIVE,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        image: true,
        imagePublicId: true,
        role: true,
        status: true,
        ngoId: true,
      },
    });

    // 4. Reject deleted, inactive or suspended accounts.
    if (!user) {
      return null;
    }

    // 5. Return the existing user data structure.
    return user;

  } catch (error) {
    // Avoid logging token contents or sensitive error details.
    console.error(
      "GET CURRENT USER FAILED:",
      error instanceof Error ? error.name : "UNKNOWN_ERROR"
    );

    return null;
  }
}
