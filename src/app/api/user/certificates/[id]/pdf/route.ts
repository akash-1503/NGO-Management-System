
import { createElement } from "react";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { verifyToken } from "../../../../../../lib/jwt";
import path from "node:path";
import fs from "node:fs/promises";
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import QRCode from "qrcode";
import { prisma } from "../../../../../../lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { randomUUID } from "node:crypto";
import { ErrorSeverity } from "@prisma/client";
import { logSystemError } from "../../../../../../lib/system-error";

const NGO_REGISTRATION_NUMBER = "F21887 ";
const NGO_NAME = "Nishkam Samarpan Foundation, Akola";
const NAVY = "#18385D";
const BORDER_COLOR = "#71818B";

const styles = StyleSheet.create({
  page: {
    padding: 20,
    backgroundColor: "#FFFFFF",
    fontFamily: "Times-Roman",
  },

  certificateIdTop: {
    position: "absolute",
    top: 28,
    left: 0,
    right: 0,
    width: "100%",
    textAlign: "center",
    fontFamily: "Times-Roman",
    fontSize: 10,
    color: NAVY,
  },

  certificateDetails: {
    position: "absolute",
    top: 720,
    left: 45,
    width: 320,
    fontFamily: "Times-Roman",
    fontSize: 12,
    lineHeight: 1.8,
    color: "#18385D",
  },

  certificateNumberText: {
    fontFamily: "Times-Bold",
    fontSize: 12,
    fontWeight: "bold",
    color: "#18385D",
  },

  detailLabel: {
    fontFamily: "Times-Bold",
    fontWeight: "bold",
  },

  logoOverlay: {
    position: "absolute",
    top: 65,
    left: 217.5,
    width: 160,
    height: 160,
    objectFit: "contain",
  },

  border: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    paddingTop: 22,
    paddingBottom: 18,
    paddingHorizontal: 30,
    alignItems: "center",
  },

  registration: {
    width: "100%",
    textAlign: "center",
    fontSize: 10,
    color: NAVY,
    marginBottom: 14,
  },

  logo: {
    width: 112,
    height: 112,
    objectFit: "contain",
    marginBottom: 12,
  },

  organization: {
    fontSize: 20,
    color: NAVY,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 18,
  },

  ornament: {
    fontSize: 15,
    color: NAVY,
    textAlign: "center",
    marginVertical: 3,
  },

  heading: {
    fontSize: 23,
    color: NAVY,
    textAlign: "center",
    fontWeight: "bold",
    marginVertical: 3,
  },

  subtitle: {
    fontSize: 15,
    color: NAVY,
    textAlign: "center",
    marginTop: 12,
  },


  participant: {
    position: "absolute",
    top: 420, // Adjust to your template
    left: 55,
    width: 485,
    fontFamily: "Times-Bold",
    fontSize: 25,
    fontWeight: "bold",
    color: "#18385D",
    textAlign: "center",

  },


  description: {
    fontSize: 12,
    color: "#111111",
    lineHeight: 1.6,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 450,
  },

  event: {
    fontSize: 13,
    color: NAVY,
    fontWeight: "bold",
  },


  appreciation: {
    position: "absolute",
    top: 565,
    left: 55,
    width: 485,
    fontFamily: "Times-Roman",
    fontSize: 15,
    lineHeight: 1.5,
    color: "#18385D",
    textAlign: "center",
  },


  footer: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 24,
  },

  footerLeft: {
    width: "39%",
    fontSize: 9,
    color: "#111111",
    lineHeight: 1.8,
  },

  signatureArea: {
    width: "36%",
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 12,
  },

  signatureTitle: {
    fontSize: 11,
    fontWeight: "bold",
    color: NAVY,
    textAlign: "center",
    marginBottom: 5,
  },

  signatureOrganization: {
    fontSize: 9,
    color: "#222222",
    textAlign: "center",
  },

  qrContainer: {
    width: "25%",
    alignItems: "center",
    justifyContent: "flex-end",
  },

  qr: {
    width: 78,
    height: 78,
  },

  qrLabel: {
    fontSize: 7,
    marginTop: 4,
    textAlign: "center",
    color: NAVY,
  },
  // Background certificate image
  templateBackground: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 595,
    height: 842,
  },
  registrationPatch: {
    position: "absolute",
    top: 27,
    left: 145,
    width: 305,
    height: 22,
    backgroundColor: "#FFFFFF",
  },

  registrationOverlay: {
    position: "absolute",
    top: 29,
    left: 145,
    width: 305,
    fontFamily: "Times-Roman",
    fontSize: 10,
    textAlign: "center",
    color: NAVY,
  },

  // Cover the old event sentence and placeholder
  eventPatch: {
    position: "absolute",
    top: 490,
    left: 45,
    width: 505,
    height: 55,
    backgroundColor: "#FFFFFF",
  },

  eventOverlay: {
    position: "absolute",
    top: 495,
    left: 48,
    width: 499,
    fontFamily: "Times-Roman",
    fontSize: 14,
    lineHeight: 1.5,
    textAlign: "center",
    color: NAVY,
  },

  boldText: {
    fontFamily: "Times-Bold",
  },

  appreciationOverlay: {
    position: "absolute",
    top: 555,
    left: 48,
    width: 499,
    fontFamily: "Times-Roman",
    fontSize: 11,
    lineHeight: 1.5,
    textAlign: "center",
    color: NAVY,
  },

  eventNameBold: {
    fontFamily: "Times-Bold",
    fontWeight: "bold",
  },

  ngoNameBold: {
    fontFamily: "Times-Bold",
    fontWeight: "bold",
  },

  certificatePatch: {
    position: "absolute",
    top: 770,
    left: 38,
    width: 360,
    height: 27,
    backgroundColor: "#FFFFFF",
  },

  certificateOverlay: {
    position: "absolute",
    top: 776,
    left: 43,
    width: 350,
    fontFamily: "Times-Roman",
    fontSize: 11,
    color: NAVY,
  },

  dateOverlay: {
    position: "absolute",
    top: 747,
    left: 85,
    width: 150,
    fontFamily: "Times-Roman",
    fontSize: 12,
    color: NAVY,
  },

  placeOverlay: {
    position: "absolute",
    top: 775,
    left: 45,
    width: 330,
    fontSize: 12,
    color: NAVY,
  },

  // Cover the sample QR code and its caption
  qrPatch: {
    position: "absolute",
    top: 700,
    left: 450,
    width: 100,
    height: 110,
    backgroundColor: "#FFFFFF",
  },

  qrOverlay: {
    position: "absolute",
    top: 710,
    left: 463,
    width: 78,
    height: 78,
  },

  qrCaptionOverlay: {
    position: "absolute",
    top: 790,
    left: 440,
    width: 125,
    fontFamily: "Times-Roman",
    fontSize: 8,
    textAlign: "center",
    color: NAVY,
  },
});


export async function GET(
  request: NextRequest,
  context: {
    params: Promise<{ id: string }>;
  }
) {
  const requestId = randomUUID();
  const endpoint = new URL(request.url).pathname;

  try {
    // 1. Get the certificate database ID from the URL.
    const { id } = await context.params;
    const normalizedId = id?.trim();

    if (!normalizedId) {
      return NextResponse.json(
        { success: false, message: "Certificate ID is required." },
        { status: 400 }
      );
    }

    // 2. Authenticate the logged-in user.
    const token = request.cookies.get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    let payload;

    try {
      payload = verifyToken(token);
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid or expired session." },
        { status: 401 }
      );
    }

    // 3. Only regular users can download through this endpoint.
    if (!payload.id || payload.role !== Role.USER) {
      return NextResponse.json(
        { success: false, message: "Access denied." },
        { status: 403 }
      );
    }

    // 4. Revalidate the user's account.
    const user = await prisma.user.findFirst({
      where: {
        id: payload.id,
        role: Role.USER,
        status: "ACTIVE",
        isDeleted: false,
      },
      select: {
        id: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "User account is inactive or unavailable.",
        },
        { status: 403 }
      );
    }

    // 5. Find the certificate by database ID
    //    AND ensure it belongs to the logged-in user.
    const certificate = await prisma.certificate.findFirst({
      where: {
        id: normalizedId,
        userId: user.id,
      },
      select: {
        id: true,
        title: true,
        certificateNumber: true,
        issuedAt: true,
        status: true,
        type: true,
        user: {
          select: {
            name: true,
          },
        },
        event: {
          select: {
            id: true,
            title: true,
            startDate: true,
            ngo: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    if (
      !certificate ||
      certificate.type !== "EVENT" ||
      !certificate.user ||
      !certificate.event
    ) {
      return NextResponse.json(
        { success: false, message: "Certificate not found." },
        { status: 404 }
      );
    }

    const participantName =
      certificate.user.name?.trim() || "Participant";

    // Only currently verified event certificates may be downloaded.
    if (certificate.status !== "VERIFIED") {
      return NextResponse.json(
        {
          success: false,
          message:
            "This certificate is not currently valid for download.",
        },
        {
          status: 403,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const baseUrl = (
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.APP_URL ||
      "http://localhost:3000"
    ).replace(/\/+$/, "");

    const verificationUrl =
      `${baseUrl}/verify/${encodeURIComponent(
        certificate.certificateNumber
      )}`;

    const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: "H",
      margin: 1,
      width: 300,
    });

    const issuedDate = certificate.issuedAt.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });

 

    const templatePath = path.join(
      process.cwd(),
      "public",
      "certificates",
      "certificate-template.png"
    );

    const templateBuffer = await fs.readFile(templatePath);

    const templateDataUrl =
      `data:image/png;base64,${templateBuffer.toString("base64")}`;

    const logoPath = path.join(process.cwd(), "public", "ngo-logo.png");
    const logoBuffer = await fs.readFile(logoPath);
    const logoDataUrl = `data:image/png;base64,${logoBuffer.toString("base64")}`;

    const pdfDocument = createElement(
      Document,
      { title: certificate.title },
      createElement(
        Page,
        {
          // Match the template image's proportions.
          size: [595, 842],
          style: {
            backgroundColor: "#FFFFFF",
            fontFamily: "Times-Roman",
          },
        },

        // 1. Draw the original certificate design.
        createElement(Image, {
          src: templateDataUrl,
          style: styles.templateBackground,
        }),
        // Certificate ID at the top
        createElement(
          Text,
          { style: styles.certificateIdTop },
          createElement(
            Text,
            { style: styles.detailLabel },
            "Certificate ID: "
          ),
          certificate.certificateNumber
        ),
        createElement(Image, {
          src: logoDataUrl,
          style: styles.logoOverlay,
        }),// Cover the event placeholder already printed on the template.
        createElement(View, {
          style: styles.eventPatch,
        }),

        // Dynamic event sentence with bold event and NGO names.
        // Dynamic event sentence with NGO name on a separate line.
        createElement(
          Text,
          { style: styles.eventOverlay },
          "has actively participated in the ",
          createElement(
            Text,
            { style: styles.boldText },
            certificate.event.title
          ),
          ", organized by\n",
          createElement(
            Text,
            { style: styles.ngoNameBold },
            NGO_NAME
          ),
          "."
        ),

        // Appreciation paragraph, rendered only once.

        createElement(
          Text,
          { style: styles.appreciation },
          "The Foundation sincerely appreciates the individual's voluntary service, dedication, and valuable contribution towards cleanliness and social responsibility. We extend our heartfelt thanks and best wishes for continued involvement in social welfare activities."
        ),

        createElement(
          View,
          { style: styles.certificateDetails },
          createElement(
            Text,
            null,
            createElement(
              Text,
              { style: styles.detailLabel },
              "Reg. No.: "
            ),
            NGO_REGISTRATION_NUMBER
          ),
          createElement(
            Text,
            null,
            createElement(Text, { style: styles.detailLabel }, "Date: "),
            issuedDate
          ),
          createElement(
            Text,
            null,
            createElement(Text, { style: styles.detailLabel }, "Place: "),
            "Akola, Maharashtra"
          )
        ),


        createElement(
          Text,
          { style: styles.participant },
          "Mr. / Ms. ",
          createElement(
            Text,
            {
              style: {
                textDecoration: "underline",
              },
            },
            participantName
          )
        ),

        // 6. Cover the template's sample QR code.
        createElement(View, {
          style: styles.qrPatch,
        }),

        // 7. Insert the QR code generated by your existing API.
        createElement(Image, {
          src: qrDataUrl,
          style: styles.qrOverlay,
        }),

        createElement(
          Text,
          { style: styles.qrCaptionOverlay },
          "Scan to verify certificate"
        )
      )
    );

    const pdfBuffer = await renderToBuffer(pdfDocument);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          `attachment; filename="certificate-${certificate.certificateNumber}.pdf"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const errorType =
      error instanceof Error ? error.name : "UNKNOWN_ERROR";

    await logSystemError({
      error,
     message:
  "Unexpected server failure during user certificate PDF generation.",
      errorType,
      endpoint,
      method: "GET",
      statusCode: 500,
      ngoId: null,
      userId: null,
      severity: ErrorSeverity.ERROR,
      requestId,
      metadata: {
        source: "api",
     operation: "user_certificate_pdf_generation",
      },
    });

    console.error("PUBLIC CERTIFICATE PDF GENERATION FAILED:", {
      requestId,
      errorType,
    });

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate certificate PDF.",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
