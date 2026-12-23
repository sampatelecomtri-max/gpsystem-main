"use server";

import { db } from "@/lib/db";
import { actionplanschema } from "@/schema/actionplan";
import * as z from "zod";
import { vendorSchema } from "@/schema/venderschema";
import { Prisma, UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

type VendorSchemaType = z.infer<typeof vendorSchema>;

async function resolveAuthorizedGpProfileId(
  explicitGpProfileId?: string | null
): Promise<string | null> {
  if (!explicitGpProfileId) {
    return await getActiveGpProfileId();
  }
  const session = await auth();
  if (session?.user?.role === UserRole.superadmin) {
    return await getActiveGpProfileId(explicitGpProfileId);
  }
  return await getActiveGpProfileId();
}

export async function fetchallApproveActionPlanDetails(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const schme = await db.approvedActionPlanDetails.findMany({
      where: withGpScope(
        {
          isPublish: false,
        },
        activeGpId
      ),
      orderBy: {
        createdAt: 'desc'
      }
    });
    return schme;
  } catch (error) {
    console.error("Error fetching action plans:", error);
    throw new Error("Failed to fetch action plans");
  }
}

// Enhanced single creation with better error handling
export async function createschme(
  values: z.infer<typeof actionplanschema>,
  gpProfileId?: string
) {
  try {
    // Validate input
    const validated = actionplanschema.safeParse(values);
    if (!validated.success) {
      throw new Error(`Validation failed: ${validated.error.message}`);
    }

    const activeGpId = await resolveAuthorizedGpProfileId(gpProfileId);

    // Check for duplicate activityCode within GP
    const existing = await db.$transaction(async (tx) => {
      return await tx.approvedActionPlanDetails.findFirst({
        where: withGpScope(
          { activityCode: validated.data.activityCode },
          activeGpId
        ),
      });
    });

    if (existing) {
      console.log(`Skipping duplicate activityCode: ${validated.data.activityCode}`);
      return { 
        skipped: true, 
        activityCode: validated.data.activityCode,
        reason: "Duplicate activity code"
      };
    }

    // Create new record
    const scheme = await db.$transaction(async (tx) => {
      return await tx.approvedActionPlanDetails.create({
        data: {
          financialYear: validated.data.financialYear,
          themeName: validated.data.themeName,
          activityCode: validated.data.activityCode,
          activityName: validated.data.activityName,
          activityDescription: validated.data.activityDescription,
          activityFor: validated.data.activityFor,
          sector: validated.data.sector,
          locationofAsset: validated.data.locationofAsset,
          estimatedCost: validated.data.estimatedCost,
          totalduration: validated.data.totalduration,
          schemeName: validated.data.schemeName,
          generalFund: validated.data.generalFund,
          scFund: validated.data.scFund,
          stFund: validated.data.stFund,
          fundType: validated.data.fundType,
          upasamiti: validated.data.upasamiti,
          focusArea: validated.data.focusArea,
          workType: validated.data.workType,
          componentType: validated.data.componentType,
          gramSansad: validated.data.gramSansad,
          sdgs: validated.data.sdgs,
          beneficiariesSC: validated.data.beneficiariesSC,
          beneficiariesST: validated.data.beneficiariesST,
          beneficiariesGen: validated.data.beneficiariesGen,
          unitType: validated.data.unitType,
          totalUnit: validated.data.totalUnit,
          implementedBy: validated.data.implementedBy,
          remarks: validated.data.remarks,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });
    });

    return { 
      skipped: false, 
      scheme,
      activityCode: validated.data.activityCode
    };
  } catch (error) {
    console.error("Error in createschme:", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        return { 
          skipped: true, 
          activityCode: values.activityCode,
          reason: "Duplicate entry"
        };
      }
    }
    throw error;
  }
}

// Enhanced bulk create with GP scoping, single duplicate pre-check, and fund validation
export const createbulkschme = async (
  value: z.infer<typeof actionplanschema>[],
  gpProfileId?: string
) => {
  const results = {
    total: value.length,
    created: 0,
    skipped: 0,
    duplicates: [] as { activityCode: string; reason: string }[],
    errors: [] as { activityCode: string; error: string }[],
    details: [] as { activityCode: string; status: 'created' | 'skipped' | 'error'; message: string }[],
  };

  if (!value.length) {
    return results;
  }

  const activeGpId = await resolveAuthorizedGpProfileId(gpProfileId);

  // Pre-fetch existing activity codes for this GP in a single query
  const incomingCodes = Array.from(
    new Set(value.map((item) => item.activityCode?.trim()).filter(Boolean))
  );
  const existingRows = incomingCodes.length
    ? await db.approvedActionPlanDetails.findMany({
        where: withGpScope({ activityCode: { in: incomingCodes } }, activeGpId),
        select: { activityCode: true },
      })
    : [];
  const existingCodes = new Set(existingRows.map((row) => row.activityCode));
  const seenInBatch = new Set<string>();

  const toCreate: z.infer<typeof actionplanschema>[] = [];

  for (const item of value) {
    const validated = actionplanschema.safeParse(item);
    if (!validated.success) {
      const msg = validated.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
      results.errors.push({ activityCode: item.activityCode || "UNKNOWN", error: msg });
      results.details.push({
        activityCode: item.activityCode || "UNKNOWN",
        status: "error",
        message: msg,
      });
      continue;
    }

    const code = validated.data.activityCode.trim();
    const totalFund =
      validated.data.generalFund + validated.data.scFund + validated.data.stFund;

    if (totalFund !== validated.data.estimatedCost) {
      const msg = `Fund mismatch: Gen+SC+ST (₹${totalFund.toLocaleString("en-IN")}) != Estimated Cost (₹${validated.data.estimatedCost.toLocaleString("en-IN")})`;
      results.errors.push({ activityCode: code, error: msg });
      results.details.push({
        activityCode: code,
        status: "error",
        message: msg,
      });
      continue;
    }

    if (existingCodes.has(code)) {
      results.skipped++;
      results.duplicates.push({
        activityCode: code,
        reason: "Already exists in this Gram Panchayat",
      });
      results.details.push({
        activityCode: code,
        status: "skipped",
        message: "Already exists in this Gram Panchayat",
      });
      continue;
    }

    if (seenInBatch.has(code)) {
      results.skipped++;
      results.duplicates.push({
        activityCode: code,
        reason: "Duplicate activity code within uploaded file",
      });
      results.details.push({
        activityCode: code,
        status: "skipped",
        message: "Duplicate activity code within uploaded file",
      });
      continue;
    }

    seenInBatch.add(code);
    toCreate.push({ ...validated.data, activityCode: code });
  }

  // Process valid unique items in batches
  const BATCH_SIZE = 50;

  for (let i = 0; i < toCreate.length; i += BATCH_SIZE) {
    const batch = toCreate.slice(i, i + BATCH_SIZE);

    const batchPromises = batch.map(async (item) => {
      try {
        await db.approvedActionPlanDetails.create({
          data: {
            financialYear: item.financialYear,
            themeName: item.themeName,
            activityCode: item.activityCode,
            activityName: item.activityName,
            activityDescription: item.activityDescription,
            activityFor: item.activityFor,
            sector: item.sector,
            locationofAsset: item.locationofAsset,
            estimatedCost: item.estimatedCost,
            totalduration: item.totalduration,
            schemeName: item.schemeName,
            generalFund: item.generalFund,
            scFund: item.scFund,
            stFund: item.stFund,
            fundType: item.fundType,
            upasamiti: item.upasamiti,
            focusArea: item.focusArea,
            workType: item.workType,
            componentType: item.componentType,
            gramSansad: item.gramSansad,
            sdgs: item.sdgs,
            beneficiariesSC: item.beneficiariesSC,
            beneficiariesST: item.beneficiariesST,
            beneficiariesGen: item.beneficiariesGen,
            unitType: item.unitType,
            totalUnit: item.totalUnit,
            implementedBy: item.implementedBy,
            remarks: item.remarks,
            ...(activeGpId ? { gpProfileId: activeGpId } : {}),
          },
        });
        results.created++;
        results.details.push({
          activityCode: item.activityCode,
          status: "created",
          message: "Successfully created",
        });
      } catch (error: any) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          results.skipped++;
          results.duplicates.push({
            activityCode: item.activityCode,
            reason: "Duplicate entry",
          });
          results.details.push({
            activityCode: item.activityCode,
            status: "skipped",
            message: "Duplicate entry",
          });
        } else {
          results.errors.push({
            activityCode: item.activityCode,
            error: error.message || "Unknown error",
          });
          results.details.push({
            activityCode: item.activityCode,
            status: "error",
            message: error.message || "Unknown error",
          });
        }
      }
    });

    await Promise.all(batchPromises);
  }

  console.log(
    `Bulk upload summary: ${results.created} created, ${results.skipped} skipped, ${results.errors.length} errors`
  );

  return results;
};

// Get upload statistics
export async function getUploadStats(gpProfileId?: string) {
  try {
    const activeGpId = await resolveAuthorizedGpProfileId(gpProfileId);
    const where = withGpScope({}, activeGpId);
    const total = await db.approvedActionPlanDetails.count({ where });
    const recent = await db.approvedActionPlanDetails.findMany({
      where,
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        activityCode: true,
        activityName: true,
        financialYear: true,
        schemeName: true,
        estimatedCost: true,
        createdAt: true
      }
    });
    
    return {
      total,
      recent
    };
  } catch (error) {
    console.error("Error getting upload stats:", error);
    return null;
  }
}

// Vendor registration with improvements
export async function vendorSchemaAction(values: VendorSchemaType) {
  const validatedFields = vendorSchema.safeParse(values);

  if (!validatedFields.success) {
    return {
      error: "Invalid fields!",
      details: validatedFields.error.flatten(),
    };
  }

  const { 
    name, 
    email, 
    mobileNumber, 
    gst, 
    pan, 
    tin, 
    postalAddress,
    agencyType,
    proprietorName 
  } = validatedFields.data;

  try {
    const activeGpId = await getActiveGpProfileId();
    const existingVendor = await db.agencyDetails.findFirst({
      where: withGpScope(
        { 
          OR: [
            { name },
            { email },
            { pan }
          ]
        },
        activeGpId
      ),
    });

    if (existingVendor) {
      return { 
        error: "Vendor with this name, email, or PAN already exists" 
      };
    }

    const newVendor = await db.agencyDetails.create({
      data: {
        name,
        email,
        mobileNumber,
        gst,
        pan,
        tin,
        contactDetails: postalAddress,
        agencyType,
        proprietorName,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      },
    });

    return { 
      success: `${agencyType === "FARM" ? "Farm" : "Vendor"} registered successfully`, 
      vendor: newVendor 
    };
  } catch (error) {
    console.error("Error in vendorSchemaAction:", error);
    return { error: "An unexpected error occurred while adding the vendor" };
  }
}

// Bulk vendor creation with improvements
export async function createBulkAgency(values: VendorSchemaType[]) {
  const results = {
    total: values.length,
    created: 0,
    skipped: 0,
    errors: [] as { vendor: string; error: string }[],
    details: [] as { vendor: string; status: 'created' | 'skipped' | 'error'; message: string }[]
  };

  for (const vendor of values) {
    try {
      const result = await vendorSchemaAction(vendor);
      if (result.error) {
        results.skipped++;
        results.errors.push({ vendor: vendor.name, error: result.error });
        results.details.push({
          vendor: vendor.name,
          status: 'skipped',
          message: result.error
        });
      } else {
        results.created++;
        results.details.push({
          vendor: vendor.name,
          status: 'created',
          message: result.success || "Created successfully"
        });
      }
    } catch (error: any) {
      results.errors.push({ vendor: vendor.name, error: error.message });
      results.details.push({
        vendor: vendor.name,
        status: 'error',
        message: error.message
      });
    }
  }

  return results;
}
