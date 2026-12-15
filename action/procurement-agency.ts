"use server"

import { db } from "@/lib/db"
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context"

export async function getAllAgencies(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId)
    return await db.agencyDetails.findMany({
      where: withGpScope({}, activeGpId),
      orderBy: { name: "asc" }
    })
  } catch (error) {
    console.error("Error fetching agencies:", error)
    return []
  }
}
