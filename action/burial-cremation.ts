"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { getActiveGPProfile, getActiveGpProfileId } from "@/lib/gp-context";
import {
  getBurialCremationPermissions,
  maskAadhaarNumber,
  type BurialCremationPermissions,
  type SessionActor,
} from "@/lib/burial-cremation-auth";
import {
  ApprovalActionSchema,
  CancelCertificateSchema,
  DeceasedRegistrationSchema,
  DisposalPlaceSchema,
  EditIssuedCertificateSchema,
  IssueCertificateSchema,
  ReissueCertificateSchema,
  type DeceasedRegistrationFormData,
  type DisposalPlaceFormData,
} from "@/schema/burial-cremation";
import {
  gpaddress as DEFAULT_GP_ADDRESS,
  gpcode as DEFAULT_GP_CODE,
  gpname as DEFAULT_GP_NAME,
  gpnameinshort as DEFAULT_GP_SHORT_NAME,
  nameinprodhan as DEFAULT_PRADHAN_LABEL,
} from "@/constants/gpinfor";
import type {
  BurialCremationApplicationStatus,
  BurialCremationCertificateType,
  DisposalPlaceType,
  IssuedCertificateStatus,
} from "@prisma/client";

export type ActionResponse<T = unknown> = {
  success: boolean;
  data?: T;
  message: string;
  errors?: Record<string, string>;
};

async function getSessionActor(): Promise<{
  actor: SessionActor | null;
  permissions: BurialCremationPermissions;
}> {
  const session = await auth();
  const sessionUser = session?.user;
  if (!sessionUser?.id) {
    return {
      actor: null,
      permissions: getBurialCremationPermissions(null),
    };
  }

  const dbUser = await db.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      designation: true,
      gpProfileId: true,
    },
  });

  const activeGpId = await getActiveGpProfileId(
    sessionUser.role === "superadmin"
      ? sessionUser.activeGpProfileId ?? dbUser?.gpProfileId ?? null
      : dbUser?.gpProfileId ?? sessionUser.gpProfileId ?? null
  );

  const actor: SessionActor = dbUser
    ? { ...dbUser, gpProfileId: activeGpId }
    : {
        id: sessionUser.id,
        name: sessionUser.name,
        email: sessionUser.email,
        role: sessionUser.role,
        gpProfileId: activeGpId,
      };

  return {
    actor,
    permissions: getBurialCremationPermissions(actor),
  };
}

export async function getCurrentBurialCremationContext(): Promise<
  ActionResponse<{
    user: SessionActor | null;
    permissions: BurialCremationPermissions;
    gpProfile: {
      gpname: string;
      gpaddress: string;
      gpcode: string;
      gpshortname: string;
      nameinprodhan: string;
      blockname: string;
    };
  }>
> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const gp = await getActiveGPProfile(actor.gpProfileId ?? null);
    const gpProfile = {
      gpname: gp.gpname,
      gpaddress: gp.gpaddress,
      gpcode: gp.gpcode,
      gpshortname: gp.gpnameinshort,
      nameinprodhan: gp.nameinprodhan,
      blockname: gp.blockname,
    };

    return {
      success: true,
      data: { user: actor, permissions, gpProfile },
      message: "Context loaded",
    };
  } catch (error) {
    console.error("getCurrentBurialCremationContext error:", error);
    return { success: false, message: "Failed to load module context" };
  }
}

async function writeAuditLog(params: {
  action: string;
  entityType: "DisposalPlace" | "DeceasedRegistration" | "BurialCremationCertificate";
  entityId: string;
  registrationId?: string | null;
  referenceNo?: string | null;
  details: string;
  metadata?: Record<string, unknown>;
  actor: SessionActor;
  roleLabel: string;
}) {
  try {
    await db.burialCremationAuditLog.create({
      data: {
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        registrationId: params.registrationId ?? null,
        referenceNo: params.referenceNo ?? null,
        details: params.details,
        metadata: params.metadata ? (params.metadata as object) : undefined,
        performedById: params.actor.id ?? null,
        performedByName: params.actor.name || params.actor.email || "System User",
        performedByRole: params.roleLabel,
        ...(params.actor.gpProfileId ? { gpProfileId: params.actor.gpProfileId } : {}),
      },
    });
  } catch (err) {
    console.error("Failed to write BurialCremationAuditLog:", err);
  }
}

function revalidateModulePaths() {
  revalidatePath("/admindashboard/burial-cremation");
  revalidatePath("/admindashboard/burial-cremation/places");
  revalidatePath("/admindashboard/burial-cremation/register");
  revalidatePath("/admindashboard/burial-cremation/reports");
  revalidatePath("/admindashboard/burial-cremation/audit-logs");
  revalidatePath("/employeedashboard/burial-cremation");
  revalidatePath("/employeedashboard/burial-cremation/register");
  revalidatePath("/employeedashboard/burial-cremation/reports");
}

function normalizePlaceKey(
  placeType: DisposalPlaceType,
  placeName: string,
  villageOrMouza: string,
  gpProfileId?: string | null
): string {
  const gpPrefix = gpProfileId ? `${gpProfileId}::` : "";
  return `${gpPrefix}${placeType}::${placeName.trim().toLowerCase().replace(/\s+/g, " ")}::${villageOrMouza.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

async function nextSequenceNumber(key: string, gpProfileId?: string | null): Promise<number> {
  const counter = await db.burialCremationCounter.upsert({
    where: { key },
    update: { seq: { increment: 1 } },
    create: { key, seq: 1, ...(gpProfileId ? { gpProfileId } : {}) },
  });
  return counter.seq;
}

async function generateUniqueRegistrationNo(gpProfileId?: string | null): Promise<string> {
  const year = new Date().getFullYear();
  const gp = await getActiveGPProfile(gpProfileId ?? null);
  const gpCode = (gp.gpcode || DEFAULT_GP_CODE).toUpperCase();

  for (let attempt = 0; attempt < 25; attempt++) {
    const seq = await nextSequenceNumber(`${gpCode}:REG-${year}`, gp.id ?? gpProfileId ?? null);
    const candidate = `${gpCode}/BC/${year}/${String(seq).padStart(4, "0")}`;
    const exists = await db.deceasedRegistration.findUnique({
      where: { registrationNo: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  return `${gpCode}/BC/${year}/${Date.now().toString().slice(-6)}`;
}

async function generateUniqueCertificateNo(
  certificateType: BurialCremationCertificateType,
  gpProfileId?: string | null
): Promise<string> {
  const year = new Date().getFullYear();
  const gp = await getActiveGPProfile(gpProfileId ?? null);
  const gpCode = (gp.gpcode || DEFAULT_GP_CODE).toUpperCase();
  const typePrefix = certificateType === "CREMATION" ? "CRM" : "BUR";

  for (let attempt = 0; attempt < 25; attempt++) {
    const seq = await nextSequenceNumber(`${gpCode}:${typePrefix}-${year}`, gp.id ?? gpProfileId ?? null);
    const candidate = `${gpCode}/${typePrefix}/${year}/${String(seq).padStart(4, "0")}`;
    const exists = await db.burialCremationCertificate.findUnique({
      where: { certificateNo: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  return `${gpCode}/${typePrefix}/${year}/${Date.now().toString().slice(-6)}`;
}

async function generateUniqueVerificationCode(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 15; attempt++) {
    const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
    const candidate = `BCV-${year}-${randomHex}`;
    const exists = await db.burialCremationCertificate.findUnique({
      where: { verificationCode: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  return `BCV-${year}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function formatAgeDisplay(age: number, unit?: string | null): string {
  const normalizedUnit = (unit || "YEARS").toUpperCase();
  if (normalizedUnit === "MONTHS") {
    return `${age} ${age === 1 ? "Month" : "Months"}`;
  }
  if (normalizedUnit === "DAYS") {
    return `${age} ${age === 1 ? "Day" : "Days"}`;
  }
  return `${age} ${age === 1 ? "Year" : "Years"}`;
}

// =========================================================================
// 1. SAMSAN & KABARSTHAN MASTER MANAGEMENT
// =========================================================================

export async function getDisposalPlaces(filters?: {
  search?: string;
  placeType?: "ALL" | DisposalPlaceType;
  village?: string;
  status?: "ALL" | "ACTIVE" | "INACTIVE";
}) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const where: Record<string, unknown> = {
      ...(actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {}),
    };
    if (filters?.placeType && filters.placeType !== "ALL") {
      where.placeType = filters.placeType;
    }
    if (filters?.status === "ACTIVE") {
      where.isActive = true;
    } else if (filters?.status === "INACTIVE") {
      where.isActive = false;
    }
    if (filters?.village && filters.village !== "ALL") {
      where.villageOrMouza = { equals: filters.village, mode: "insensitive" };
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { placeName: { contains: q, mode: "insensitive" } },
        { villageOrMouza: { contains: q, mode: "insensitive" } },
        { gramSansad: { contains: q, mode: "insensitive" } },
        { address: { contains: q, mode: "insensitive" } },
        { landmark: { contains: q, mode: "insensitive" } },
      ];
    }

    const places = await db.disposalPlace.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { placeName: "asc" }],
      include: {
        _count: {
          select: { registrations: true },
        },
      },
    });

    return {
      success: true,
      data: places,
      message: "Disposal places retrieved",
    };
  } catch (error) {
    console.error("getDisposalPlaces error:", error);
    return { success: false, message: "Failed to load Samsan & Kabarsthan places" };
  }
}

export async function getActiveDisposalPlaces(placeType?: DisposalPlaceType) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const places = await db.disposalPlace.findMany({
      where: {
        isActive: true,
        ...(actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {}),
        ...(placeType ? { placeType } : {}),
      },
      orderBy: { placeName: "asc" },
    });

    return {
      success: true,
      data: places,
      message: "Active places loaded",
    };
  } catch (error) {
    console.error("getActiveDisposalPlaces error:", error);
    return { success: false, message: "Failed to fetch active locations" };
  }
}

export async function createDisposalPlace(
  formData: DisposalPlaceFormData
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canManageMasters) {
      return {
        success: false,
        message: "Only Administrators can add Samsan or Kabarsthan master records",
      };
    }

    const parsed = DisposalPlaceSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.errors.forEach((e) => {
        const key = e.path[0]?.toString() || "form";
        fieldErrors[key] = e.message;
      });
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Invalid input",
        errors: fieldErrors,
      };
    }

    const effectiveGpId = parsed.data.gpProfileId ?? actor.gpProfileId ?? null;
    const normalizedKey = normalizePlaceKey(
      parsed.data.placeType,
      parsed.data.placeName,
      parsed.data.villageOrMouza,
      effectiveGpId
    );

    const existing = await db.disposalPlace.findUnique({
      where: { normalizedKey },
    });

    if (existing) {
      return {
        success: false,
        message: `A ${parsed.data.placeType === "SAMSAN" ? "Samsan" : "Kabarsthan"} named "${parsed.data.placeName}" already exists in "${parsed.data.villageOrMouza}". Duplicate entries are not allowed.`,
        errors: { placeName: "Duplicate location in this village/mouza" },
      };
    }

    const created = await db.disposalPlace.create({
      data: {
        ...(effectiveGpId ? { gpProfileId: effectiveGpId } : {}),
        placeName: parsed.data.placeName,
        placeType: parsed.data.placeType,
        villageOrMouza: parsed.data.villageOrMouza,
        gramSansad: parsed.data.gramSansad,
        address: parsed.data.address,
        landmark: parsed.data.landmark || null,
        isActive: parsed.data.isActive,
        remarks: parsed.data.remarks || null,
        normalizedKey,
        createdById: actor.id ?? null,
        updatedById: actor.id ?? null,
      },
    });

    await writeAuditLog({
      action: "MASTER_CREATED",
      entityType: "DisposalPlace",
      entityId: created.id,
      referenceNo: `${created.placeType}:${created.placeName}`,
      details: `Created ${created.placeType === "SAMSAN" ? "Samsan" : "Kabarsthan"} "${created.placeName}" at ${created.villageOrMouza} (${created.gramSansad})`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: created,
      message: `${created.placeType === "SAMSAN" ? "Samsan" : "Kabarsthan"} added successfully`,
    };
  } catch (error) {
    console.error("createDisposalPlace error:", error);
    return { success: false, message: "Failed to create location" };
  }
}

export async function updateDisposalPlace(
  id: string,
  formData: DisposalPlaceFormData
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canManageMasters) {
      return {
        success: false,
        message: "Only Administrators can modify Samsan or Kabarsthan records",
      };
    }

    const existingPlace = await db.disposalPlace.findUnique({ where: { id } });
    if (!existingPlace) {
      return { success: false, message: "Location record not found" };
    }

    const parsed = DisposalPlaceSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Validation failed",
      };
    }

    const data = parsed.data;
    const effectiveGpId = existingPlace.gpProfileId ?? actor.gpProfileId ?? null;
    const normalizedKey = normalizePlaceKey(
      data.placeType,
      data.placeName,
      data.villageOrMouza,
      effectiveGpId
    );

    const duplicate = await db.disposalPlace.findFirst({
      where: {
        normalizedKey,
        id: { not: id },
      },
    });

    if (duplicate) {
      return {
        success: false,
        message: `Another ${data.placeType === "SAMSAN" ? "Samsan" : "Kabarsthan"} named "${data.placeName}" already exists in "${data.villageOrMouza}".`,
      };
    }

    const updated = await db.disposalPlace.update({
      where: { id },
      data: {
        placeName: data.placeName,
        placeType: data.placeType,
        villageOrMouza: data.villageOrMouza,
        gramSansad: data.gramSansad,
        address: data.address,
        landmark: data.landmark || null,
        isActive: data.isActive,
        remarks: data.remarks || null,
        normalizedKey,
        updatedById: actor.id ?? null,
      },
    });

    await writeAuditLog({
      action: "MASTER_UPDATED",
      entityType: "DisposalPlace",
      entityId: updated.id,
      referenceNo: `${updated.placeType}:${updated.placeName}`,
      details: `Updated ${updated.placeType === "SAMSAN" ? "Samsan" : "Kabarsthan"} "${updated.placeName}" (${updated.villageOrMouza})`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: updated,
      message: "Location updated successfully",
    };
  } catch (error) {
    console.error("updateDisposalPlace error:", error);
    return { success: false, message: "Failed to update location" };
  }
}

export async function toggleDisposalPlaceStatus(
  id: string
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canManageMasters) {
      return {
        success: false,
        message: "Only Administrators can activate or deactivate locations",
      };
    }

    const place = await db.disposalPlace.findUnique({ where: { id } });
    if (!place) {
      return { success: false, message: "Location record not found" };
    }

    const nextActive = !place.isActive;
    const updated = await db.disposalPlace.update({
      where: { id },
      data: {
        isActive: nextActive,
        updatedById: actor.id ?? null,
      },
    });

    await writeAuditLog({
      action: nextActive ? "MASTER_ACTIVATED" : "MASTER_DEACTIVATED",
      entityType: "DisposalPlace",
      entityId: updated.id,
      referenceNo: `${updated.placeType}:${updated.placeName}`,
      details: `${nextActive ? "Activated" : "Deactivated"} ${updated.placeType === "SAMSAN" ? "Samsan" : "Kabarsthan"} "${updated.placeName}" (historical records preserved)`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: updated,
      message: `Location ${nextActive ? "activated" : "deactivated"} successfully`,
    };
  } catch (error) {
    console.error("toggleDisposalPlaceStatus error:", error);
    return { success: false, message: "Failed to update location status" };
  }
}

// =========================================================================
// 2. DECEASED PERSON REGISTRATION
// =========================================================================

function sanitizeRegistrationForRole<
  T extends { aadhaarNumber?: string | null },
>(record: T, _canViewAadhaar: boolean): T & { hasAadhaar: boolean } {
  const hasAadhaar = Boolean(record.aadhaarNumber);
  return {
    ...record,
    aadhaarNumber: record.aadhaarNumber
      ? maskAadhaarNumber(record.aadhaarNumber)
      : null,
    hasAadhaar,
  };
}

export async function createDeceasedRegistration(
  formData: DeceasedRegistrationFormData
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canRegister) {
      return {
        success: false,
        message: "You do not have permission to register deceased person records",
      };
    }

    const parsed = DeceasedRegistrationSchema.safeParse(formData);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.errors.forEach((e) => {
        const key = e.path[0]?.toString() || "form";
        fieldErrors[key] = e.message;
      });
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Validation failed",
        errors: fieldErrors,
      };
    }

    const data = parsed.data;

    // Business Rule 4: Only active Samsan/Kabarsthan locations allowed
    const place = await db.disposalPlace.findUnique({
      where: { id: data.disposalPlaceId },
    });

    if (!place) {
      return {
        success: false,
        message: "Selected Samsan / Kabarsthan location does not exist",
        errors: { disposalPlaceId: "Invalid location selected" },
      };
    }

    if (!place.isActive) {
      return {
        success: false,
        message: `"${place.placeName}" is currently inactive. Only active locations can be selected for new registrations.`,
        errors: { disposalPlaceId: "Selected location is inactive" },
      };
    }

    // Business Rule 3: Certificate / Place Type automatically corresponds to selected place type
    const derivedPlaceType: BurialCremationCertificateType =
      place.placeType === "SAMSAN" ? "CREMATION" : "BURIAL";

    const effectiveGpId = data.gpProfileId ?? place.gpProfileId ?? actor.gpProfileId ?? null;
    const registrationNo = await generateUniqueRegistrationNo(effectiveGpId);

    const created = await db.deceasedRegistration.create({
      data: {
        ...(effectiveGpId ? { gpProfileId: effectiveGpId } : {}),
        registrationNo,
        deceasedName: data.deceasedName,
        fatherOrHusbandName: data.fatherOrHusbandName,
        motherName: data.motherName || null,
        gender: data.gender,
        ageAtDeath: data.ageAtDeath,
        ageUnit: data.ageUnit,
        dateOfDeath: data.dateOfDeath,
        timeOfDeath: data.timeOfDeath || null,
        permanentAddress: data.permanentAddress,
        village: data.village,
        postOffice: data.postOffice,
        policeStation: data.policeStation,
        district: data.district,
        state: data.state,
        aadhaarNumber: data.aadhaarNumber || null,
        informantName: data.informantName,
        relationshipWithDeceased: data.relationshipWithDeceased,
        applicantMobile: data.applicantMobile,
        placeType: derivedPlaceType,
        disposalPlaceId: place.id,
        disposalPlaceNameSnapshot: place.placeName,
        disposalPlaceTypeSnapshot: place.placeType,
        dateOfDisposal: data.dateOfDisposal,
        remarks: data.remarks || null,
        supportingDocuments:
          data.supportingDocuments && data.supportingDocuments.length > 0
            ? (data.supportingDocuments as object[])
            : undefined,
        status: "PENDING",
        createdById: actor.id ?? null,
        createdByName: actor.name || actor.email || "Staff",
        updatedById: actor.id ?? null,
      },
      include: {
        disposalPlace: true,
        certificates: true,
      },
    });

    await writeAuditLog({
      action: "REGISTRATION_CREATED",
      entityType: "DeceasedRegistration",
      entityId: created.id,
      registrationId: created.id,
      referenceNo: created.registrationNo,
      details: `Registered deceased "${created.deceasedName}" (${created.registrationNo}) for ${derivedPlaceType === "CREMATION" ? "Cremation" : "Burial"} at "${place.placeName}"`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: sanitizeRegistrationForRole(created, permissions.canViewAadhaar),
      message: `Registration created successfully (Reg No: ${created.registrationNo})`,
    };
  } catch (error) {
    console.error("createDeceasedRegistration error:", error);
    return { success: false, message: "Failed to save deceased person registration" };
  }
}

export async function updateDeceasedRegistration(
  id: string,
  formData: DeceasedRegistrationFormData
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canEditPending) {
      return {
        success: false,
        message: "You do not have permission to edit registration records",
      };
    }

    const existing = await db.deceasedRegistration.findUnique({
      where: { id },
      include: { certificates: true },
    });

    if (!existing) {
      return { success: false, message: "Registration record not found" };
    }

    // Business Rule 6: Restrict editing once certificate is issued
    const hasIssuedCert = existing.certificates.some(
      (c) => c.status === "ISSUED" || c.status === "REISSUED"
    );
    if (existing.status === "ISSUED" || hasIssuedCert) {
      return {
        success: false,
        message:
          "This registration already has an issued certificate. Use the restricted Certificate Correction action (Administrator only) so changes are recorded on the certificate and audit log.",
      };
    }

    const parsed = DeceasedRegistrationSchema.safeParse(formData);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Validation failed",
      };
    }

    const data = parsed.data;
    const place = await db.disposalPlace.findUnique({
      where: { id: data.disposalPlaceId },
    });

    if (!place) {
      return { success: false, message: "Selected location not found" };
    }

    // Allow keeping the previously selected place even if later deactivated; disallow switching to an inactive new place
    if (!place.isActive && place.id !== existing.disposalPlaceId) {
      return {
        success: false,
        message: `"${place.placeName}" is inactive and cannot be newly assigned.`,
      };
    }

    const derivedPlaceType: BurialCremationCertificateType =
      place.placeType === "SAMSAN" ? "CREMATION" : "BURIAL";

    const updated = await db.deceasedRegistration.update({
      where: { id },
      data: {
        deceasedName: data.deceasedName,
        fatherOrHusbandName: data.fatherOrHusbandName,
        motherName: data.motherName || null,
        gender: data.gender,
        ageAtDeath: data.ageAtDeath,
        ageUnit: data.ageUnit,
        dateOfDeath: data.dateOfDeath,
        timeOfDeath: data.timeOfDeath || null,
        permanentAddress: data.permanentAddress,
        village: data.village,
        postOffice: data.postOffice,
        policeStation: data.policeStation,
        district: data.district,
        state: data.state,
        // Only overwrite Aadhaar if a 12-digit number was entered; preserve existing if left blank during edit
        ...(data.aadhaarNumber ? { aadhaarNumber: data.aadhaarNumber } : {}),
        informantName: data.informantName,
        relationshipWithDeceased: data.relationshipWithDeceased,
        applicantMobile: data.applicantMobile,
        placeType: derivedPlaceType,
        disposalPlaceId: place.id,
        disposalPlaceNameSnapshot: place.placeName,
        disposalPlaceTypeSnapshot: place.placeType,
        dateOfDisposal: data.dateOfDisposal,
        remarks: data.remarks || null,
        supportingDocuments:
          data.supportingDocuments && data.supportingDocuments.length > 0
            ? (data.supportingDocuments as object[])
            : undefined,
        updatedById: actor.id ?? null,
      },
      include: {
        disposalPlace: true,
        certificates: true,
      },
    });

    await writeAuditLog({
      action: "REGISTRATION_UPDATED",
      entityType: "DeceasedRegistration",
      entityId: updated.id,
      registrationId: updated.id,
      referenceNo: updated.registrationNo,
      details: `Updated deceased registration ${updated.registrationNo} ("${updated.deceasedName}")`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: sanitizeRegistrationForRole(updated, permissions.canViewAadhaar),
      message: "Registration updated successfully",
    };
  } catch (error) {
    console.error("updateDeceasedRegistration error:", error);
    return { success: false, message: "Failed to update registration" };
  }
}

export async function getDeceasedRegistrations(filters?: {
  search?: string;
  placeType?: "ALL" | BurialCremationCertificateType;
  status?: "ALL" | BurialCremationApplicationStatus;
  village?: string;
  disposalPlaceId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const page = Math.max(1, filters?.page || 1);
    const limit = Math.min(100, Math.max(1, filters?.limit || 15));
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      ...(actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {}),
    };

    if (filters?.placeType && filters.placeType !== "ALL") {
      where.placeType = filters.placeType;
    }
    if (filters?.status && filters.status !== "ALL") {
      where.status = filters.status;
    }
    if (filters?.village && filters.village !== "ALL") {
      where.village = { equals: filters.village, mode: "insensitive" };
    }
    if (filters?.disposalPlaceId && filters.disposalPlaceId !== "ALL") {
      where.disposalPlaceId = filters.disposalPlaceId;
    }
    if (filters?.dateFrom || filters?.dateTo) {
      const dateFilter: Record<string, Date> = {};
      if (filters.dateFrom) {
        dateFilter.gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
      }
      if (filters.dateTo) {
        dateFilter.lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
      }
      where.dateOfDeath = dateFilter;
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { registrationNo: { contains: q, mode: "insensitive" } },
        { deceasedName: { contains: q, mode: "insensitive" } },
        { fatherOrHusbandName: { contains: q, mode: "insensitive" } },
        { informantName: { contains: q, mode: "insensitive" } },
        { village: { contains: q, mode: "insensitive" } },
        { disposalPlaceNameSnapshot: { contains: q, mode: "insensitive" } },
        {
          certificates: {
            some: {
              OR: [
                { certificateNo: { contains: q, mode: "insensitive" } },
                { verificationCode: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const [total, records] = await Promise.all([
      db.deceasedRegistration.count({ where }),
      db.deceasedRegistration.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          disposalPlace: true,
          certificates: {
            orderBy: { createdAt: "desc" },
          },
        },
      }),
    ]);

    return {
      success: true,
      data: {
        records: records.map((r) =>
          sanitizeRegistrationForRole(r, permissions.canViewAadhaar)
        ),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      message: "Registrations fetched",
    };
  } catch (error) {
    console.error("getDeceasedRegistrations error:", error);
    return { success: false, message: "Failed to load registrations" };
  }
}

export async function getDeceasedRegistrationById(id: string) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const record = await db.deceasedRegistration.findUnique({
      where: { id },
      include: {
        disposalPlace: true,
        certificates: {
          orderBy: { createdAt: "desc" },
        },
        auditLogs: {
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    });

    if (!record) {
      return { success: false, message: "Record not found" };
    }

    return {
      success: true,
      data: sanitizeRegistrationForRole(record, permissions.canViewAadhaar),
      message: "Record fetched",
    };
  } catch (error) {
    console.error("getDeceasedRegistrationById error:", error);
    return { success: false, message: "Failed to load registration details" };
  }
}

export async function revealDeceasedAadhaar(
  registrationId: string
): Promise<ActionResponse<{ aadhaarNumber: string | null }>> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canViewAadhaar) {
      return {
        success: false,
        message: "Access restricted: Only Administrators can view full Aadhaar numbers",
      };
    }

    const record = await db.deceasedRegistration.findUnique({
      where: { id: registrationId },
      select: { id: true, registrationNo: true, aadhaarNumber: true },
    });

    if (!record) {
      return { success: false, message: "Registration not found" };
    }

    await writeAuditLog({
      action: "AADHAAR_ACCESSED",
      entityType: "DeceasedRegistration",
      entityId: record.id,
      registrationId: record.id,
      referenceNo: record.registrationNo,
      details: `Viewed restricted Aadhaar number for registration ${record.registrationNo}`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    return {
      success: true,
      data: { aadhaarNumber: record.aadhaarNumber },
      message: "Aadhaar retrieved",
    };
  } catch (error) {
    console.error("revealDeceasedAadhaar error:", error);
    return { success: false, message: "Failed to retrieve Aadhaar" };
  }
}

// =========================================================================
// 3. APPROVAL & CERTIFICATE GENERATION / REISSUE / EDIT / CANCEL / REPRINT
// =========================================================================

export async function processRegistrationApproval(input: {
  registrationId: string;
  action: "APPROVE" | "REJECT";
  remarks?: string;
}): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canApprove) {
      return {
        success: false,
        message:
          "Only Pradhan / Authorized Issuing Authority (Admin) can approve or reject applications",
      };
    }

    const parsed = ApprovalActionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Invalid approval request",
      };
    }

    const existing = await db.deceasedRegistration.findUnique({
      where: { id: parsed.data.registrationId },
    });
    if (!existing) {
      return { success: false, message: "Registration not found" };
    }

    if (existing.status === "ISSUED") {
      return {
        success: false,
        message: "Certificate has already been issued for this registration",
      };
    }

    const actorName = actor.name || actor.email || "Authorized Officer";
    const isApprove = parsed.data.action === "APPROVE";

    const updated = await db.deceasedRegistration.update({
      where: { id: existing.id },
      data: isApprove
        ? {
            status: "APPROVED",
            approvedById: actor.id ?? null,
            approvedByName: actorName,
            approvedAt: new Date(),
            approvalRemarks: parsed.data.remarks || null,
            rejectionReason: null,
          }
        : {
            status: "REJECTED",
            rejectedById: actor.id ?? null,
            rejectedByName: actorName,
            rejectedAt: new Date(),
            rejectionReason: parsed.data.remarks || "Rejected by issuing authority",
          },
    });

    await writeAuditLog({
      action: isApprove ? "APPLICATION_APPROVED" : "APPLICATION_REJECTED",
      entityType: "DeceasedRegistration",
      entityId: updated.id,
      registrationId: updated.id,
      referenceNo: updated.registrationNo,
      details: isApprove
        ? `Approved registration ${updated.registrationNo} for "${updated.deceasedName}"`
        : `Rejected registration ${updated.registrationNo}: ${parsed.data.remarks}`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: sanitizeRegistrationForRole(updated, permissions.canViewAadhaar),
      message: isApprove
        ? "Application approved. Ready for certificate issuance."
        : "Application rejected.",
    };
  } catch (error) {
    console.error("processRegistrationApproval error:", error);
    return { success: false, message: "Failed to process application" };
  }
}

export async function issueBurialCremationCertificate(input: {
  registrationId: string;
  issueDate?: Date | string;
  issuePlace?: string;
  issuingAuthorityName?: string;
  issuingAuthorityDesignation?: string;
}): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canIssue) {
      return {
        success: false,
        message:
          "Only Pradhan / Authorized Issuing Authority (Admin) can issue certificates",
      };
    }

    const parsed = IssueCertificateSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Invalid issuance request",
      };
    }

    const registration = await db.deceasedRegistration.findUnique({
      where: { id: parsed.data.registrationId },
      include: {
        disposalPlace: true,
        certificates: true,
      },
    });

    if (!registration) {
      return { success: false, message: "Registration record not found" };
    }

    // Business Rule 5: Must have authorized approval before issuance
    if (registration.status !== "APPROVED") {
      return {
        success: false,
        message:
          registration.status === "ISSUED"
            ? "A certificate has already been issued for this registration. Use Authorized Reissue if a replacement certificate is required."
            : "Certificate cannot be issued without authorized approval first.",
      };
    }

    // Business Rule 8: Prevent duplicate certificate issuance
    const activeCert = registration.certificates.find(
      (c) => c.status === "ISSUED" || c.status === "REISSUED"
    );
    if (activeCert) {
      return {
        success: false,
        message: `Certificate ${activeCert.certificateNo} already exists for this registration. Use Authorized Reissue if needed.`,
      };
    }

    // Validate required fields
    if (
      !registration.deceasedName ||
      !registration.fatherOrHusbandName ||
      !registration.disposalPlaceNameSnapshot ||
      !registration.informantName
    ) {
      return {
        success: false,
        message: "Required deceased/location/informant details are incomplete",
      };
    }

    const gp = await getActiveGPProfile(registration.gpProfileId ?? actor.gpProfileId ?? null);
    const gpName = gp.gpname;
    const gpAddress = gp.gpaddress;
    const issuePlace =
      parsed.data.issuePlace || gp.gpnameinshort || DEFAULT_GP_SHORT_NAME;

    // Business Rule 3: Certificate type automatically matches disposal place type
    const certificateType: BurialCremationCertificateType =
      registration.disposalPlaceTypeSnapshot === "SAMSAN"
        ? "CREMATION"
        : "BURIAL";

    const certificateNo = await generateUniqueCertificateNo(
      certificateType,
      gp.id ?? registration.gpProfileId ?? actor.gpProfileId ?? null
    );
    const verificationCode = await generateUniqueVerificationCode();

    const authorityName =
      parsed.data.issuingAuthorityName ||
      actor.name ||
      gp.nameinprodhan ||
      "Pradhan";
    const authorityDesignation =
      parsed.data.issuingAuthorityDesignation || "Pradhan / Authorized Officer";

    const fullAddress = `${registration.village}, ${registration.permanentAddress}, P.O. ${registration.postOffice}, P.S. ${registration.policeStation}, Dist. ${registration.district}, ${registration.state}`;

    const certificate = await db.$transaction(async (tx) => {
      const cert = await tx.burialCremationCertificate.create({
        data: {
          ...(gp.id || registration.gpProfileId ? { gpProfileId: gp.id ?? registration.gpProfileId } : {}),
          certificateNo,
          verificationCode,
          certificateType,
          registrationId: registration.id,
          registrationNo: registration.registrationNo,
          deceasedName: registration.deceasedName,
          fatherOrHusbandName: registration.fatherOrHusbandName,
          ageDisplay: formatAgeDisplay(
            registration.ageAtDeath,
            registration.ageUnit
          ),
          gender: registration.gender,
          dateOfDeath: registration.dateOfDeath,
          dateOfDisposal: registration.dateOfDisposal,
          disposalPlaceName: registration.disposalPlaceNameSnapshot,
          villageOrAddress: fullAddress,
          informantName: registration.informantName,
          gpName,
          gpAddress,
          issueDate: parsed.data.issueDate || new Date(),
          issuePlace,
          issuingAuthorityName: authorityName,
          issuingAuthorityDesignation: authorityDesignation,
          issuedById: actor.id ?? null,
          status: "ISSUED",
        },
      });

      await tx.deceasedRegistration.update({
        where: { id: registration.id },
        data: {
          status: "ISSUED",
          updatedById: actor.id ?? null,
        },
      });

      return cert;
    });

    await writeAuditLog({
      action: "CERTIFICATE_ISSUED",
      entityType: "BurialCremationCertificate",
      entityId: certificate.id,
      registrationId: registration.id,
      referenceNo: certificate.certificateNo,
      details: `Issued ${certificateType === "CREMATION" ? "Cremation" : "Burial"} Certificate ${certificate.certificateNo} (Verification: ${certificate.verificationCode}) for "${certificate.deceasedName}"`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();
    revalidatePath(`/admindashboard/burial-cremation/certificate/${certificate.id}`);
    revalidatePath(`/employeedashboard/burial-cremation/certificate/${certificate.id}`);

    return {
      success: true,
      data: certificate,
      message: `Certificate ${certificate.certificateNo} issued successfully`,
    };
  } catch (error) {
    console.error("issueBurialCremationCertificate error:", error);
    return { success: false, message: "Failed to issue certificate" };
  }
}

export async function reissueBurialCremationCertificate(input: {
  registrationId: string;
  reissueReason: string;
  issuePlace?: string;
  issuingAuthorityName?: string;
  issuingAuthorityDesignation?: string;
}): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canReissue) {
      return {
        success: false,
        message: "Only Administrators can authorize a certificate reissue",
      };
    }

    const parsed = ReissueCertificateSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Invalid reissue request",
      };
    }

    const registration = await db.deceasedRegistration.findUnique({
      where: { id: parsed.data.registrationId },
      include: {
        certificates: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!registration) {
      return { success: false, message: "Registration record not found" };
    }

    const priorCert = registration.certificates[0];
    if (!priorCert) {
      return {
        success: false,
        message: "No previous certificate exists. Approve and issue normally first.",
      };
    }

    const gp = await getActiveGPProfile(registration.gpProfileId ?? actor.gpProfileId ?? null);
    const gpName = gp.gpname;
    const gpAddress = gp.gpaddress;
    const issuePlace =
      parsed.data.issuePlace || gp.gpnameinshort || DEFAULT_GP_SHORT_NAME;

    const certificateType: BurialCremationCertificateType =
      registration.disposalPlaceTypeSnapshot === "SAMSAN"
        ? "CREMATION"
        : "BURIAL";

    const certificateNo = await generateUniqueCertificateNo(
      certificateType,
      gp.id ?? registration.gpProfileId ?? actor.gpProfileId ?? null
    );
    const verificationCode = await generateUniqueVerificationCode();

    const authorityName =
      parsed.data.issuingAuthorityName ||
      actor.name ||
      gp.nameinprodhan ||
      "Pradhan";
    const authorityDesignation =
      parsed.data.issuingAuthorityDesignation || "Pradhan / Authorized Officer";

    const fullAddress = `${registration.village}, ${registration.permanentAddress}, P.O. ${registration.postOffice}, P.S. ${registration.policeStation}, Dist. ${registration.district}, ${registration.state}`;

    const newCert = await db.$transaction(async (tx) => {
      // Cancel any currently active certificate for this registration so only 1 remains active
      await tx.burialCremationCertificate.updateMany({
        where: {
          registrationId: registration.id,
          status: { in: ["ISSUED", "REISSUED"] },
        },
        data: {
          status: "CANCELLED",
          cancellationReason: `Superseded by authorized reissue (${parsed.data.reissueReason})`,
          cancelledAt: new Date(),
          cancelledById: actor.id ?? null,
          cancelledByName: actor.name || actor.email || "Administrator",
        },
      });

      const created = await tx.burialCremationCertificate.create({
        data: {
          ...(gp.id || registration.gpProfileId ? { gpProfileId: gp.id ?? registration.gpProfileId } : {}),
          certificateNo,
          verificationCode,
          certificateType,
          registrationId: registration.id,
          registrationNo: registration.registrationNo,
          deceasedName: registration.deceasedName,
          fatherOrHusbandName: registration.fatherOrHusbandName,
          ageDisplay: formatAgeDisplay(
            registration.ageAtDeath,
            registration.ageUnit
          ),
          gender: registration.gender,
          dateOfDeath: registration.dateOfDeath,
          dateOfDisposal: registration.dateOfDisposal,
          disposalPlaceName: registration.disposalPlaceNameSnapshot,
          villageOrAddress: fullAddress,
          informantName: registration.informantName,
          gpName,
          gpAddress,
          issueDate: new Date(),
          issuePlace,
          issuingAuthorityName: authorityName,
          issuingAuthorityDesignation: authorityDesignation,
          issuedById: actor.id ?? null,
          status: "REISSUED",
          isReissue: true,
          reissueCount: (priorCert.reissueCount || 0) + 1,
          previousCertificateId: priorCert.id,
          previousCertificateNo: priorCert.certificateNo,
          reissueReason: parsed.data.reissueReason,
        },
      });

      await tx.deceasedRegistration.update({
        where: { id: registration.id },
        data: {
          status: "ISSUED",
          updatedById: actor.id ?? null,
        },
      });

      return created;
    });

    await writeAuditLog({
      action: "CERTIFICATE_REISSUED",
      entityType: "BurialCremationCertificate",
      entityId: newCert.id,
      registrationId: registration.id,
      referenceNo: newCert.certificateNo,
      details: `Reissued certificate ${newCert.certificateNo} replacing ${priorCert.certificateNo}. Reason: ${parsed.data.reissueReason}`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();

    return {
      success: true,
      data: newCert,
      message: `Certificate reissued successfully (${newCert.certificateNo})`,
    };
  } catch (error) {
    console.error("reissueBurialCremationCertificate error:", error);
    return { success: false, message: "Failed to reissue certificate" };
  }
}

export async function editIssuedCertificate(
  input: unknown
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canEditIssued) {
      return {
        success: false,
        message:
          "Restricted action: Only Administrators can modify an already issued certificate",
      };
    }

    const parsed = EditIssuedCertificateSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Validation failed",
      };
    }

    const existing = await db.burialCremationCertificate.findUnique({
      where: { id: parsed.data.certificateId },
    });

    if (!existing) {
      return { success: false, message: "Certificate not found" };
    }

    if (existing.status === "CANCELLED") {
      return {
        success: false,
        message: "Cancelled certificates cannot be edited",
      };
    }

    const updated = await db.burialCremationCertificate.update({
      where: { id: existing.id },
      data: {
        deceasedName: parsed.data.deceasedName,
        fatherOrHusbandName: parsed.data.fatherOrHusbandName,
        ageDisplay: parsed.data.ageDisplay,
        gender: parsed.data.gender,
        dateOfDeath: parsed.data.dateOfDeath,
        dateOfDisposal: parsed.data.dateOfDisposal,
        disposalPlaceName: parsed.data.disposalPlaceName,
        villageOrAddress: parsed.data.villageOrAddress,
        informantName: parsed.data.informantName,
        editReason: parsed.data.editReason,
        lastEditedAt: new Date(),
        lastEditedById: actor.id ?? null,
      },
    });

    await writeAuditLog({
      action: "CERTIFICATE_EDITED",
      entityType: "BurialCremationCertificate",
      entityId: updated.id,
      registrationId: updated.registrationId,
      referenceNo: updated.certificateNo,
      details: `Edited issued certificate ${updated.certificateNo}. Reason: ${parsed.data.editReason}`,
      metadata: {
        previousName: existing.deceasedName,
        updatedName: updated.deceasedName,
        editReason: parsed.data.editReason,
      },
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();
    revalidatePath(`/admindashboard/burial-cremation/certificate/${updated.id}`);
    revalidatePath(`/employeedashboard/burial-cremation/certificate/${updated.id}`);

    return {
      success: true,
      data: updated,
      message: "Issued certificate updated and logged in audit trail",
    };
  } catch (error) {
    console.error("editIssuedCertificate error:", error);
    return { success: false, message: "Failed to edit certificate" };
  }
}

export async function cancelBurialCremationCertificate(input: {
  certificateId: string;
  cancellationReason: string;
}): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canCancel) {
      return {
        success: false,
        message: "Only Administrators can cancel an issued certificate",
      };
    }

    const parsed = CancelCertificateSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.errors[0]?.message || "Cancellation reason is required",
      };
    }

    const existing = await db.burialCremationCertificate.findUnique({
      where: { id: parsed.data.certificateId },
    });

    if (!existing) {
      return { success: false, message: "Certificate not found" };
    }

    if (existing.status === "CANCELLED") {
      return { success: false, message: "Certificate is already cancelled" };
    }

    const actorName = actor.name || actor.email || "Administrator";

    const cancelled = await db.$transaction(async (tx) => {
      const cert = await tx.burialCremationCertificate.update({
        where: { id: existing.id },
        data: {
          status: "CANCELLED",
          cancellationReason: parsed.data.cancellationReason,
          cancelledAt: new Date(),
          cancelledById: actor.id ?? null,
          cancelledByName: actorName,
        },
      });

      await tx.deceasedRegistration.update({
        where: { id: existing.registrationId },
        data: {
          status: "CANCELLED",
          updatedById: actor.id ?? null,
        },
      });

      return cert;
    });

    await writeAuditLog({
      action: "CERTIFICATE_CANCELLED",
      entityType: "BurialCremationCertificate",
      entityId: cancelled.id,
      registrationId: cancelled.registrationId,
      referenceNo: cancelled.certificateNo,
      details: `Cancelled certificate ${cancelled.certificateNo}. Reason: ${parsed.data.cancellationReason}`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    revalidateModulePaths();
    revalidatePath(`/admindashboard/burial-cremation/certificate/${cancelled.id}`);

    return {
      success: true,
      data: cancelled,
      message: `Certificate ${cancelled.certificateNo} cancelled (preserved in register)`,
    };
  } catch (error) {
    console.error("cancelBurialCremationCertificate error:", error);
    return { success: false, message: "Failed to cancel certificate" };
  }
}

export async function recordCertificateReprint(
  certificateId: string
): Promise<ActionResponse> {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canPrint) {
      return { success: false, message: "Unauthorized" };
    }

    const updated = await db.burialCremationCertificate.update({
      where: { id: certificateId },
      data: {
        reprintCount: { increment: 1 },
        lastReprintedAt: new Date(),
      },
    });

    await writeAuditLog({
      action: "CERTIFICATE_REPRINTED",
      entityType: "BurialCremationCertificate",
      entityId: updated.id,
      registrationId: updated.registrationId,
      referenceNo: updated.certificateNo,
      details: `Printed / downloaded certificate ${updated.certificateNo} (Print count: ${updated.reprintCount})`,
      actor,
      roleLabel: permissions.roleLabel,
    });

    return {
      success: true,
      data: { reprintCount: updated.reprintCount },
      message: "Print recorded",
    };
  } catch (error) {
    console.error("recordCertificateReprint error:", error);
    return { success: false, message: "Failed to log reprint" };
  }
}

export async function getCertificateById(id: string) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const cert = await db.burialCremationCertificate.findUnique({
      where: { id },
      include: {
        registration: {
          include: {
            disposalPlace: true,
          },
        },
      },
    });

    if (!cert) {
      return { success: false, message: "Certificate not found" };
    }

    // Mask Aadhaar on nested registration
    const safeCert = {
      ...cert,
      registration: cert.registration
        ? sanitizeRegistrationForRole(cert.registration, permissions.canViewAadhaar)
        : null,
    };

    return {
      success: true,
      data: safeCert,
      message: "Certificate fetched",
    };
  } catch (error) {
    console.error("getCertificateById error:", error);
    return { success: false, message: "Failed to fetch certificate" };
  }
}

// =========================================================================
// 4. DASHBOARD STATS, REPORTS & AUDIT LOGS
// =========================================================================

export async function getBurialCremationDashboardStats() {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const gpFilter = actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {};

    const [
      totalDeceased,
      totalBurialIssued,
      totalCremationIssued,
      currentMonthRegistrations,
      pendingApplications,
      approvedApplications,
      activePlacesCount,
    ] = await Promise.all([
      db.deceasedRegistration.count({ where: gpFilter }),
      db.burialCremationCertificate.count({
        where: {
          ...gpFilter,
          certificateType: "BURIAL",
          status: { in: ["ISSUED", "REISSUED"] },
        },
      }),
      db.burialCremationCertificate.count({
        where: {
          ...gpFilter,
          certificateType: "CREMATION",
          status: { in: ["ISSUED", "REISSUED"] },
        },
      }),
      db.deceasedRegistration.count({
        where: {
          ...gpFilter,
          createdAt: {
            gte: monthStart,
            lt: nextMonthStart,
          },
        },
      }),
      db.deceasedRegistration.count({
        where: { ...gpFilter, status: "PENDING" },
      }),
      db.deceasedRegistration.count({
        where: { ...gpFilter, status: "APPROVED" },
      }),
      db.disposalPlace.count({
        where: { ...gpFilter, isActive: true },
      }),
    ]);

    return {
      success: true,
      data: {
        totalDeceased,
        totalBurialIssued,
        totalCremationIssued,
        currentMonthRegistrations,
        pendingApplications,
        approvedApplications,
        activePlacesCount,
      },
      message: "Dashboard stats loaded",
    };
  } catch (error) {
    console.error("getBurialCremationDashboardStats error:", error);
    return { success: false, message: "Failed to load dashboard statistics" };
  }
}

export type BurialCremationReportType =
  | "DATE_WISE"
  | "VILLAGE_WISE"
  | "SAMSAN_WISE"
  | "KABARSTHAN_WISE"
  | "CERTIFICATE_REGISTER";

export async function getBurialCremationReport(params: {
  reportType: BurialCremationReportType;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  village?: string;
  placeId?: string;
}) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canView) {
      return { success: false, message: "Unauthorized access" };
    }

    const search = params.search?.trim();

    if (params.reportType === "CERTIFICATE_REGISTER") {
      const certWhere: Record<string, unknown> = {
        ...(actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {}),
      };
      if (params.dateFrom || params.dateTo) {
        const range: Record<string, Date> = {};
        if (params.dateFrom) range.gte = new Date(`${params.dateFrom}T00:00:00.000Z`);
        if (params.dateTo) range.lte = new Date(`${params.dateTo}T23:59:59.999Z`);
        certWhere.issueDate = range;
      }
      if (search) {
        certWhere.OR = [
          { certificateNo: { contains: search, mode: "insensitive" } },
          { verificationCode: { contains: search, mode: "insensitive" } },
          { registrationNo: { contains: search, mode: "insensitive" } },
          { deceasedName: { contains: search, mode: "insensitive" } },
        ];
      }

      const certificates = await db.burialCremationCertificate.findMany({
        where: certWhere,
        orderBy: { issueDate: "desc" },
        take: 500,
      });

      return {
        success: true,
        data: {
          reportType: params.reportType,
          rows: certificates,
        },
        message: "Certificate issue register generated",
      };
    }

    // Registration-based reports
    const regWhere: Record<string, unknown> = {
      ...(actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {}),
    };
    if (params.dateFrom || params.dateTo) {
      const range: Record<string, Date> = {};
      if (params.dateFrom) range.gte = new Date(`${params.dateFrom}T00:00:00.000Z`);
      if (params.dateTo) range.lte = new Date(`${params.dateTo}T23:59:59.999Z`);
      regWhere.dateOfDeath = range;
    }
    if (params.village && params.village !== "ALL") {
      regWhere.village = { equals: params.village, mode: "insensitive" };
    }
    if (params.placeId && params.placeId !== "ALL") {
      regWhere.disposalPlaceId = params.placeId;
    }
    if (params.reportType === "SAMSAN_WISE") {
      regWhere.placeType = "CREMATION";
    } else if (params.reportType === "KABARSTHAN_WISE") {
      regWhere.placeType = "BURIAL";
    }
    if (search) {
      regWhere.OR = [
        { deceasedName: { contains: search, mode: "insensitive" } },
        { registrationNo: { contains: search, mode: "insensitive" } },
        { village: { contains: search, mode: "insensitive" } },
        { disposalPlaceNameSnapshot: { contains: search, mode: "insensitive" } },
        {
          certificates: {
            some: { certificateNo: { contains: search, mode: "insensitive" } },
          },
        },
      ];
    }

    const registrations = await db.deceasedRegistration.findMany({
      where: regWhere,
      orderBy: { dateOfDeath: "desc" },
      take: 500,
      include: {
        disposalPlace: true,
        certificates: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (params.reportType === "VILLAGE_WISE") {
      const grouped = new Map<
        string,
        {
          village: string;
          totalDeceased: number;
          cremationCount: number;
          burialCount: number;
          issuedCount: number;
          pendingCount: number;
        }
      >();

      for (const r of registrations) {
        const key = r.village.trim();
        const current = grouped.get(key) || {
          village: key,
          totalDeceased: 0,
          cremationCount: 0,
          burialCount: 0,
          issuedCount: 0,
          pendingCount: 0,
        };
        current.totalDeceased += 1;
        if (r.placeType === "CREMATION") current.cremationCount += 1;
        else current.burialCount += 1;
        if (r.status === "ISSUED") current.issuedCount += 1;
        if (r.status === "PENDING") current.pendingCount += 1;
        grouped.set(key, current);
      }

      return {
        success: true,
        data: {
          reportType: params.reportType,
          summaryRows: Array.from(grouped.values()).sort(
            (a, b) => b.totalDeceased - a.totalDeceased
          ),
          rows: registrations.map((r) =>
            sanitizeRegistrationForRole(r, permissions.canViewAadhaar)
          ),
        },
        message: "Village-wise report generated",
      };
    }

    if (
      params.reportType === "SAMSAN_WISE" ||
      params.reportType === "KABARSTHAN_WISE"
    ) {
      const grouped = new Map<
        string,
        {
          placeId: string;
          placeName: string;
          villageOrMouza: string;
          gramSansad: string;
          isActive: boolean;
          totalCount: number;
          issuedCount: number;
          pendingCount: number;
        }
      >();

      for (const r of registrations) {
        const key = r.disposalPlaceId;
        const current = grouped.get(key) || {
          placeId: key,
          placeName: r.disposalPlaceNameSnapshot,
          villageOrMouza: r.disposalPlace?.villageOrMouza || r.village,
          gramSansad: r.disposalPlace?.gramSansad || "—",
          isActive: r.disposalPlace?.isActive ?? true,
          totalCount: 0,
          issuedCount: 0,
          pendingCount: 0,
        };
        current.totalCount += 1;
        if (r.status === "ISSUED") current.issuedCount += 1;
        if (r.status === "PENDING") current.pendingCount += 1;
        grouped.set(key, current);
      }

      return {
        success: true,
        data: {
          reportType: params.reportType,
          summaryRows: Array.from(grouped.values()).sort(
            (a, b) => b.totalCount - a.totalCount
          ),
          rows: registrations.map((r) =>
            sanitizeRegistrationForRole(r, permissions.canViewAadhaar)
          ),
        },
        message: "Location-wise report generated",
      };
    }

    return {
      success: true,
      data: {
        reportType: params.reportType,
        rows: registrations.map((r) =>
          sanitizeRegistrationForRole(r, permissions.canViewAadhaar)
        ),
      },
      message: "Date-wise report generated",
    };
  } catch (error) {
    console.error("getBurialCremationReport error:", error);
    return { success: false, message: "Failed to generate report" };
  }
}

export async function getBurialCremationAuditLogs(params?: {
  action?: string;
  search?: string;
  limit?: number;
}) {
  try {
    const { actor, permissions } = await getSessionActor();
    if (!actor || !permissions.canViewAuditLogs) {
      return {
        success: false,
        message: "Only Administrators can view module audit logs",
      };
    }

    const where: Record<string, unknown> = {
      ...(actor.gpProfileId ? { gpProfileId: actor.gpProfileId } : {}),
    };
    if (params?.action && params.action !== "ALL") {
      where.action = params.action;
    }
    if (params?.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { referenceNo: { contains: q, mode: "insensitive" } },
        { details: { contains: q, mode: "insensitive" } },
        { performedByName: { contains: q, mode: "insensitive" } },
      ];
    }

    const logs = await db.burialCremationAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: Math.min(300, params?.limit || 150),
    });

    return {
      success: true,
      data: logs,
      message: "Audit logs loaded",
    };
  } catch (error) {
    console.error("getBurialCremationAuditLogs error:", error);
    return { success: false, message: "Failed to fetch audit logs" };
  }
}

// =========================================================================
// 5. PUBLIC CERTIFICATE VERIFICATION (PRIVACY-PRESERVING)
// =========================================================================

export type PublicCertificateVerificationResult = {
  certificateNo: string;
  verificationCode: string;
  certificateType: BurialCremationCertificateType;
  deceasedName: string;
  fatherOrHusbandName: string;
  ageDisplay: string;
  gender: string;
  dateOfDeath: Date;
  dateOfDisposal: Date;
  disposalPlaceName: string;
  village: string;
  gpName: string;
  gpAddress: string;
  issueDate: Date;
  issuePlace: string;
  status: IssuedCertificateStatus;
  cancellationReason: string | null;
  cancelledAt: Date | null;
};

/**
 * Public lookup by certificateNo or verificationCode.
 * Deliberately returns ONLY non-sensitive certificate metadata.
 * NEVER exposes Aadhaar, informant mobile number, permanent address, or internal documents.
 */
export async function verifyBurialCremationCertificate(
  query: string
): Promise<ActionResponse<PublicCertificateVerificationResult>> {
  try {
    const normalized = query.trim();
    if (!normalized) {
      return { success: false, message: "Please enter a certificate or verification number" };
    }

    const cert = await db.burialCremationCertificate.findFirst({
      where: {
        OR: [
          { certificateNo: { equals: normalized, mode: "insensitive" } },
          { verificationCode: { equals: normalized, mode: "insensitive" } },
        ],
      },
      select: {
        certificateNo: true,
        verificationCode: true,
        certificateType: true,
        deceasedName: true,
        fatherOrHusbandName: true,
        ageDisplay: true,
        gender: true,
        dateOfDeath: true,
        dateOfDisposal: true,
        disposalPlaceName: true,
        gpName: true,
        gpAddress: true,
        issueDate: true,
        issuePlace: true,
        status: true,
        cancellationReason: true,
        cancelledAt: true,
        registration: {
          select: {
            village: true,
          },
        },
      },
    });

    if (!cert) {
      return {
        success: false,
        message: "No matching Burial or Cremation certificate was found",
      };
    }

    return {
      success: true,
      data: {
        certificateNo: cert.certificateNo,
        verificationCode: cert.verificationCode,
        certificateType: cert.certificateType,
        deceasedName: cert.deceasedName,
        fatherOrHusbandName: cert.fatherOrHusbandName,
        ageDisplay: cert.ageDisplay,
        gender: cert.gender,
        dateOfDeath: cert.dateOfDeath,
        dateOfDisposal: cert.dateOfDisposal,
        disposalPlaceName: cert.disposalPlaceName,
        village: cert.registration?.village || "—",
        gpName: cert.gpName,
        gpAddress: cert.gpAddress,
        issueDate: cert.issueDate,
        issuePlace: cert.issuePlace,
        status: cert.status,
        cancellationReason: cert.cancellationReason,
        cancelledAt: cert.cancelledAt,
      },
      message: "Certificate found",
    };
  } catch (error) {
    console.error("verifyBurialCremationCertificate error:", error);
    return {
      success: false,
      message: "Verification service encountered an error",
    };
  }
}
