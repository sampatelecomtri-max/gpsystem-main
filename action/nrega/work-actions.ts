"use server";

import { db } from "@/lib/db";
import { nregaWorkSchema } from "@/schema/nrega";
import type { NregaWork, NregaWorkStatus, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { getActiveGPProfile, getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface NregaWorkWithCerts extends NregaWork {
  certificates: {
    id: string;
    certificateNumber: number;
    certificateName: string;
    status: string;
  }[];
  _count?: {
    verifications: number;
  };
}

interface FetchNregaWorksResult {
  works: NregaWorkWithCerts[];
  totalCount: number;
  hasMore: boolean;
}

interface WorkStats {
  total: number;
  draft: number;
  approved: number;
  ongoing: number;
  completed: number;
  certificatesGenerated: number;
  certificatesPending: number;
}

// ---------------------------------------------------------------------------
// Generate Work ID
// ---------------------------------------------------------------------------

async function generateWorkId(
  financialYear: string,
  gpProfileId?: string | null
): Promise<string> {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  const gpInfo = await getActiveGPProfile(activeGpId);
  const gpPrefix = (gpInfo.gpshortname || gpInfo.gpcode || "").trim().replace(/[^A-Za-z0-9_-]/g, "");
  const fy = financialYear.replace(/\D/g, "").slice(-4) || "2526";
  const prefix = gpPrefix ? `NREGA-${gpPrefix}-${fy}-` : `NREGA-${fy}-`;
  const existing = await db.nregaWork.findMany({
    where: withGpScope({ workId: { startsWith: prefix } }, activeGpId),
    select: { workId: true },
  });

  let maxSerial = 0;
  for (const row of existing) {
    const suffix = row.workId.slice(prefix.length);
    const num = Number.parseInt(suffix, 10);
    if (Number.isFinite(num) && num > maxSerial) {
      maxSerial = num;
    }
  }

  const serial = String(maxSerial + 1).padStart(3, "0");
  return `${prefix}${serial}`;
}

// ---------------------------------------------------------------------------
// Create Work
// ---------------------------------------------------------------------------

export async function createNregaWork(
  data: z.infer<typeof nregaWorkSchema>
): Promise<{ success: boolean; message: string; workId?: string }> {
  try {
    const validated = nregaWorkSchema.parse(data);
    const activeGpId = await getActiveGpProfileId(validated.gpProfileId);
    const workId = await generateWorkId(validated.financialYear, activeGpId);

    // Clean date fields
    const cleanData = {
      ...validated,
      workId,
      ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      gramSabhaApprovalDate: validated.gramSabhaApprovalDate || undefined,
      adminApprovalDate: validated.adminApprovalDate || undefined,
      technicalSanctionDate: validated.technicalSanctionDate || undefined,
      dprDate: validated.dprDate || undefined,
      nocDate: validated.nocDate || undefined,
    };

    // Atomic: create work + audit log in one transaction
    const work = await db.$transaction(async (tx) => {
      const created = await tx.nregaWork.create({ data: cleanData });
      await tx.nregaAuditLog.create({
        data: {
          action: "WORK_CREATED",
          workId: created.id,
          details: `Work ${workId} - ${validated.workName} created`,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });
      return created;
    });

    revalidatePath("/employeedashboard/nrega", "layout");
    return { success: true, message: "Work created successfully", workId: work.id };
  } catch (error) {
    console.error("Error creating NREGA work:", error);
    return { success: false, message: "Failed to create work" };
  }
}

// ---------------------------------------------------------------------------
// Update Work
// ---------------------------------------------------------------------------

export async function updateNregaWork(
  id: string,
  data: z.infer<typeof nregaWorkSchema>
): Promise<{ success: boolean; message: string }> {
  try {
    const validated = nregaWorkSchema.parse(data);

    const cleanData = {
      ...validated,
      gramSabhaApprovalDate: validated.gramSabhaApprovalDate ?? null,
      adminApprovalDate: validated.adminApprovalDate ?? null,
      technicalSanctionDate: validated.technicalSanctionDate ?? null,
      dprDate: validated.dprDate ?? null,
      nocDate: validated.nocDate ?? null,
    };

    // Atomic: update work + audit log in one transaction
    await db.$transaction([
      db.nregaWork.update({ where: { id }, data: cleanData }),
      db.nregaAuditLog.create({
        data: {
          action: "WORK_EDITED",
          workId: id,
          details: `Work updated: ${validated.workName}`,
        },
      }),
    ]);

    revalidatePath("/employeedashboard/nrega", "layout");
    return { success: true, message: "Work updated successfully" };
  } catch (error) {
    console.error("Error updating NREGA work:", error);
    return { success: false, message: "Failed to update work" };
  }
}

// ---------------------------------------------------------------------------
// Delete Work
// ---------------------------------------------------------------------------

export async function deleteNregaWork(
  id: string
): Promise<{ success: boolean; message: string }> {
  try {
    await db.nregaWork.delete({ where: { id } });
    revalidatePath("/employeedashboard/nrega", "layout");
    return { success: true, message: "Work deleted successfully" };
  } catch (error) {
    console.error("Error deleting NREGA work:", error);
    return { success: false, message: "Failed to delete work" };
  }
}

// ---------------------------------------------------------------------------
// Fetch Works (paginated, with search/filter)
// ---------------------------------------------------------------------------

export async function fetchNregaWorks(
  page = 1,
  pageSize = 20,
  searchTerm = "",
  financialYear = "",
  workStatus = "",
  gramSansad = "",
  gpProfileId?: string,
): Promise<FetchNregaWorksResult> {
  try {
    const skip = (page - 1) * pageSize;
    const activeGpId = await getActiveGpProfileId(gpProfileId);

    const whereConditions: Prisma.NregaWorkWhereInput[] = [];
    if (activeGpId) {
      whereConditions.push({ gpProfileId: activeGpId });
    }

    if (searchTerm) {
      whereConditions.push({
        OR: [
          { workName: { contains: searchTerm, mode: "insensitive" } },
          { workId: { contains: searchTerm, mode: "insensitive" } },
          { gramPanchayat: { contains: searchTerm, mode: "insensitive" } },
          { masterCategory: { contains: searchTerm, mode: "insensitive" } },
        ],
      });
    }

    if (financialYear && financialYear !== "all") {
      whereConditions.push({ financialYear });
    }

    if (workStatus && workStatus !== "all") {
      whereConditions.push({ workStatus: workStatus as NregaWorkStatus });
    }

    if (gramSansad && gramSansad !== "all") {
      whereConditions.push({ gramSansadName: gramSansad });
    }

    const where: Prisma.NregaWorkWhereInput =
      whereConditions.length > 0 ? { AND: whereConditions } : {};

    const [works, totalCount] = await Promise.all([
      db.nregaWork.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip,
        take: pageSize,
        include: {
          certificates: {
            select: {
              id: true,
              certificateNumber: true,
              certificateName: true,
              status: true,
            },
          },
          _count: {
            select: { verifications: true },
          },
        },
      }),
      db.nregaWork.count({ where }),
    ]);

    return {
      works: works as NregaWorkWithCerts[],
      totalCount,
      hasMore: totalCount > skip + works.length,
    };
  } catch (error) {
    console.error("Error fetching NREGA works:", error);
    throw new Error("Failed to fetch works");
  }
}

// ---------------------------------------------------------------------------
// Fetch Single Work
// ---------------------------------------------------------------------------

export async function fetchNregaWorkById(id: string) {
  try {
    const work = await db.nregaWork.findUnique({
      where: { id },
      include: {
        certificates: true,
        verifications: true,
      },
    });
    return work;
  } catch (error) {
    console.error("Error fetching NREGA work:", error);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Get Dashboard Stats
// ---------------------------------------------------------------------------

export async function getNregaDashboardStats(gpProfileId?: string): Promise<WorkStats> {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const [total, draft, approved, ongoing, completed] = await Promise.all([
      db.nregaWork.count({ where: withGpScope({}, activeGpId) }),
      db.nregaWork.count({ where: withGpScope({ workStatus: "DRAFT" }, activeGpId) }),
      db.nregaWork.count({ where: withGpScope({ workStatus: "APPROVED" }, activeGpId) }),
      db.nregaWork.count({ where: withGpScope({ workStatus: "ONGOING" }, activeGpId) }),
      db.nregaWork.count({ where: withGpScope({ workStatus: "COMPLETED" }, activeGpId) }),
    ]);

    const [certificatesGenerated, certificatesPending] = await Promise.all([
      db.nregaCertificate.count({
        where: withGpScope({ status: { in: ["COMPLETED", "PRINTED"] } }, activeGpId),
      }),
      db.nregaCertificate.count({
        where: withGpScope({ status: "DRAFT" }, activeGpId),
      }),
    ]);

    return {
      total,
      draft,
      approved,
      ongoing,
      completed,
      certificatesGenerated,
      certificatesPending,
    };
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    return {
      total: 0,
      draft: 0,
      approved: 0,
      ongoing: 0,
      completed: 0,
      certificatesGenerated: 0,
      certificatesPending: 0,
    };
  }
}

// ---------------------------------------------------------------------------
// Duplicate Work
// ---------------------------------------------------------------------------

export async function duplicateNregaWork(
  id: string
): Promise<{ success: boolean; message: string; newWorkId?: string }> {
  try {
    const original = await db.nregaWork.findUnique({ where: { id } });
    if (!original) return { success: false, message: "Work not found" };

    const newWorkId = await generateWorkId(original.financialYear, original.gpProfileId);

    const {
      id: _id,
      workId: _workId,
      createdAt: _createdAt,
      updatedAt: _updatedAt,
      ...workData
    } = original;

    // Atomic: create duplicated work + audit log in one transaction
    const newWork = await db.$transaction(async (tx) => {
      const created = await tx.nregaWork.create({
        data: {
          ...workData,
          workId: newWorkId,
          workStatus: "DRAFT",
          remarks: `Duplicated from ${original.workId}`,
        },
      });
      await tx.nregaAuditLog.create({
        data: {
          action: "WORK_DUPLICATED",
          workId: created.id,
          details: `Duplicated from ${original.workId}`,
          ...(original.gpProfileId ? { gpProfileId: original.gpProfileId } : {}),
        },
      });
      return created;
    });

    revalidatePath("/employeedashboard/nrega", "layout");
    return {
      success: true,
      message: "Work duplicated successfully",
      newWorkId: newWork.id,
    };
  } catch (error) {
    console.error("Error duplicating NREGA work:", error);
    return { success: false, message: "Failed to duplicate work" };
  }
}

// ---------------------------------------------------------------------------
// Fetch Financial Years
// ---------------------------------------------------------------------------

export async function fetchNregaFinancialYears(gpProfileId?: string): Promise<string[]> {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const result = await db.nregaWork.findMany({
      where: withGpScope({}, activeGpId),
      select: { financialYear: true },
      distinct: ["financialYear"],
      orderBy: { financialYear: "desc" },
    });
    return result.map((r) => r.financialYear).filter(Boolean);
  } catch (error) {
    console.error("Error fetching financial years:", error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Fetch Gram Sansads (distinct non-null values for filter dropdown)
// ---------------------------------------------------------------------------

export async function fetchNregaGramSansads(gpProfileId?: string): Promise<string[]> {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const result = await db.nregaWork.findMany({
      select: { gramSansadName: true },
      distinct: ["gramSansadName"],
      where: withGpScope({ gramSansadName: { not: null, notIn: [""] } }, activeGpId),
      orderBy: { gramSansadName: "asc" },
    });
    return result.map((r) => r.gramSansadName!).filter(Boolean);
  } catch (error) {
    console.error("Error fetching gram sansads:", error);
    return [];
  }
}
