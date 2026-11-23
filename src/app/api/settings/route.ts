import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Role, UserStatus } from "@prisma/client";

import { prisma } from "../../../lib/prisma";
import { verifyToken } from "../../../lib/jwt";

/**
 * Authenticate the current user and make sure
 * Settings are available only to USER and VOLUNTEER.
 */
async function getAuthenticatedUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;

  if (!token) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Unauthorized.",
        },
        { status: 401 }
      ),
    };
  }

 let payload;

try {
  payload = verifyToken(token);
} catch {
  return {
    error: NextResponse.json(
      {
        success: false,
        message: "Invalid or expired session.",
      },
      { status: 401 }
    ),
  };
}

  if (!payload) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Invalid or expired session.",
        },
        { status: 401 }
      ),
    };
  }

  if (!payload.id || !payload.role) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Invalid authentication payload.",
        },
        { status: 401 }
      ),
    };
  }

  if (
    payload.role !== Role.USER &&
    payload.role !== Role.VOLUNTEER
  ) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "Settings are not available for this role.",
        },
        { status: 403 }
      ),
    };
  }

  const user = await prisma.user.findFirst({
 where: {
  id: payload.id,
  isDeleted: false,
  status: UserStatus.ACTIVE,
  role: {
    in: [Role.USER, Role.VOLUNTEER],
  },
},
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      ngoId: true,

      ngo: {
        select: {
          name: true,
        },
      },
    },
  });

  if (!user) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: "User account not found.",
        },
        { status: 404 }
      ),
    };
  }

  return {
    user,
  };
}

/**
 * GET /api/settings
 *
 * Returns account information and
 * user-specific Settings.
 */
export async function GET() {
  try {
    const auth = await getAuthenticatedUser();

    if (auth.error) {
      return auth.error;
    }

    const user = auth.user;

    const settings = await prisma.userSettings.upsert({
      where: {
        userId: user.id,
      },

      create: {
        userId: user.id,
        theme: "light",
        language: "en",
      },

      update: {},
    });

    return NextResponse.json({
      success: true,

      data: {
        account: {
          email: user.email,
          role: user.role,
          ngoName: user.ngo?.name ?? null,
          status: user.status,
        },

        appearance: {
          theme: settings.theme,
        },

        language: {
          language: settings.language,
        },

        security: {
          twoFactorEnabled: false,
          sessionStatus: "ACTIVE",
        },

        payments: {
          donationsUrl: "/donations",
        },

        contact: {
          supportEmail: "support@ngo.org",
        },
      },
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Internal server error.",
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/settings
 *
 * Updates only:
 * - theme
 * - language
 */
export async function PATCH(request: Request) {
  try {
    const auth = await getAuthenticatedUser();

    if (auth.error) {
      return auth.error;
    }

    const user = auth.user;

    let body: unknown;

    try {
      body = await request.json();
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
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Request body must be a JSON object.",
        },
        { status: 400 }
      );
    }

    const { theme, language } = body as {
      theme?: unknown;
      language?: unknown;
    };

    if (theme === undefined && language === undefined) {
      return NextResponse.json(
        {
          success: false,
          message: "No settings were provided for update.",
        },
        { status: 400 }
      );
    }

    const allowedThemes = [
      "light",
      "dark",
      "system",
    ];

    if (
      theme !== undefined &&
      (
        typeof theme !== "string" ||
        !allowedThemes.includes(theme)
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid theme. Allowed values are light, dark, or system.",
        },
        { status: 400 }
      );
    }

    const allowedLanguages = [
      "en",
      "hi",
      "mr",
    ];

    if (
      language !== undefined &&
      (
        typeof language !== "string" ||
        !allowedLanguages.includes(language)
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid language. Allowed values are en, hi, or mr.",
        },
        { status: 400 }
      );
    }

    const updatedSettings =
      await prisma.userSettings.upsert({
        where: {
          userId: user.id,
        },

        create: {
          userId: user.id,
          theme:
            typeof theme === "string"
              ? theme
              : "light",
          language:
            typeof language === "string"
              ? language
              : "en",
        },

        update: {
          ...(theme !== undefined && {
            theme: theme as string,
          }),

          ...(language !== undefined && {
            language: language as string,
          }),
        },
      });

    return NextResponse.json({
      success: true,
      message: "Settings updated successfully.",

      data: {
        theme: updatedSettings.theme,
        language: updatedSettings.language,
      },
    });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Internal server error.",
      },
      { status: 500 }
    );
  }
}