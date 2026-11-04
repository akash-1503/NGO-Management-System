
import { NextResponse } from "next/server";
import { ProgramStatus } from "@prisma/client";
import { prisma } from "../../../../lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Automatically find active NGOs.
    const ngos = await prisma.nGO.findMany({
      where: {
        isDeleted: false,
      },
      select: {
        id: true,
      },
      take: 2,
    });

    // No active NGO: return an empty list.
    if (ngos.length === 0) {
      return NextResponse.json({
        success: true,
        count: 0,
        data: [],
      });
    }

    // Multiple active NGOs: avoid displaying the wrong NGO's programs.
    if (ngos.length > 1) {
      console.error(
        "Multiple active NGOs found. Homepage NGO selection is ambiguous."
      );

      return NextResponse.json(
        {
          success: false,
          message:
            "Multiple active NGOs found. A homepage NGO selection is required.",
        },
        { status: 409 }
      );
    }

    const ngoId = ngos[0].id;

    // Fetch programs belonging to the automatically detected NGO.
    const programs = await prisma.program.findMany({
      where: {
        ngoId,
        isDeleted: false,

        status: {
          in: [
            ProgramStatus.UPCOMING,
            ProgramStatus.ACTIVE,
          ],
        },

        creator: {
          is: {
            role: "ADMIN",
            isDeleted: false,
          },
        },
      },

      select: {
        id: true,
        name: true,
        coverImage: true,
        createdAt: true,
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        success: true,
        count: programs.length,
        data: programs,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("PUBLIC PROGRAMS API ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch public programs.",
      },
      { status: 500 }
    );
  }
}
