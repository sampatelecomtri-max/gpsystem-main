"use server";

import { db } from "@/lib/db";
import { form36Schema } from "@/schema/form36";
import { normalizeFundName } from "@/types/budget-row";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// ---------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------

export async function saveForm36Budget(
  data: z.infer<typeof form36Schema>,
  gpProfileId?: string
) {
  try {
    const validatedData = form36Schema.parse(data);
    const activeGpId = await getActiveGpProfileId(gpProfileId);

    const existing = await db.form36Budget.findFirst({
      where: withGpScope(
        {
          financialYear: validatedData.financialYear,
          fundName: validatedData.fundName,
        },
        activeGpId
      ),
    });

    const result = existing
      ? await db.form36Budget.update({
          where: { id: existing.id },
          data: {
            precedingYearActual: validatedData.precedingYearActual,
            currentYearEstimate: validatedData.currentYearEstimate,
            nextYearEstimate: validatedData.nextYearEstimate,
            remarks: validatedData.remarks,
          },
        })
      : await db.form36Budget.create({
          data: {
            financialYear: validatedData.financialYear,
            fundName: validatedData.fundName,
            precedingYearActual: validatedData.precedingYearActual,
            currentYearEstimate: validatedData.currentYearEstimate,
            nextYearEstimate: validatedData.nextYearEstimate,
            remarks: validatedData.remarks,
            ...(activeGpId ? { gpProfileId: activeGpId } : {}),
          },
        });

    revalidatePath("/admindashboard/reports/form-36");
    return { success: true, data: result };
  } catch (error) {
    console.error("Error saving Form-36 budget data:", error);

    if (error instanceof z.ZodError) {
      return {
        success: false,
        error: `Validation failed: ${error.errors.map((e) => e.message).join(", ")}`,
      };
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save data",
    };
  }
}

// ---------------------------------------------------------------------------
// Fetch
// ---------------------------------------------------------------------------

export async function getForm36Budget(
  financialYear: string,
  gpProfileId?: string
) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const data = await db.form36Budget.findMany({
      where: withGpScope({ financialYear: financialYear.trim() }, activeGpId),
      // Order by creation so restored rows respect the STATUTORY_FUNDS structure
      orderBy: { createdAt: "asc" },
    });
    return { success: true, data };
  } catch (error) {
    console.error("Error fetching Form-36 budget data:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch data",
      data: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Auto-fill
// ---------------------------------------------------------------------------

export async function getForm36AutoFillData(
  currentFinancialYear: string,
  gpProfileId?: string
) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId);
    const startYear = parseInt(currentFinancialYear.split("-")[0]);
    const precedingYear = `${startYear - 1}-${startYear}`;
    const nextYear1 = `${startYear + 1}-${startYear + 2}`;
    const nextYear2 = `${startYear + 1}-${(startYear + 2).toString().slice(2)}`;

    const [ccerActuals, budgetCurrent, plans] = await Promise.all([
      db.ccerActuals.findMany({
        where: withGpScope({ financialYear: precedingYear }, activeGpId),
      }),
      db.budgetEntry.findMany({
        where: withGpScope(
          { financialYear: currentFinancialYear, budgetType: "CURRENT_YEAR" },
          activeGpId
        ),
      }),
      db.approvedActionPlanDetails.findMany({
        where: withGpScope(
          { financialYear: { in: [nextYear1, nextYear2] } },
          activeGpId
        ),
      }),
    ]);

    // Map ccer receipts by fund name
    const ccerMap = new Map<string, number>();
    for (const c of ccerActuals) {
      ccerMap.set(c.fundName, (ccerMap.get(c.fundName) ?? 0) + (c.receipts ?? 0));
    }

    const estimateMapCurrent = new Map<string, number>();
    for (const b of budgetCurrent) {
      estimateMapCurrent.set(b.fundName, (estimateMapCurrent.get(b.fundName) ?? 0) + (b.receipts ?? 0));
    }

    const estimateMapNext = new Map<string, number>();
    for (const plan of plans) {
      const shortFundName = normalizeFundName(plan.schemeName);
      estimateMapNext.set(shortFundName, (estimateMapNext.get(shortFundName) ?? 0) + (plan.estimatedCost ?? 0));
    }

    return {
      success: true,
      data: {
        precedingYear,
        nextYear: nextYear1,
        ccerMap: Object.fromEntries(ccerMap),
        estimateMapCurrent: Object.fromEntries(estimateMapCurrent),
        estimateMapNext: Object.fromEntries(estimateMapNext),
      },
    };
  } catch (error) {
    console.error("Error auto-filling Form-36 budget data:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to auto-fill data",
    };
  }
}
