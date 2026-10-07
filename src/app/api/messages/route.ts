import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { MessageType, Role } from "@prisma/client";

import { prisma } from "../../../lib/prisma";
import { verifyToken } from "../../../lib/jwt";

/**
 * ============================================================
 * AUTHENTICATION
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
 * VERIFY CONVERSATION ACCESS
 * ============================================================
 */
async function verifyConversationAccess(
  conversationId: string,
  userId: string,
  ngoId: string | null
) {
  if (!ngoId) {
    return null;
  }

  const conversation =
    await prisma.conversation.findFirst({
      where: {
        id: conversationId,

        members: {
          some: {
            userId,
          },
        },

        /**
         * Ensure there is a member from the same NGO.
         */
        AND: {
          members: {
            some: {
              user: {
                ngoId,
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
      },
    });

  return conversation;
}

/**
 * ============================================================
 * GET
 *
 * GET /api/messages?conversationId=xxxx
 *
 * Fetch messages of a conversation.
 * ============================================================
 */
export async function GET(req: NextRequest) {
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

    const conversationId =
      req.nextUrl.searchParams.get("conversationId");

    if (!conversationId) {
      return NextResponse.json(
        {
          success: false,
          message: "conversationId is required",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Verify that current user belongs to this conversation.
     */
    const conversation =
      await verifyConversationAccess(
        conversationId,
        user.id,
        user.ngoId
      );

    if (!conversation) {
      return NextResponse.json(
        {
          success: false,
          message: "Conversation not found or access denied",
        },
        {
          status: 403,
        }
      );
    }

    /**
     * Fetch messages.
     */
    const messages = await prisma.message.findMany({
      where: {
        conversationId,
      },

      orderBy: {
        createdAt: "asc",
      },

      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
            role: true,
          },
        },

        attachments: true,
      },
    });

    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        isGroup: conversation.isGroup,
        groupName: conversation.groupName,
        members: conversation.members,
      },
      messages,
    });
  } catch (error) {
    console.error("GET MESSAGES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch messages",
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
 * POST /api/messages
 *
 * Body:
 * {
 *   "conversationId": "...",
 *   "content": "Hello"
 * }
 *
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

    const user = auth.user;

    const body = await req.json();

    const conversationId =
      body?.conversationId;

    const content =
      typeof body?.content === "string"
        ? body.content.trim()
        : "";

    const type =
      body?.type || "TEXT";

    if (!conversationId) {
      return NextResponse.json(
        {
          success: false,
          message: "conversationId is required",
        },
        {
          status: 400,
        }
      );
    }

    if (!content && type === "TEXT") {
      return NextResponse.json(
        {
          success: false,
          message: "Message content cannot be empty",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Validate MessageType.
     */
    if (!Object.values(MessageType).includes(type)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid message type",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Verify conversation membership.
     */
    const conversation =
      await verifyConversationAccess(
        conversationId,
        user.id,
        user.ngoId
      );

    if (!conversation) {
      return NextResponse.json(
        {
          success: false,
          message: "Conversation not found or access denied",
        },
        {
          status: 403,
        }
      );
    }

    /**
     * Check that the conversation is between
     * permitted roles.
     */
    const hasAdmin = conversation.members.some(
      (member) =>
        member.user.role === Role.ADMIN ||
        member.user.role === Role.SUPER_ADMIN
    );

    const hasVolunteer = conversation.members.some(
      (member) =>
        member.user.role === Role.VOLUNTEER
    );

    if (!hasAdmin || !hasVolunteer) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid messaging participants",
        },
        {
          status: 403,
        }
      );
    }

    /**
     * ========================================================
     * CREATE MESSAGE
     *
     * IMPORTANT:
     * senderId comes from authenticated user,
     * NOT from the request body.
     * ========================================================
     */
    const message =
      await prisma.$transaction(async (tx) => {
        const newMessage =
          await tx.message.create({
            data: {
              conversationId,

              senderId: user.id,

              type,

              content: content || null,

              isRead: false,
            },

            include: {
              sender: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  image: true,
                  role: true,
                },
              },

              attachments: true,
            },
          });

        /**
         * Update conversation timestamp so that
         * latest conversations appear first.
         */
        await tx.conversation.update({
          where: {
            id: conversationId,
          },

          data: {
            updatedAt: new Date(),
          },
        });

        return newMessage;
      });

    return NextResponse.json(
      {
        success: true,
        message,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("CREATE MESSAGE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to send message",
      },
      {
        status: 500,
      }
    );
  }
}

/**
 * ============================================================
 * PATCH
 *
 * Mark messages as read.
 *
 * PATCH /api/messages
 *
 * Body:
 * {
 *   "conversationId": "..."
 * }
 *
 * ============================================================
 */
export async function PATCH(req: NextRequest) {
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

    const body = await req.json();

    const conversationId =
      body?.conversationId;

    if (!conversationId) {
      return NextResponse.json(
        {
          success: false,
          message: "conversationId is required",
        },
        {
          status: 400,
        }
      );
    }

    /**
     * Verify membership.
     */
    const conversation =
      await verifyConversationAccess(
        conversationId,
        user.id,
        user.ngoId
      );

    if (!conversation) {
      return NextResponse.json(
        {
          success: false,
          message: "Conversation not found or access denied",
        },
        {
          status: 403,
        }
      );
    }

    /**
     * Mark messages sent by OTHER users as read.
     */
    const result =
      await prisma.message.updateMany({
        where: {
          conversationId,

          senderId: {
            not: user.id,
          },

          isRead: false,
        },

        data: {
          isRead: true,
        },
      });

    return NextResponse.json({
      success: true,

      message: "Messages marked as read",

      updatedCount: result.count,
    });
  } catch (error) {
    console.error("MARK MESSAGES READ ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to mark messages as read",
      },
      {
        status: 500,
      }
    );
  }
}