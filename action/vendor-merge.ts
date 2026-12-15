"use server";

import { revalidatePath } from "next/cache";
import { AgencyCategory, AgencyType, UserRole, type AgencyDetails } from "@prisma/client";
import * as z from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getActiveGpProfileId } from "@/lib/gp-context";

export type VendorConflictMode = "merge_missing" | "overwrite" | "skip";

export interface SourceGpOption {
  id: string;
  gpname: string;
  gpcode: string;
  blockname: string;
  vendorCount: number;
}

export interface MergeableVendorItem {
  id: string;
  name: string;
  agencyType: AgencyType;
  agencyCategory: AgencyCategory;
  proprietorName: string | null;
  mobileNumber: string | null;
  email: string | null;
  pan: string | null;
  tin: string | null;
  gst: string | null;
  contactDetails: string;
  cooperative: boolean;
  sourceGpId: string | null;
  sourceGpName: string;
  sourceGpCode: string | null;
  existingMatchId: string | null;
  matchReason: "name" | "pan" | "email" | null;
}

export interface GetOtherGpVendorsResult {
  success: boolean;
  error?: string;
  activeGp?: {
    id: string;
    gpname: string;
    gpcode: string;
  } | null;
  sourceGps: SourceGpOption[];
  vendors: MergeableVendorItem[];
}

export interface MergeVendorsResult {
  success: boolean;
  error?: string;
  message?: string;
  summary?: {
    total: number;
    created: number;
    merged: number;
    skipped: number;
  };
}

const mergeRequestSchema = z.object({
  vendorIds: z.array(z.string().min(1)).min(1, "Select at least one vendor to merge"),
  conflictMode: z.enum(["merge_missing", "overwrite", "skip"]).default("merge_missing"),
});

const UNASSIGNED_GP_KEY = "__UNASSIGNED__";

function normalizeName(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

function normalizePan(value?: string | null): string | null {
  const cleaned = (value ?? "").trim().toUpperCase();
  return cleaned || null;
}

function normalizeEmail(value?: string | null): string | null {
  const cleaned = (value ?? "").trim().toLowerCase();
  return cleaned || null;
}

function hasText(value?: string | null): value is string {
  return Boolean(value && value.trim().length > 0);
}

async function ensureAdminAccess() {
  const user = await currentUser();
  if (!user || (user.role !== UserRole.admin && user.role !== UserRole.superadmin)) {
    return null;
  }
  return user;
}

function buildTargetLookup(targetVendors: AgencyDetails[]) {
  const byName = new Map<string, AgencyDetails>();
  const byPan = new Map<string, AgencyDetails>();
  const byEmail = new Map<string, AgencyDetails>();

  const register = (vendor: AgencyDetails) => {
    const nameKey = normalizeName(vendor.name);
    if (nameKey && (!byName.has(nameKey) || byName.get(nameKey)!.id === vendor.id)) {
      byName.set(nameKey, vendor);
    }
    const panKey = normalizePan(vendor.pan);
    if (panKey && (!byPan.has(panKey) || byPan.get(panKey)!.id === vendor.id)) {
      byPan.set(panKey, vendor);
    }
    const emailKey = normalizeEmail(vendor.email);
    if (emailKey && (!byEmail.has(emailKey) || byEmail.get(emailKey)!.id === vendor.id)) {
      byEmail.set(emailKey, vendor);
    }
  };

  for (const vendor of targetVendors) {
    register(vendor);
  }

  const findMatch = (
    source: Pick<AgencyDetails, "name" | "pan" | "email">
  ): { vendor: AgencyDetails; reason: "name" | "pan" | "email" } | null => {
    const nameKey = normalizeName(source.name);
    if (nameKey && byName.has(nameKey)) {
      return { vendor: byName.get(nameKey)!, reason: "name" };
    }
    const panKey = normalizePan(source.pan);
    if (panKey && byPan.has(panKey)) {
      return { vendor: byPan.get(panKey)!, reason: "pan" };
    }
    const emailKey = normalizeEmail(source.email);
    if (emailKey && byEmail.has(emailKey)) {
      return { vendor: byEmail.get(emailKey)!, reason: "email" };
    }
    return null;
  };

  return { byName, register, findMatch };
}

export async function getOtherGpVendorsForMerge(): Promise<GetOtherGpVendorsResult> {
  try {
    const user = await ensureAdminAccess();
    if (!user) {
      return {
        success: false,
        error: "Unauthorized. Only admins can merge vendors.",
        sourceGps: [],
        vendors: [],
      };
    }

    const activeGpId = await getActiveGpProfileId();
    if (!activeGpId) {
      return {
        success: false,
        error: "No active Gram Panchayat selected. Please switch to a target GP first.",
        activeGp: null,
        sourceGps: [],
        vendors: [],
      };
    }

    const [activeGp, otherGps, sourceVendorsRaw, targetVendors] = await Promise.all([
      db.gPProfile.findUnique({
        where: { id: activeGpId },
        select: { id: true, gpname: true, gpcode: true },
      }),
      db.gPProfile.findMany({
        where: { id: { not: activeGpId } },
        select: { id: true, gpname: true, gpcode: true, blockname: true },
        orderBy: { gpname: "asc" },
      }),
      db.agencyDetails.findMany({
        where: {
          OR: [{ gpProfileId: { not: activeGpId } }, { gpProfileId: null }],
        },
        include: {
          gpProfile: {
            select: { id: true, gpname: true, gpcode: true },
          },
        },
        orderBy: { name: "asc" },
      }),
      db.agencyDetails.findMany({
        where: { gpProfileId: activeGpId },
      }),
    ]);

    const lookup = buildTargetLookup(targetVendors);
    const countsByGp = new Map<string, number>();

    const vendors: MergeableVendorItem[] = sourceVendorsRaw.map((vendor) => {
      const gpKey = vendor.gpProfileId ?? UNASSIGNED_GP_KEY;
      countsByGp.set(gpKey, (countsByGp.get(gpKey) ?? 0) + 1);

      const match = lookup.findMatch(vendor);
      return {
        id: vendor.id,
        name: vendor.name,
        agencyType: vendor.agencyType,
        agencyCategory: vendor.agencyCategory,
        proprietorName: vendor.proprietorName,
        mobileNumber: vendor.mobileNumber,
        email: vendor.email,
        pan: vendor.pan,
        tin: vendor.tin,
        gst: vendor.gst,
        contactDetails: vendor.contactDetails,
        cooperative: vendor.cooperative,
        sourceGpId: vendor.gpProfileId ?? null,
        sourceGpName: vendor.gpProfile?.gpname ?? "Unassigned / Legacy",
        sourceGpCode: vendor.gpProfile?.gpcode ?? null,
        existingMatchId: match?.vendor.id ?? null,
        matchReason: match?.reason ?? null,
      };
    });

    const sourceGps: SourceGpOption[] = otherGps
      .map((gp) => ({
        id: gp.id,
        gpname: gp.gpname,
        gpcode: gp.gpcode,
        blockname: gp.blockname,
        vendorCount: countsByGp.get(gp.id) ?? 0,
      }))
      .filter((gp) => gp.vendorCount > 0);

    const unassignedCount = countsByGp.get(UNASSIGNED_GP_KEY) ?? 0;
    if (unassignedCount > 0) {
      sourceGps.push({
        id: UNASSIGNED_GP_KEY,
        gpname: "Unassigned / Legacy Vendors",
        gpcode: "LEGACY",
        blockname: "",
        vendorCount: unassignedCount,
      });
    }

    return {
      success: true,
      activeGp,
      sourceGps,
      vendors,
    };
  } catch (error) {
    console.error("Failed to fetch vendors from other GPs:", error);
    return {
      success: false,
      error: "Failed to load vendors from other Gram Panchayats.",
      sourceGps: [],
      vendors: [],
    };
  }
}

export async function mergeVendorsFromOtherGp(
  input: z.infer<typeof mergeRequestSchema>
): Promise<MergeVendorsResult> {
  try {
    const user = await ensureAdminAccess();
    if (!user) {
      return { success: false, error: "Unauthorized. Only admins can merge vendors." };
    }

    const parsed = mergeRequestSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid merge request.",
      };
    }

    const activeGpId = await getActiveGpProfileId();
    if (!activeGpId) {
      return {
        success: false,
        error: "No active Gram Panchayat selected. Please switch to a target GP first.",
      };
    }

    const uniqueVendorIds = Array.from(new Set(parsed.data.vendorIds));
    const { conflictMode } = parsed.data;

    const [sourceVendors, targetVendors] = await Promise.all([
      db.agencyDetails.findMany({
        where: {
          id: { in: uniqueVendorIds },
          OR: [{ gpProfileId: { not: activeGpId } }, { gpProfileId: null }],
        },
      }),
      db.agencyDetails.findMany({
        where: { gpProfileId: activeGpId },
      }),
    ]);

    if (sourceVendors.length === 0) {
      return {
        success: false,
        error: "No eligible vendors from other Gram Panchayats were found.",
      };
    }

    const lookup = buildTargetLookup(targetVendors);
    let created = 0;
    let merged = 0;
    let skipped = 0;

    for (const source of sourceVendors) {
      const match = lookup.findMatch(source);

      if (!match) {
        const createdVendor = await db.agencyDetails.create({
          data: {
            name: source.name.trim(),
            agencyType: source.agencyType,
            agencyCategory: source.agencyCategory,
            proprietorName: source.proprietorName,
            mobileNumber: source.mobileNumber,
            email: source.email,
            pan: source.pan,
            tin: source.tin,
            gst: source.gst,
            contactDetails: source.contactDetails,
            cooperative: source.cooperative,
            gpProfileId: activeGpId,
          },
        });
        lookup.register(createdVendor);
        created++;
        continue;
      }

      const existing = match.vendor;
      if (conflictMode === "skip") {
        skipped++;
        continue;
      }

      if (conflictMode === "merge_missing") {
        const patch: Partial<AgencyDetails> = {};

        if (!hasText(existing.mobileNumber) && hasText(source.mobileNumber)) {
          patch.mobileNumber = source.mobileNumber;
        }
        if (!hasText(existing.email) && hasText(source.email)) {
          patch.email = source.email;
        }
        if (!hasText(existing.pan) && hasText(source.pan)) {
          patch.pan = source.pan;
        }
        if (!hasText(existing.tin) && hasText(source.tin)) {
          patch.tin = source.tin;
        }
        if (!hasText(existing.gst) && hasText(source.gst)) {
          patch.gst = source.gst;
        }
        if (!hasText(existing.proprietorName) && hasText(source.proprietorName)) {
          patch.proprietorName = source.proprietorName;
        }
        if (!hasText(existing.contactDetails) && hasText(source.contactDetails)) {
          patch.contactDetails = source.contactDetails;
        }
        if (
          existing.agencyCategory === AgencyCategory.OTHER &&
          source.agencyCategory !== AgencyCategory.OTHER
        ) {
          patch.agencyCategory = source.agencyCategory;
        }
        if (!existing.cooperative && source.cooperative) {
          patch.cooperative = true;
        }

        if (Object.keys(patch).length === 0) {
          skipped++;
          continue;
        }

        const updated = await db.agencyDetails.update({
          where: { id: existing.id },
          data: patch,
        });
        lookup.register(updated);
        merged++;
        continue;
      }

      // conflictMode === "overwrite"
      const normalizedSourceName = normalizeName(source.name);
      const nameOwner = normalizedSourceName ? lookup.byName.get(normalizedSourceName) : undefined;
      const canUpdateName = !nameOwner || nameOwner.id === existing.id;

      const updated = await db.agencyDetails.update({
        where: { id: existing.id },
        data: {
          ...(canUpdateName ? { name: source.name.trim() } : {}),
          agencyType: source.agencyType,
          agencyCategory: source.agencyCategory,
          proprietorName: source.proprietorName,
          mobileNumber: source.mobileNumber,
          email: source.email,
          pan: source.pan,
          tin: source.tin,
          gst: source.gst,
          contactDetails: source.contactDetails,
          cooperative: source.cooperative,
        },
      });
      lookup.register(updated);
      merged++;
    }

    revalidatePath("/admindashboard/manage-vendor/view");
    revalidatePath("/admindashboard/manage-vendor/registration");

    return {
      success: true,
      message: `Merge complete: ${created} added, ${merged} updated, ${skipped} skipped.`,
      summary: {
        total: sourceVendors.length,
        created,
        merged,
        skipped,
      },
    };
  } catch (error) {
    console.error("Failed to merge vendors from other GP:", error);
    return {
      success: false,
      error: "Failed to merge selected vendors. Please try again.",
    };
  }
}
