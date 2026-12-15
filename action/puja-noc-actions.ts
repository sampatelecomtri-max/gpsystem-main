"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { currentUser } from "@/lib/auth";
import { getActiveGPProfile, getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function generatePujaNOC(data: {
  pujaName: string;
  location: string;
  organizer: string;
  startDate: string;
  endDate: string;
  fileUrl?: string;
  fileKey?: string;
}) {
  try {
    const user = await currentUser();
    const activeGpId = await getActiveGpProfileId(user?.gpProfileId);
    const gpInfo = await getActiveGPProfile(activeGpId);
    const gpPrefix = gpInfo.gpshortname || gpInfo.gpcode;
    const today = new Date();
    const year = today.getFullYear();
    const shortYear = year.toString().slice(-2);

    // Generate a reference number
    // We can count the number of NOCs this year to make a sequential ref no within the GP
    const count = await db.nocApplication.count({
      where: withGpScope(
        {
          eventCategory: "PUJA",
          createdAt: {
            gte: new Date(year, 0, 1),
            lt: new Date(year + 1, 0, 1),
          },
        },
        activeGpId
      ),
    });

    const sequentialNo = (count + 1).toString().padStart(3, "0");
    const refNo = gpPrefix
      ? `NOC/${gpPrefix}/PUJA/${shortYear}/${sequentialNo}`
      : `NOC/PUJA/${shortYear}/${sequentialNo}`;
    const applicationNo = `APP/PUJA/${Date.now()}`;

    // Create the NOC application
    const noc = await db.nocApplication.create({
      data: {
        applicationNo,
        status: "APPROVED",
        applicantName: data.organizer,
        applicantPhone: "N/A",
        applicantAddress: data.location,
        organizerName: data.organizer,
        eventName: data.pujaName,
        eventCategory: "PUJA",
        eventLocation: data.location,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        refNo,
        refDate: today,
        createdById: user?.id,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      },
    });

    if (data.fileUrl && data.fileKey) {
      await db.nocDocument.create({
        data: {
          applicationId: noc.id,
          documentType: "APPLICATION_LETTER",
          fileUrl: data.fileUrl,
          fileKey: data.fileKey,
          uploadedBy: user?.id || noc.id,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });
    }

    revalidatePath("/admindashboard/generate/puja-noc");

    return {
      success: true,
      refNo: noc.refNo,
      date: noc.refDate?.toISOString().split('T')[0], // yyyy-mm-dd
      id: noc.id,
    };
  } catch (error) {
    console.error("Error generating Puja NOC:", error);
    return { success: false, message: "Failed to generate NOC" };
  }
}

export async function updatePujaNOC(
  id: string,
  data: {
    pujaName: string;
    location: string;
    organizer: string;
    startDate: string;
    endDate: string;
    fileUrl?: string;
    fileKey?: string;
  }
) {
  try {
    const user = await currentUser();

    const noc = await db.nocApplication.update({
      where: { id },
      data: {
        applicantName: data.organizer,
        organizerName: data.organizer,
        eventName: data.pujaName,
        eventLocation: data.location,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
      },
    });

    if (data.fileUrl && data.fileKey) {
      await db.nocDocument.create({
        data: {
          applicationId: id,
          documentType: "APPLICATION_LETTER",
          fileUrl: data.fileUrl,
          fileKey: data.fileKey,
          uploadedBy: user?.id || id,
        },
      });
    }

    revalidatePath("/admindashboard/generate/puja-noc");

    return {
      success: true,
      refNo: noc.refNo,
      date: noc.refDate?.toISOString().split('T')[0],
    };
  } catch (error) {
    console.error("Error updating Puja NOC:", error);
    return { success: false, message: "Failed to update NOC" };
  }
}

export async function applyPujaNOC(data: {
  applicantName: string;
  applicantPhone: string;
  applicantEmail?: string;
  applicantAddress: string;
  organizerName: string;
  organizerType?: string;
  eventName: string;
  eventLocation: string;
  startDate: string;
  endDate: string;
  expectedAttendance?: number;
  loudspeakerRequired: boolean;
  electricityRequired: boolean;
  roadClosureRequired: boolean;
  additionalRequirements?: string;
  userId: string;
  fileUrl?: string | null;
  fileKey?: string | null;
}) {
  try {
    const applicationNo = `APP/PUJA/${Date.now()}`;
    const activeGpId = await getActiveGpProfileId();

    const noc = await db.nocApplication.create({
      data: {
        applicationNo,
        status: "SUBMITTED",
        applicantName: data.applicantName,
        applicantPhone: data.applicantPhone,
        applicantEmail: data.applicantEmail,
        applicantAddress: data.applicantAddress,
        organizerName: data.organizerName,
        organizerType: data.organizerType,
        eventName: data.eventName,
        eventCategory: "PUJA",
        eventLocation: data.eventLocation,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        expectedAttendance: data.expectedAttendance,
        loudspeakerRequired: data.loudspeakerRequired,
        electricityRequired: data.electricityRequired,
        roadClosureRequired: data.roadClosureRequired,
        additionalRequirements: data.additionalRequirements,
        createdById: data.userId,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      },
    });

    if (data.fileUrl && data.fileKey) {
      await db.nocDocument.create({
        data: {
          applicationId: noc.id,
          documentType: "APPLICATION_LETTER",
          fileUrl: data.fileUrl,
          fileKey: data.fileKey,
          uploadedBy: data.userId,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });
    }

    revalidatePath("/dashboard/puja-noc/status");

    return {
      success: true,
      applicationNo: noc.applicationNo,
    };
  } catch (error) {
    console.error("Error applying for Puja NOC:", error);
    return { success: false, message: "Failed to submit application" };
  }
}

export async function getUserPujaNOCs(userId: string) {
  try {
    const nocs = await db.nocApplication.findMany({
      where: {
        createdById: userId,
        eventCategory: "PUJA",
      },
      include: {
        documents: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return { success: true, data: nocs };
  } catch (error) {
    console.error("Error fetching user Puja NOCs:", error);
    return { success: false, message: "Failed to fetch applications" };
  }
}

export async function updatePujaNOCStatus(id: string, status: any, remarks?: string) {
  try {
    const today = new Date();
    const year = today.getFullYear();
    const shortYear = year.toString().slice(-2);

    let updateData: any = {
      status,
      remarks,
    };

    if (status === "APPROVED") {
      const existingNoc = await db.nocApplication.findUnique({
        where: { id },
        select: { gpProfileId: true },
      });
      const activeGpId = existingNoc?.gpProfileId || (await getActiveGpProfileId());
      const gpInfo = await getActiveGPProfile(activeGpId);
      const gpPrefix = gpInfo.gpshortname || gpInfo.gpcode;
      const count = await db.nocApplication.count({
        where: withGpScope(
          {
            eventCategory: "PUJA",
            status: "APPROVED",
            createdAt: {
              gte: new Date(year, 0, 1),
              lt: new Date(year + 1, 0, 1),
            },
          },
          activeGpId
        ),
      });

      const sequentialNo = (count + 1).toString().padStart(3, "0");
      updateData.refNo = gpPrefix
        ? `NOC/${gpPrefix}/PUJA/${shortYear}/${sequentialNo}`
        : `NOC/PUJA/${shortYear}/${sequentialNo}`;
      updateData.refDate = today;
    }

    await db.nocApplication.update({
      where: { id },
      data: updateData,
    });

    revalidatePath("/admindashboard/verify/puja-noc");
    revalidatePath("/dashboard/puja-noc/status");

    return { success: true };
  } catch (error) {
    console.error("Error updating Puja NOC status:", error);
    return { success: false, message: "Failed to update status" };
  }
}

export async function getPujaNOCs(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const nocs = await db.nocApplication.findMany({
      where: withGpScope(
        {
          eventCategory: "PUJA",
        },
        activeGpId
      ),
      include: {
        documents: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return { success: true, data: nocs };
  } catch (error) {
    console.error("Error fetching Puja NOCs:", error);
    return { success: false, message: "Failed to fetch NOCs" };
  }
}

