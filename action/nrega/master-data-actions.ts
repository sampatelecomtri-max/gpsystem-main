"use server";

import { db } from "@/lib/db";
import { nregaMasterDataSchema } from "@/schema/nrega";
import type { z } from "zod";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// ---------------------------------------------------------------------------
// Fetch Master Data by Type
// ---------------------------------------------------------------------------

export async function fetchMasterDataByType(
  type: string,
  gpProfileId?: string
) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const data = await db.nregaMasterData.findMany({
      where: withGpScope({ type, active: true }, activeGpId),
      orderBy: { sortOrder: "asc" },
    });
    return data;
  } catch (error) {
    console.error("Error fetching master data:", error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Fetch All Master Data grouped
// ---------------------------------------------------------------------------

export async function fetchAllMasterData(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const data = await db.nregaMasterData.findMany({
      where: withGpScope({}, activeGpId),
      orderBy: [{ type: "asc" }, { sortOrder: "asc" }],
    });

    // Group by type
    const grouped: Record<string, typeof data> = {};
    for (const item of data) {
      if (!grouped[item.type]) grouped[item.type] = [];
      grouped[item.type].push(item);
    }

    return grouped;
  } catch (error) {
    console.error("Error fetching all master data:", error);
    return {};
  }
}

// ---------------------------------------------------------------------------
// Create Master Data
// ---------------------------------------------------------------------------

export async function createMasterData(
  data: z.infer<typeof nregaMasterDataSchema>,
  gpProfileId?: string
): Promise<{ success: boolean; message: string }> {
  try {
    const validated = nregaMasterDataSchema.parse(data);
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    await db.nregaMasterData.create({
      data: {
        ...validated,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      },
    });
    return { success: true, message: "Master data created successfully" };
  } catch (error) {
    console.error("Error creating master data:", error);
    return { success: false, message: "Failed to create master data" };
  }
}

// ---------------------------------------------------------------------------
// Update Master Data
// ---------------------------------------------------------------------------

export async function updateMasterData(
  id: string,
  data: z.infer<typeof nregaMasterDataSchema>
): Promise<{ success: boolean; message: string }> {
  try {
    const validated = nregaMasterDataSchema.parse(data);
    await db.nregaMasterData.update({ where: { id }, data: validated });
    return { success: true, message: "Master data updated successfully" };
  } catch (error) {
    console.error("Error updating master data:", error);
    return { success: false, message: "Failed to update master data" };
  }
}

// ---------------------------------------------------------------------------
// Delete Master Data
// ---------------------------------------------------------------------------

export async function deleteMasterData(
  id: string
): Promise<{ success: boolean; message: string }> {
  try {
    await db.nregaMasterData.delete({ where: { id } });
    return { success: true, message: "Master data deleted successfully" };
  } catch (error) {
    console.error("Error deleting master data:", error);
    return { success: false, message: "Failed to delete master data" };
  }
}

// ---------------------------------------------------------------------------
// Fetch Templates
// ---------------------------------------------------------------------------

export async function fetchCertificateTemplates() {
  try {
    return await db.nregaCertificateTemplate.findMany({
      where: { active: true },
      orderBy: { certificateNumber: "asc" },
    });
  } catch (error) {
    console.error("Error fetching templates:", error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Fetch Signature Settings
// ---------------------------------------------------------------------------

export async function fetchSignatureSettings(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    return await db.nregaSignatureSetting.findMany({
      where: withGpScope({}, activeGpId),
      orderBy: { designation: "asc" },
    });
  } catch (error) {
    console.error("Error fetching signature settings:", error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Create / Update Signature Setting
// ---------------------------------------------------------------------------

export async function upsertSignatureSetting(
  data: { designation: string; name?: string; block?: string; isDefault?: boolean },
  id?: string,
  gpProfileId?: string
): Promise<{ success: boolean; message: string }> {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    if (data.isDefault) {
      await db.nregaSignatureSetting.updateMany({
        where: withGpScope(id ? { id: { not: id } } : {}, activeGpId),
        data: { isDefault: false },
      });
    }

    if (id) {
      await db.nregaSignatureSetting.update({ where: { id }, data });
    } else {
      await db.nregaSignatureSetting.create({
        data: {
          ...data,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });
    }
    return { success: true, message: "Signature setting saved" };
  } catch (error) {
    console.error("Error saving signature setting:", error);
    return { success: false, message: "Failed to save signature setting" };
  }
}

export async function deleteSignatureSetting(
  id: string
): Promise<{ success: boolean; message: string }> {
  try {
    await db.nregaSignatureSetting.delete({ where: { id } });
    return { success: true, message: "Signature setting deleted" };
  } catch (error) {
    console.error("Error deleting signature setting:", error);
    return { success: false, message: "Failed to delete signature setting" };
  }
}
