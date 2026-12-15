"use server";

import { db } from "@/lib/db";
import { auth } from "@/auth";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function updateTotalVisitors(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const existing = activeGpId
      ? await db.visitor.findFirst({ where: { gpProfileId: activeGpId } })
      : await db.visitor.findUnique({
          where: { id: "674f9569bc5089624f96c2e3" },
        });

    if (existing) {
      const result = await db.visitor.update({
        where: { id: existing.id },
        data: { totalVisitors: { increment: 1 } },
      });
      return result.totalVisitors;
    }

    const created = await db.visitor.create({
      data: {
        totalVisitors: 1,
        visitorOnline: 0,
        gpProfileId: activeGpId ?? null,
      },
    });
    return created.totalVisitors;
  } catch (error) {
    console.error("Failed to update total visitors:", error);
    throw new Error("Failed to update total visitors");
  }
}

export async function getOnlineVisitors(): Promise<number> {
  const session = await auth();

  if (!session) {
    throw new Error("Unauthorized");
  }

  const fiveMinutesAgo = Math.floor(Date.now() / 1000) - 5 * 60; // 5 minutes ago in seconds

  try {
    const onlineVisitorsCount = await db.account.count({
      where: {
        expires_at: {
          gt: fiveMinutesAgo,
        },
      },
    });

    return onlineVisitorsCount;
  } catch (error) {
    console.error("Failed to fetch online visitors:", error);
    throw new Error("Failed to fetch online visitors");
  }
}
