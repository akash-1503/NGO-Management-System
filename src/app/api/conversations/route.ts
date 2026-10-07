import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";

import { prisma } from "../../../lib/prisma";
import { verifyToken } from "../../../lib/jwt";

/**
 * ============================================================
 * AUTHENTICATE CURRENT USER
 * ============================================================
 */
async function authenticateUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    return {
      error: "Unauthorized",
      status: 401,
    };
  }

  try {
    const payload = verifyToken(token);

    if (!payload?.id) {
      return {
        error: "Invalid token",
        status: 401,
      };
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
        image: true,
        role: true,
        ngoId: true,
        status: true,
      },
    });

    if (!user) {
      return {
        error: "User not found",
        status: 401,
      };
    }

    return {
      user,
    };
  } catch (error) {
    console.error("AUTH ERROR:", error);

    return {
      error: "Invalid or expired token",
      status: 401,
    };
  }
}

/**
 * ============================================================
 * GET
 *
 * Get all conversations of the logged-in user
 * ============================================================
 */
export async function GET() {
  try {
    const auth = await authenticateUser();

    if (auth.error || !auth.user) {
      return NextResponse.json(
        {
          success: false,
          message: auth.error || "Unauthorized",
        },
        {
          status: auth.status || 401,
        }
      );
    }

    const user = auth.user;

    /**
     * Only users with an NGO can use the messaging system.
     */
    if (!user.ngoId) {
      return NextResponse.json(
        {
          success: false,
          message: "User is not associated with an NGO",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Find conversations where current user is a member.
     */
    const conversations = await prisma.conversation.findMany({
      where: {
        members: {
          some: {
            userId: user.id,
          },
        },

        /**
         * Make sure the conversation contains users
         * from the same NGO.
         */
        AND: {
          members: {
            some: {
              user: {
                ngoId: user.ngoId,
                isDeleted: false,
              },
            },
          },
        },
      },

      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
                role: true,
                ngoId: true,
                status: true,
              },
            },
          },
        },

        messages: {
          orderBy: {
            createdAt: "desc",
          },
          take: 1,

          include: {
            sender: {
              select: {
                id: true,
                name: true,
                image: true,
              },
            },

            attachments: true,
          },
        },
      },

      orderBy: {
        updatedAt: "desc",
      },
    });

    /**
     * Convert Prisma data into a frontend-friendly format.
     */
    const formattedConversations = conversations.map((conversation) => {
      const otherMembers = conversation.members
        .filter((member) => member.userId !== user.id)
        .map((member) => member.user);

      const lastMessage = conversation.messages[0] ?? null;

      return {
        id: conversation.id,

        isGroup: conversation.isGroup,

        groupName: conversation.groupName,

        createdAt: conversation.createdAt,

        updatedAt: conversation.updatedAt,

        members: conversation.members.map((member) => ({
          id: member.user.id,
          name: member.user.name,
          email: member.user.email,
          image: member.user.image,
          role: member.user.role,
          status: member.user.status,
        })),

        /**
         * Useful for 1-to-1 chat UI.
         */
        otherUser: otherMembers.length === 1
          ? otherMembers[0]
          : null,

        lastMessage: lastMessage
          ? {
            id: lastMessage.id,
            content: lastMessage.content,
            type: lastMessage.type,
            isRead: lastMessage.isRead,
            createdAt: lastMessage.createdAt,

            sender: lastMessage.sender,

            attachments: lastMessage.attachments,
          }
          : null,
      };
    });

    return NextResponse.json({
      success: true,
      conversations: formattedConversations,
    });
  } catch (error) {
    console.error("GET CONVERSATIONS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch conversations",
      },
      {
        status: 500,
      }
    );
  }
}

/**
 * ============================================================
 * POST
 *
 * Create or return an existing conversation
 *
 * Body:
 * {
 *   "userId": "volunteer-user-id"
 * }
 * ============================================================
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateUser();

    if (auth.error || !auth.user) {
      return NextResponse.json(
        {
          success: false,
          message: auth.error || "Unauthorized",
        },
        {
          status: auth.status || 401,
        }
      );
    }

    const currentUser = auth.user;

    if (!currentUser.ngoId) {
      return NextResponse.json(
        {
          success: false,
          message: "User is not associated with an NGO",
        },
        {
          status: 400,
        }
      );
    }

    const body = await req.json();

    const targetUserId = body?.userId;

    if (!targetUserId) {
      return NextResponse.json(
        {
          success: false,
          message: "userId is required",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Don't allow a user to create a conversation with themselves.
     */
    if (targetUserId === currentUser.id) {
      return NextResponse.json(
        {
          success: false,
          message: "You cannot create a conversation with yourself",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Find target user.
     */
    const targetUser = await prisma.user.findFirst({
      where: {
        id: targetUserId,
        ngoId: currentUser.ngoId,
        isDeleted: false,
        status: "ACTIVE",
      },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        ngoId: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        {
          success: false,
          message: "Target user not found",
        },
        {
          status: 404,
        }
      );
    }

    /**
     * ========================================================
     * ROLE PERMISSION
     *
     * ADMIN/SUPER_ADMIN → can message VOLUNTEER
     *
     * VOLUNTEER → can message ADMIN/SUPER_ADMIN
     *
     * We don't allow arbitrary USER ↔ VOLUNTEER conversations.
     * ========================================================
     */

    const currentIsAdmin =
      currentUser.role === Role.ADMIN ||
      currentUser.role === Role.SUPER_ADMIN;

    const targetIsAdmin =
      targetUser.role === Role.ADMIN ||
      targetUser.role === Role.SUPER_ADMIN;

    const currentIsVolunteer =
      currentUser.role === Role.VOLUNTEER;

    const targetIsVolunteer =
      targetUser.role === Role.VOLUNTEER;

    const validConversation =
      (currentIsAdmin && targetIsVolunteer) ||
      (currentIsVolunteer && targetIsAdmin);

    if (!validConversation) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Messaging is currently allowed only between Admin and Volunteer",
        },
        {
          status: 403,
        }
      );
    }

    /**
     * ========================================================
     * CHECK EXISTING 1-TO-1 CONVERSATION
     * ========================================================
     */

    const existingConversations =
      await prisma.conversation.findMany({
        where: {
          isGroup: false,

          members: {
            every: {
              userId: {
                in: [currentUser.id, targetUser.id],
              },
            },
          },
        },

        include: {
          members: true,
        },
      });

    const existingConversation =
      existingConversations.find(
        (conversation) =>
          conversation.members.length === 2 &&
          conversation.members.some(
            (member) => member.userId === currentUser.id
          ) &&
          conversation.members.some(
            (member) => member.userId === targetUser.id
          )
      );

    if (existingConversation) {
      return NextResponse.json({
        success: true,
        existing: true,
        conversation: existingConversation,
      });
    }

    /**
     * ========================================================
     * CREATE NEW CONVERSATION
     * ========================================================
     */

    const conversation = await prisma.conversation.create({
      data: {
        isGroup: false,

        members: {
          create: [
            {
              userId: currentUser.id,
            },
            {
              userId: targetUser.id,
            },
          ],
        },
      },

      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
                role: true,
                status: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        existing: false,
        conversation,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("CREATE CONVERSATION ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create conversation",
      },
      {
        status: 500,
      }
    );
  }
}