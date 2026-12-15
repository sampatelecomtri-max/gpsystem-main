"use server"

import { db } from "@/lib/db"
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context"

export async function fetchFinancialYears(gpProfileId?: string) {
  try {
    const validGpProfileId = typeof gpProfileId === "string" ? gpProfileId : undefined
    const activeGpId = await getActiveGpProfileId(validGpProfileId)
    const years = await db.approvedActionPlanDetails.findMany({
      where: withGpScope({}, activeGpId),
      distinct: ["financialYear"],
      select: {
        financialYear: true,
      },
      orderBy: {
        financialYear: "desc",
      },
    })

    return years
  } catch (error) {
    console.error("Failed to fetch financial years:", error)
    throw new Error("Failed to fetch financial years")
  }
}
