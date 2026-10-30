
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DonationStatus, Role } from "@prisma/client";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { prisma } from "../../../../../lib/prisma";
import { verifyToken } from "../../../../../lib/jwt";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { id: donationId } = await params;

    if (!donationId) {
      return NextResponse.json(
        { success: false, message: "Donation ID is required." },
        { status: 400 }
      );
    }

    // Authenticate the requester.
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Please log in to download this receipt." },
        { status: 401 }
      );
    }

    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return NextResponse.json(
        { success: false, message: "Your session is invalid or expired." },
        { status: 401 }
      );
    }

    if (!payload?.id) {
      return NextResponse.json(
        { success: false, message: "Invalid session." },
        { status: 401 }
      );
    }

    const requester = await prisma.user.findFirst({
      where: {
        id: payload.id,
        isDeleted: false,
        status: "ACTIVE",
      },
      select: {
        id: true,
        role: true,
        ngoId: true,
      },
    });

    if (!requester) {
      return NextResponse.json(
        { success: false, message: "Active account not found." },
        { status: 403 }
      );
    }

    const isAdmin =
      requester.role === Role.ADMIN ||
      requester.role === Role.SUPER_ADMIN;

    const isDonor = requester.role === Role.USER;

    if (!isAdmin && !isDonor) {
      return NextResponse.json(
        { success: false, message: "You are not authorized to download receipts." },
        { status: 403 }
      );
    }

    // Fetch the donation and its NGO.
    const donation = await prisma.donation.findUnique({
      where: { id: donationId },
      include: {
        ngo: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            website: true,
            address: true,
            city: true,
            state: true,
            country: true,
            postalCode: true,
          },
        },
        campaign: {
          select: {
            title: true,
          },
        },
      },
    });

    if (!donation) {
      return NextResponse.json(
        { success: false, message: "Donation not found." },
        { status: 404 }
      );
    }

    // Donors can access only their own donations.
    // Admins can access only donations belonging to their NGO.
    if (
      isDonor &&
      donation.userId !== requester.id
    ) {
      return NextResponse.json(
        { success: false, message: "You cannot access another donor's receipt." },
        { status: 403 }
      );
    }

    if (
      isAdmin &&
      (!requester.ngoId || donation.ngoId !== requester.ngoId)
    ) {
      return NextResponse.json(
        { success: false, message: "This donation does not belong to your NGO." },
        { status: 403 }
      );
    }

    if (donation.status !== DonationStatus.SUCCESS) {
      return NextResponse.json(
        { success: false, message: "A receipt is available only for successful donations." },
        { status: 409 }
      );
    }

    // Assign a stable, unique receipt number for this donation.
    // This also supports older successful donations with no receipt number.
    let receiptNumber = donation.receiptNumber;

    if (!receiptNumber) {
      const generatedNumber = `DON-${donation.id.toUpperCase()}`;

      await prisma.donation.updateMany({
        where: {
          id: donation.id,
          status: DonationStatus.SUCCESS,
          receiptNumber: null,
        },
        data: {
          receiptNumber: generatedNumber,
        },
      });

      const updatedDonation = await prisma.donation.findUnique({
        where: { id: donation.id },
        select: { receiptNumber: true, status: true },
      });

      if (
        !updatedDonation ||
        updatedDonation.status !== DonationStatus.SUCCESS ||
        !updatedDonation.receiptNumber
      ) {
        return NextResponse.json(
          { success: false, message: "Unable to issue the receipt." },
          { status: 500 }
        );
      }

      receiptNumber = updatedDonation.receiptNumber;
    }

    // Create the PDF.
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595.28, 841.89]); // A4
    const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
    const boldFont = await pdf.embedFont(StandardFonts.HelveticaBold);

    const green = rgb(0.086, 0.639, 0.29);
    const dark = rgb(0.08, 0.12, 0.17);
    const muted = rgb(0.38, 0.42, 0.46);
    const line = rgb(0.86, 0.89, 0.87);

    const left = 52;
    const right = 543;

    const draw = (
      text: string,
      x: number,
      y: number,
      size = 11,
      bold = false,
      color = dark
    ) => {
      page.drawText(text, {
        x,
        y,
        size,
        font: bold ? boldFont : regularFont,
        color,
        maxWidth: right - left,
      });
    };

    const safeText = (value: string | null | undefined) =>
      (value ?? "").replace(/[\r\n\t]+/g, " ").trim();

    const formatDate = (date: Date) =>
      new Intl.DateTimeFormat("en-IN", {
        dateStyle: "long",
        timeZone: "Asia/Kolkata",
      }).format(date);

    // Header.
    page.drawRectangle({
      x: 0,
      y: 760,
      width: 595.28,
      height: 81.89,
      color: green,
    });

    page.drawText(safeText(donation.ngo.name).slice(0, 80), {
      x: left,
      y: 807,
      size: 19,
      font: boldFont,
      color: rgb(1, 1, 1),
      maxWidth: 480,
    });

    page.drawText("DONATION RECEIPT", {
      x: left,
      y: 780,
      size: 12,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    draw(`Receipt No: ${receiptNumber}`, left, 724, 10, true);
    draw(`Date: ${formatDate(donation.donatedAt)}`, left, 704, 10);

    page.drawLine({
      start: { x: left, y: 685 },
      end: { x: right, y: 685 },
      thickness: 1,
      color: line,
    });

    // Donor details.
    draw("DONOR DETAILS", left, 654, 11, true, green);
    draw(`Name: ${safeText(donation.donorName) || "Donor"}`, left, 628, 11);
    draw(`Email: ${safeText(donation.donorEmail) || "Not provided"}`, left, 607, 10);
    draw(`Phone: ${safeText(donation.donorPhone) || "Not provided"}`, left, 586, 10);

    // Donation details.
    draw("DONATION DETAILS", left, 545, 11, true, green);

    draw(
      `Amount: INR ${Number(donation.amount).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
      left,
      516,
      17,
      true
    );

    draw(`Payment status: SUCCESS`, left, 489, 11, true, green);
    draw(`Donation mode: ${donation.donationMode}`, left, 467, 10);
    draw(`Payment method: ${safeText(donation.paymentMethod) || "Not recorded"}`, left, 446, 10);
    draw(`Campaign: ${safeText(donation.campaign?.title) || "General Donation"}`, left, 425, 10);
    draw(
      `Transaction ID: ${safeText(donation.razorpayPaymentId || donation.transactionId) || "Not recorded"}`,
      left,
      404,
      9
    );

    // NGO details.
    page.drawLine({
      start: { x: left, y: 375 },
      end: { x: right, y: 375 },
      thickness: 1,
      color: line,
    });

    draw("ORGANIZATION DETAILS", left, 349, 11, true, green);

    const address = [
      donation.ngo.address,
      donation.ngo.city,
      donation.ngo.state,
      donation.ngo.postalCode,
      donation.ngo.country,
    ]
      .filter(Boolean)
      .join(", ");

    draw(`Organization: ${safeText(donation.ngo.name)}`, left, 324, 10);
    draw(`Address: ${safeText(address) || "Not provided"}`, left, 303, 9);
    draw(`Email: ${safeText(donation.ngo.email) || "Not provided"}`, left, 282, 9);
    draw(`Phone: ${safeText(donation.ngo.phone) || "Not provided"}`, left, 261, 9);

    if (donation.ngo.website) {
      draw(`Website: ${safeText(donation.ngo.website)}`, left, 240, 9);
    }

    page.drawLine({
      start: { x: left, y: 202 },
      end: { x: right, y: 202 },
      thickness: 1,
      color: line,
    });

    draw("Thank you for supporting our work.", left, 173, 12, true, green);
    draw(
      "This receipt confirms the donation recorded by the organization.",
      left,
      151,
      9,
      false,
      muted
    );
    draw(
      "Retain this receipt for your personal records.",
      left,
      134,
      9,
      false,
      muted
    );

    const pdfBytes = await pdf.save();

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="donation-${receiptNumber}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("DONATION RECEIPT ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Unable to generate donation receipt." },
      { status: 500 }
    );
  }
}
