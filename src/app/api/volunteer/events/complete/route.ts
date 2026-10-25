import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "../../../../../lib/jwt";
import { prisma } from "../../../../../lib/prisma";
import { Role } from "@prisma/client";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Missing authentication token.",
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
          message: "Unauthorized: Invalid or expired token.",
        },
        { status: 401 }
      );
    }

    if (
      !payload ||
      !payload.id ||
      !payload.ngoId ||
      !payload.role
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized: Malformed token payload.",
        },
        { status: 401 }
      );
    }

    if (payload.role !== Role.VOLUNTEER) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Volunteer access only.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { eventId } = body;

    if (!eventId) {
      return NextResponse.json(
        {
          success: false,
          message: "Event ID is required.",
        },
        { status: 400 }
      );
    }

    const userWithVolunteer =
      await prisma.user.findUnique({
        where: {
          id: payload.id,
        },
        include: {
          volunteer: true,
        },
      });

    if (
      !userWithVolunteer ||
      userWithVolunteer.isDeleted ||
      userWithVolunteer.ngoId !== payload.ngoId ||
      !userWithVolunteer.volunteer
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Volunteer profile not found or inactive.",
        },
        { status: 404 }
      );
    }

    const volunteerId =
      userWithVolunteer.volunteer.id;


    // 1. Find the event and verify its NGO ownership.
    const event = await prisma.event.findFirst({
      where: {
        id: eventId,
        ngoId: payload.ngoId,
        isDeleted: false,
      },
    });

    if (!event) {
      return NextResponse.json(
        { success: false, message: "Event not found or inactive." },
        { status: 404 }
      );
    }

    // 2. Check direct event assignment.
    const volunteerEvent = await prisma.volunteerEvent.findUnique({
      where: {
        volunteerId_eventId: { volunteerId, eventId },
      },
    });

    // 3. Check assignment to the event's program.
    let hasProgramAssignment = false;

    if (event.programId) {
      const programAssignment =
        await prisma.volunteerProgram.findFirst({
          where: {
            volunteerId,
            programId: event.programId,
            program: {
              ngoId: payload.ngoId,
              isDeleted: false,
            },
          },
        });

      hasProgramAssignment = Boolean(programAssignment);
    }

    // 4. Require at least one valid assignment.
    if (!volunteerEvent && !hasProgramAssignment) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This event is not assigned to you through an event or program.",
        },
        { status: 403 }
      );
    }

    // 5. Avoid completing the same direct assignment twice.
    if (volunteerEvent?.taskCompleted) {
      return NextResponse.json({
        success: true,
        message: "Event task is already completed.",
        data: {
          taskCompleted: true,
          taskCompletedAt: volunteerEvent.taskCompletedAt,
          event,
        },
      });
    }

    // 6. Save completion against the existing assignment,
    // or create a record if authorization came through the program.
    const completedAt = new Date();

    const updatedVolunteerEvent = volunteerEvent
      ? await prisma.volunteerEvent.update({
        where: { id: volunteerEvent.id },
        data: {
          taskCompleted: true,
          taskCompletedAt: completedAt,
        },
      })
      : await prisma.volunteerEvent.create({
        data: {
          volunteerId,
          eventId,
          assignedBy: payload.id,
          taskCompleted: true,
          taskCompletedAt: completedAt,
        },
      });

    // 7. Return the updated completion status.
    return NextResponse.json({
      success: true,
      message: "Event task completed successfully.",
      data: {
        taskCompleted: updatedVolunteerEvent.taskCompleted,
        taskCompletedAt: updatedVolunteerEvent.taskCompletedAt,
        event,
      },
    });
  } catch (error) {
    console.error(
      "[COMPLETE_VOLUNTEER_EVENT_ERROR]",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Internal server error.",
      },
      { status: 500 }
    );
  }
}