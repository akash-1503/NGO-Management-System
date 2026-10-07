import { prisma } from "./prisma";

/**
 * Automatically marks expired Events and Campaigns as COMPLETED.
 *
 * Rules:
 * - Event with endDate in the past → COMPLETED
 * - Campaign with endDate in the past → COMPLETED
 * - CANCELLED records are never changed
 * - Deleted records are ignored
 */
export async function syncEventCampaignStatuses() {
  const now = new Date();

  // ------------------------------------------------------------
  // EVENTS
  // ------------------------------------------------------------
  await prisma.event.updateMany({
    where: {
      isDeleted: false,
      endDate: {
        not: null,
        lt: now,
      },
      status: {
        not: "CANCELED",
      },
    },
    data: {
      status: "COMPLETED",
    },
  });

  // ------------------------------------------------------------
  // CAMPAIGNS
  // ------------------------------------------------------------
  await prisma.campaign.updateMany({
    where: {
      isDeleted: false,
      endDate: {
        not: null,
        lt: now,
      },
      status: {
        not: "CANCELLED",
      },
    },
    data: {
      status: "COMPLETED",
    },
  });
}