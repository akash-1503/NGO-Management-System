import "dotenv/config";

import http from "http";
import jwt from "jsonwebtoken";
import { parse } from "cookie";
import { PrismaClient, Role, MessageType } from "../node_modules/@prisma/client";
import { Server, Socket } from "socket.io";

/* =========================================================
   CONFIGURATION
========================================================= */

const PORT = Number(process.env.SOCKET_PORT || 3001);

const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:3000";

const JWT_SECRET: string = process.env.JWT_SECRET ?? "";

if (!JWT_SECRET) {
  throw new Error(
    "JWT_SECRET is not defined in socket-server environment variables."
  );
}

/* =========================================================
   PRISMA
========================================================= */

const prisma = new PrismaClient();

/* =========================================================
   TYPES
========================================================= */

interface JwtPayload {
  id: string;
  email: string;
  role: Role;
  ngoId: string | null;
}

interface SocketUser {
  id: string;
  email: string;
  role: Role;
  ngoId: string | null;
}

/* =========================================================
   SOCKET DATA
========================================================= */

interface SocketData {
  user: SocketUser;
}

/* =========================================================
   SOCKET SERVER
========================================================= */

const httpServer = http.createServer();

const io = new Server<
  any,
  any,
  any,
  SocketData
>(httpServer, {
  cors: {
    origin: FRONTEND_URL,
    credentials: true,
  },
});

/* =========================================================
   JWT VERIFICATION
========================================================= */

function verifyToken(token: string): JwtPayload {
  const decoded = jwt.verify(
    token,
    JWT_SECRET
  );

  if (
    typeof decoded !== "object" ||
    decoded === null
  ) {
    throw new Error("Invalid JWT payload.");
  }

  const payload =
    decoded as jwt.JwtPayload &
      Partial<JwtPayload>;

  if (
    typeof payload.id !== "string" ||
    typeof payload.email !== "string" ||
    typeof payload.role !== "string"
  ) {
    throw new Error(
      "Invalid JWT payload structure."
    );
  }

  const validRoles = Object.values(Role);

  if (
    !validRoles.includes(
      payload.role as Role
    )
  ) {
    throw new Error(
      "Invalid role in JWT payload."
    );
  }

  if (
    payload.ngoId !== undefined &&
    payload.ngoId !== null &&
    typeof payload.ngoId !== "string"
  ) {
    throw new Error(
      "Invalid ngoId in JWT payload."
    );
  }

  return {
    id: payload.id,
    email: payload.email,
    role: payload.role as Role,
    ngoId: payload.ngoId ?? null,
  };
}

/* =========================================================
   SOCKET AUTHENTICATION
========================================================= */

io.use(async (socket, next) => {
  try {
    const rawCookie =
      socket.handshake.headers.cookie;

    if (!rawCookie) {
      return next(
        new Error(
          "Authentication cookie missing."
        )
      );
    }

    const cookies = parse(rawCookie);

    const token = cookies.token;

    if (!token) {
      return next(
        new Error(
          "Authentication token missing."
        )
      );
    }

    const payload = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: {
        id: payload.id,
      },
      select: {
        id: true,
        email: true,
        role: true,
        ngoId: true,
        status: true,
      },
    });

    if (!user) {
      return next(
        new Error("User not found.")
      );
    }

    if (user.status !== "ACTIVE") {
      return next(
        new Error("User account is not active.")
      );
    }

    if (
      user.role !== Role.ADMIN &&
      user.role !== Role.SUPER_ADMIN &&
      user.role !== Role.VOLUNTEER
    ) {
      return next(
        new Error(
          "You are not allowed to use messaging."
        )
      );
    }

    socket.data.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      ngoId: user.ngoId,
    };

    next();
  } catch (error) {
    console.error(
      "SOCKET AUTH ERROR:",
      error
    );

    next(
      new Error(
        "Socket authentication failed."
      )
    );
  }
});

/* =========================================================
   CONNECTION
========================================================= */

io.on(
  "connection",
  (socket: Socket<any, any, any, SocketData>) => {
    const user = socket.data.user;

    console.log(
      `Socket connected: ${user.email} (${socket.id})`
    );

    /* -------------------------------------------------------
       PERSONAL ROOM
    ------------------------------------------------------- */

    socket.join(`user:${user.id}`);

    /* =======================================================
       JOIN CONVERSATION
    ======================================================= */

    socket.on(
      "conversation:join",
      async (
        conversationId: string,
        callback?: (response: {
          success: boolean;
          message?: string;
        }) => void
      ) => {
        try {
          if (
            typeof conversationId !== "string" ||
            !conversationId.trim()
          ) {
            return callback?.({
              success: false,
              message:
                "Conversation ID is required.",
            });
          }

          const conversation =
            await prisma.conversation.findFirst({
              where: {
                id: conversationId,

                members: {
                  some: {
                    userId: user.id,
                  },
                },

                OR: [
                  {
                    members: {
                      some: {
                        user: {
                          ngoId: user.ngoId,
                        },
                      },
                    },
                  },
                ],
              },

              select: {
                id: true,
              },
            });

          if (!conversation) {
            return callback?.({
              success: false,
              message:
                "Conversation not found or access denied.",
            });
          }

          socket.join(
            `conversation:${conversationId}`
          );

          console.log(
            `${user.email} joined conversation ${conversationId}`
          );

          callback?.({
            success: true,
          });
        } catch (error) {
          console.error(
            "CONVERSATION JOIN ERROR:",
            error
          );

          callback?.({
            success: false,
            message:
              "Failed to join conversation.",
          });
        }
      }
    );

    /* =======================================================
       LEAVE CONVERSATION
    ======================================================= */

    socket.on(
      "conversation:leave",
      (conversationId: string) => {
        if (
          typeof conversationId !== "string"
        ) {
          return;
        }

        socket.leave(
          `conversation:${conversationId}`
        );

        console.log(
          `${user.email} left conversation ${conversationId}`
        );
      }
    );

    /* =======================================================
       SEND MESSAGE
    ======================================================= */

    socket.on(
      "message:send",
      async (
        data: {
          conversationId?: string;
          content?: string;
          type?: MessageType;
        },
        callback?: (response: {
          success: boolean;
          message?: unknown;
          error?: string;
        }) => void
      ) => {
        try {
          const conversationId =
            data?.conversationId;

          const content =
            data?.content?.trim();

          const type =
            data?.type || MessageType.TEXT;

          if (
            !conversationId ||
            typeof conversationId !==
              "string"
          ) {
            return callback?.({
              success: false,
              error:
                "Conversation ID is required.",
            });
          }

          if (
            !content &&
            type === MessageType.TEXT
          ) {
            return callback?.({
              success: false,
              error:
                "Message content is required.",
            });
          }

          /* -------------------------------------------------
             VERIFY CONVERSATION
          ------------------------------------------------- */

          const conversation =
            await prisma.conversation.findFirst({
              where: {
                id: conversationId,

                members: {
                  some: {
                    userId: user.id,
                  },
                },
              },

              include: {
                members: {
                  include: {
                    user: {
                      select: {
                        id: true,
                        role: true,
                        ngoId: true,
                      },
                    },
                  },
                },
              },
            });

          if (!conversation) {
            return callback?.({
              success: false,
              error:
                "Conversation not found or access denied.",
            });
          }

          /* -------------------------------------------------
             NGO SECURITY
          ------------------------------------------------- */

          const hasDifferentNgo =
            conversation.members.some(
              (member: { user: { ngoId: string | null } }) =>
                member.user.ngoId !==
                user.ngoId
            );

          if (hasDifferentNgo) {
            return callback?.({
              success: false,
              error:
                "Invalid conversation members.",
            });
          }

          /* -------------------------------------------------
             ROLE SECURITY
          ------------------------------------------------- */

          const allowedRoles: Role[] = [
            Role.ADMIN,
            Role.SUPER_ADMIN,
            Role.VOLUNTEER,
          ];

          const invalidRole =
            conversation.members.some(
              (member: { user: { role: Role } }) =>
                !allowedRoles.includes(
                  member.user.role
                )
            );

          if (invalidRole) {
            return callback?.({
              success: false,
              error:
                "Invalid conversation participants.",
            });
          }

          /* -------------------------------------------------
             CREATE MESSAGE
          ------------------------------------------------- */

          const message =
            await prisma.message.create({
              data: {
                conversationId,
                senderId: user.id,
                type,
                content: content || null,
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

          /* -------------------------------------------------
             UPDATE CONVERSATION
          ------------------------------------------------- */

          await prisma.conversation.update({
            where: {
              id: conversationId,
            },

            data: {
              updatedAt: new Date(),
            },
          });

          /* -------------------------------------------------
             REAL-TIME MESSAGE
          ------------------------------------------------- */

          io.to(
            `conversation:${conversationId}`
          ).emit(
            "message:new",
            message
          );

          /* -------------------------------------------------
             UPDATE CONVERSATION LIST
          ------------------------------------------------- */

          for (
            const member of conversation.members
          ) {
            if (
              member.userId === user.id
            ) {
              continue;
            }

            io.to(
              `user:${member.userId}`
            ).emit(
              "conversation:updated",
              {
                conversationId,
                message,
              }
            );
          }

          /* -------------------------------------------------
             RESPONSE TO SENDER
          ------------------------------------------------- */

          callback?.({
            success: true,
            message,
          });
        } catch (error) {
          console.error(
            "MESSAGE SEND ERROR:",
            error
          );

          callback?.({
            success: false,
            error:
              "Failed to send message.",
          });
        }
      }
    );

    /* =======================================================
       TYPING START
    ======================================================= */

    socket.on(
      "typing:start",
      async (
        conversationId: string
      ) => {
        try {
          if (
            typeof conversationId !==
            "string"
          ) {
            return;
          }

          const member =
            await prisma.conversationMember.findFirst(
              {
                where: {
                  conversationId,
                  userId: user.id,
                },
              }
            );

          if (!member) {
            return;
          }

          socket
            .to(
              `conversation:${conversationId}`
            )
            .emit(
              "typing:start",
              {
                conversationId,
                userId: user.id,
                userName: user.email,
              }
            );
        } catch (error) {
          console.error(
            "TYPING START ERROR:",
            error
          );
        }
      }
    );

    /* =======================================================
       TYPING STOP
    ======================================================= */

    socket.on(
      "typing:stop",
      async (
        conversationId: string
      ) => {
        try {
          if (
            typeof conversationId !==
            "string"
          ) {
            return;
          }

          const member =
            await prisma.conversationMember.findFirst(
              {
                where: {
                  conversationId,
                  userId: user.id,
                },
              }
            );

          if (!member) {
            return;
          }

          socket
            .to(
              `conversation:${conversationId}`
            )
            .emit(
              "typing:stop",
              {
                conversationId,
                userId: user.id,
              }
            );
        } catch (error) {
          console.error(
            "TYPING STOP ERROR:",
            error
          );
        }
      }
    );

    /* =======================================================
       DISCONNECT
    ======================================================= */

    socket.on(
      "disconnect",
      (reason) => {
        console.log(
          `Socket disconnected: ${user.email} - ${reason}`
        );
      }
    );
  }
);

/* =========================================================
   START SERVER
========================================================= */

httpServer.listen(
  PORT,
  () => {
    console.log(
      `Socket.IO server running on http://localhost:${PORT}`
    );

    console.log(
      `Allowed frontend origin: ${FRONTEND_URL}`
    );
  }
);

/* =========================================================
   GRACEFUL SHUTDOWN
========================================================= */

async function shutdown() {
  console.log(
    "Shutting down Socket.IO server..."
  );

  await prisma.$disconnect();

  httpServer.close(() => {
    process.exit(0);
  });
}

process.on(
  "SIGINT",
  shutdown
);

process.on(
  "SIGTERM",
  shutdown
);