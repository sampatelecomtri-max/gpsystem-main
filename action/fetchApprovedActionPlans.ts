"use server";

import { db } from "@/lib/db";
import { actionplanschema } from "@/schema/actionplan";
import type { ApprovedActionPlanDetails, Prisma } from "@prisma/client";
import type { z } from "zod";
import { getActiveGpProfileId } from "@/lib/gp-context";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FetchApprovedActionPlansResult {
  plans: ApprovedActionPlanDetails[];
  totalCount: number;
  hasMore: boolean;
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export async function fetchApprovedActionPlans(
  page = 1,
  pageSize = 20,
  searchTerm = "",
  financialYear = "",
  gpProfileId?: string,
): Promise<FetchApprovedActionPlansResult> {
  try {
    const skip = (page - 1) * pageSize;
    const activeGpId = await getActiveGpProfileId(gpProfileId);

    // Build where clause
    const whereConditions: Prisma.ApprovedActionPlanDetailsWhereInput[] = [
      { isPublish: false },
    ];
    if (activeGpId) {
      whereConditions.push({ gpProfileId: activeGpId });
    }

    if (searchTerm) {
      whereConditions.push({
        OR: [
          { activityName: { contains: searchTerm, mode: "insensitive" } },
          { activityDescription: { contains: searchTerm, mode: "insensitive" } },
          { schemeName: { contains: searchTerm, mode: "insensitive" } },
          { locationofAsset: { contains: searchTerm, mode: "insensitive" } },
          { activityCode: { contains: searchTerm, mode: "insensitive" } },
        ],
      });
    }

    if (financialYear && financialYear !== "all") {
      whereConditions.push({
        financialYear: { equals: financialYear },
      });
    }

    const where: Prisma.ApprovedActionPlanDetailsWhereInput = {
      AND: whereConditions,
    };

    const [plans, totalCount] = await Promise.all([
      db.approvedActionPlanDetails.findMany({
        where,
        orderBy: [{ financialYear: "desc" }, { activityCode: "asc" }],
        skip,
        take: pageSize,
      }),
      db.approvedActionPlanDetails.count({ where }),
    ]);

    const hasMore = totalCount > skip + plans.length;

    return { plans, totalCount, hasMore };
  } catch (error) {
    console.error("Error fetching approved action plans:", error);
    throw new Error("Failed to fetch approved action plans");
  }
}

export const updateActionPlan = async (
  id: string,
  data: z.infer<typeof actionplanschema>
): Promise<{ success: boolean; message: string }> => {
  try {
    await db.approvedActionPlanDetails.update({
      where: { id },
      data: { ...data },
    });
    return { success: true, message: "Action Plan Updated Successfully" };
  } catch (error) {
    console.error("Error updating action plan:", error);
    return { success: false, message: "Failed to Update Action Plan" };
  }
};
