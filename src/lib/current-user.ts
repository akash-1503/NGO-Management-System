import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { verifyToken } from "./jwt";

export async function getCurrentUser() {
  try {
    const cookieStore = await cookies();

    const token = cookieStore.get("token")?.value;

    if (!token) {
      return null;
    }

    const payload = verifyToken(token);

    if (!payload?.id) {
      return null;
    }

    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,

        // VERY IMPORTANT
        image: true,
        imagePublicId: true,

        role: true,
        status: true,
        ngoId: true,
      },
    });

    return user;
  } catch (error) {
    console.error("GET CURRENT USER ERROR:", error);
    return null;
  }
}