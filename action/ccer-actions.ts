"use server";

import { db } from "@/lib/db";
import { ccerSchema } from "@/schema/ccer";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function saveCcerActual(
  data: z.infer<typeof ccerSchema>,
  gpProfileId?: string
) {
  try {
    const validatedData = ccerSchema.parse(data);
    const activeGpId = await getActiveGpProfileId(gpProfileId);

    const existing = await db.ccerActuals.findFirst({
      where: withGpScope(
        {
          financialYear: validatedData.financialYear,
          fundName: validatedData.fundName,
        },
        activeGpId
      ),
    });

    const updatePayload = {
      receipts: validatedData.receipts,
      arthoOParikalpana: validatedData.arthoOParikalpana,
      krishi: validatedData.krishi,
      pranisampadBikash: validatedData.pranisampadBikash,
      siksha: validatedData.siksha,
      janaswasthya: validatedData.janaswasthya,
      nariOSishuUnnoyan: validatedData.nariOSishuUnnoyan,
      samajkalyan: validatedData.samajkalyan,
      silpa: validatedData.silpa,
      parikathamo: validatedData.parikathamo,
    };

    if (existing) {
      await db.ccerActuals.update({
        where: { id: existing.id },
        data: updatePayload,
      });
    } else {
      await db.ccerActuals.create({
        data: {
          ...validatedData,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });
    }

    revalidatePath("/admindashboard/ccer-entry");
    return { success: true, message: "CCER actuals saved successfully" };
  } catch (error) {
    console.error("Error saving CCER actual:", error);
    return { success: false, message: "Failed to save CCER actuals" };
  }
}

export async function getCcerActuals(
  financialYear: string,
  gpProfileId?: string
) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const actuals = await db.ccerActuals.findMany({
      where: withGpScope({ financialYear }, activeGpId),
      orderBy: { createdAt: "asc" },
    });
    return { success: true, data: actuals };
  } catch (error) {
    console.error("Error fetching CCER actuals:", error);
    return { success: false, data: [] };
  }
}

export async function deleteCcerActual(id: string) {
  try {
    await db.ccerActuals.delete({ where: { id } });
    revalidatePath("/admindashboard/ccer-entry");
    return { success: true, message: "Row deleted successfully" };
  } catch (error) {
    console.error("Error deleting CCER actual:", error);
    return { success: false, message: "Failed to delete row" };
  }
}
