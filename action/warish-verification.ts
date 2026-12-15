"use server";

import { WarishApplication, WarishDetail } from "@prisma/client";

import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function verifyWarishApplication(
  refNo: string,
  gpProfileId?: string
) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    // Find the application by reference number
    const application = await db.warishApplication.findFirst({
      where: withGpScope(
        {
          warishRefNo: refNo,
        },
        activeGpId
      ),
    });

    console.log("Application found:", application);

    if (application) {
      // Treat both 'approved' and 'renewed' as genuine applications
      const isGenuine =
        application.warishApplicationStatus === "approved" ||
        application.warishApplicationStatus === "renewed";

      return {
        success: true,
        id: application.id,
        isGenuine,
        message: isGenuine
          ? `Application verified successfully (${
              application.warishApplicationStatus === "renewed"
                ? "Renewed"
                : "Approved"
            }).`
          : "Application found, but not approved or renewed.",
      };
    } else {
      return {
        success: false,
        message: "No application found with the given reference number.",
      };
    }
  } catch (error) {
    console.error("Error verifying Warish application:", error);
    throw new Error("Failed to verify Warish application");
  }
}

export async function getWarishApplicationDetails(id: string) {
  try {
    const application = await db.warishApplication.findUnique({
      where: { id },
      include: { warishDetails: true, WarishDocument: true },
    });

    if (application) {
      return {
        success: true,
        application: application as WarishApplication & {
          warishDetails: WarishDetail[];
        },
      };
    } else {
      return { success: false };
    }
  } catch (error) {
    console.error("Error fetching Warish application details:", error);
    throw new Error("Failed to fetch Warish application details");
  }
}



