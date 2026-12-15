import { db } from "@/lib/db"
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context"
import { WorkDetailsClient } from "./work-details-client"

async function fetchWorkDetails(gpProfileId: string | null) {
  try {
    return await db.worksDetail.findMany({
      where: withGpScope(
        {
          tenderStatus: "AOC",
          awardofContractId: { not: null },
          paymentDetails: { none: { isfinalbill: true } },
        },
        gpProfileId,
      ),
      include: {
        nitDetails: true,
        paymentDetails: true,
        ApprovedActionPlanDetails: true,
        AwardofContract: {
          include: {
            workorderdetails: {
              include: {
                Bidagency: { include: { agencydetails: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })
  } catch (error) {
    console.error("Failed to fetch work details:", error)
    throw new Error("Failed to fetch work details. Please try again later.")
  }
}

async function fetchSchemeNames(gpProfileId: string | null) {
  try {
    const schemes = await db.approvedActionPlanDetails.findMany({
      select: {
        schemeName: true,
      },
      distinct: ["schemeName"],
      where: withGpScope(
        {
          schemeName: {
            not: ""
          },
        },
        gpProfileId,
      ),
      orderBy: {
        schemeName: "asc",
      },
    })
    return schemes.map((scheme) => scheme.schemeName).filter((name): name is string => name !== null && name !== "")
  } catch (error) {
    console.error("Failed to fetch scheme names:", error)
    return []
  }
}

export default async function WorkDetailsPage() {
  const gpProfileId = await getActiveGpProfileId()
  const [workDetails, schemeNames] = await Promise.all([
    fetchWorkDetails(gpProfileId),
    fetchSchemeNames(gpProfileId),
  ])

  return <WorkDetailsClient initialWorkDetails={workDetails} schemeNames={schemeNames} />
}
