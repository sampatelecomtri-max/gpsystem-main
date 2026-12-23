import { db } from "@/lib/db";
import { workStatus } from "@prisma/client";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function getApprovedActionPlans(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const actionPlans = await db.approvedActionPlanDetails.findMany({
      where: withGpScope({}, activeGpId),
      include: {
        WorksDetail: {
          include: {
            _count: {
              select: {
                workEstimateItems: true,
                workMeasurementBooks: true,
                workBillAbstracts: true,
              },
            },
          },
        },
      },
      orderBy: [{ financialYear: "desc" }, { activityCode: "asc" }],
    });
    return actionPlans;
  } catch (error) {
    console.error("Failed to fetch approved action plans:", error);
    throw new Error("Failed to fetch approved action plans");
  }
}

export async function updateWorkStatus(workId: string, status: workStatus) {
  try {
    const updatedWork = await db.worksDetail.update({
      where: {
        id: workId,
      },
      data: {
        workStatus: status,
      },
    });
    return updatedWork;
  } catch (error) {
    console.error("Failed to update work status:", error);
    throw new Error("Failed to update work status");
  }
}
