"use server";

import { db } from "@/lib/db";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { getActiveTubewellLaborRates } from "./tubewell-labor-rate";
import { getActiveGPProfile, getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// ==========================================
// HELPERS
// ==========================================

function getYear() {
  return new Date().getFullYear();
}

/**
 * Extract the next serial number from the last numbered document,
 * e.g. "DGP-TW/WO/2025/003" → 4
 */
function nextSerial(lastNumber: string | null | undefined): number {
  if (!lastNumber) return 1;
  const last = parseInt(lastNumber.split("/").pop() ?? "0", 10);
  return isNaN(last) ? 1 : last + 1;
}

// ==========================================
// MISTRI ACTIONS
// ==========================================

export async function createMistri(data: {
  name: string;
  mobileNumber?: string;
  address?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  gpProfileId?: string;
}) {
  try {
    const activeGpId = await getActiveGpProfileId(data.gpProfileId);
    const { gpProfileId: _gp, ...mistriData } = data;
    const newMistri = await db.mistri.create({
      data: {
        ...mistriData,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      },
    });
    revalidateTag("mistris", "max");
    revalidatePath("/admindashboard/tubewell/mistri");
    return newMistri;
  } catch (error) {
    console.error("Error creating mistri:", error);
    throw new Error("Failed to create mistri");
  }
}

export async function updateMistri(
  id: string,
  data: {
    name: string;
    mobileNumber?: string;
    address?: string;
    isActive?: boolean;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
  }
) {
  try {
    const updated = await db.mistri.update({ where: { id }, data });
    revalidateTag("mistris", "max");
    revalidatePath("/admindashboard/tubewell/mistri");
    return updated;
  } catch (error) {
    console.error("Error updating mistri:", error);
    throw new Error("Failed to update mistri");
  }
}

const getCachedMistris = unstable_cache(
  async (gpProfileId: string | null) =>
    db.mistri.findMany({
      where: withGpScope({ isActive: true }, gpProfileId),
      orderBy: { name: "asc" },
    }),
  ["mistris"],
  { tags: ["mistris"] }
);

export async function getMistris(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return getCachedMistris(activeGpId);
}

// ==========================================
// MATERIAL & STOCK ACTIONS
// ==========================================

export async function createTubewellMaterial(data: {
  name: string;
  bengaliName?: string;
  unit: string;
  rate: number;
  stock?: number;
  gpProfileId?: string;
}) {
  try {
    const activeGpId = await getActiveGpProfileId(data.gpProfileId);
    const { gpProfileId: _gp, ...materialData } = data;
    const material = await db.tubewellMaterial.create({
      data: {
        ...materialData,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        stockLogs: data.stock
          ? {
              create: {
                transactionType: "IN",
                quantity: data.stock,
                rate: data.rate,
                remarks: "Initial Stock",
                ...(activeGpId ? { gpProfileId: activeGpId } : {}),
              },
            }
          : undefined,
      },
    });
    revalidateTag("materials", "max");
    revalidatePath("/admindashboard/tubewell/materials");
    return material;
  } catch (error) {
    console.error("Error creating material:", error);
    throw new Error("Failed to create material");
  }
}

export async function updateTubewellMaterial(
  id: string,
  data: { name: string; bengaliName?: string; unit: string; rate: number; isActive?: boolean }
) {
  try {
    const updated = await db.tubewellMaterial.update({ where: { id }, data });
    revalidateTag("materials", "max");
    revalidatePath("/admindashboard/tubewell/materials");
    return updated;
  } catch (error) {
    console.error("Error updating material:", error);
    throw new Error("Failed to update material");
  }
}

export async function addStockToMaterial(
  materialId: string,
  quantity: number,
  rate: number,
  remarks: string
) {
  try {
    const updatedMaterial = await db.tubewellMaterial.update({
      where: { id: materialId },
      data: {
        stock: { increment: quantity },
        stockLogs: {
          create: { transactionType: "IN", quantity, rate, remarks },
        },
      },
    });
    revalidateTag("materials", "max");
    revalidatePath("/admindashboard/tubewell/materials");
    return updatedMaterial;
  } catch (error) {
    console.error("Error adding stock:", error);
    throw new Error("Failed to add stock");
  }
}

export async function getTubewellMaterials(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return db.tubewellMaterial.findMany({
    where: withGpScope({ isActive: true }, activeGpId),
    orderBy: { name: "asc" },
  });
}

export async function getStockLogs(materialId?: string, gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return db.tubewellStockLog.findMany({
    where: withGpScope(materialId ? { materialId } : {}, activeGpId),
    include: { material: true },
    orderBy: { createdAt: "desc" },
  });
}

// ==========================================
// TUBEWELL SUMMARY ACTIONS
// ==========================================

export interface MouzaTubewellSummary {
  mouza: string;
  total: number;
  working: number;
  defective: number;
  abandoned: number;
}

export async function getMouzaWiseTubewellSummary(
  gpProfileId?: string
): Promise<MouzaTubewellSummary[]> {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  const tubewells = await db.tubewell.findMany({
    where: withGpScope({}, activeGpId),
    select: {
      mouza: true,
      condition: true,
    },
  });

  const summaryMap = new Map<string, MouzaTubewellSummary>();

  for (const tubewell of tubewells) {
    const mouza = tubewell.mouza?.trim() || "Unspecified";
    let entry = summaryMap.get(mouza);

    if (!entry) {
      entry = {
        mouza,
        total: 0,
        working: 0,
        defective: 0,
        abandoned: 0,
      };
      summaryMap.set(mouza, entry);
    }

    entry.total += 1;

    if (tubewell.condition === "WORKING") entry.working += 1;
    else if (tubewell.condition === "DEFECTIVE") entry.defective += 1;
    else if (tubewell.condition === "ABANDONED") entry.abandoned += 1;
  }

  return [...summaryMap.values()].sort((a, b) => a.mouza.localeCompare(b.mouza));
}

// ==========================================
// REPAIR REQUEST ACTIONS
// ==========================================

export async function submitRepairRequest(data: {
  citizenName: string;
  mobileNumber?: string;
  address: string;
  problemDetails?: string;
  mouza: string;
  tubewellId?: string;
  gpProfileId?: string;
}) {
  try {
    const activeGpId = await getActiveGpProfileId(data.gpProfileId);
    const { gpProfileId: _gp, ...reqData } = data;
    const request = await db.tubewellRepairRequest.create({
      data: {
        ...reqData,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      },
    });
    revalidateTag("repair-requests", "max");
    revalidatePath("/admindashboard/tubewell/requests");
    return request;
  } catch (error) {
    console.error("Error submitting repair request:", error);
    throw new Error("Failed to submit request");
  }
}

export async function updateRepairRequestStatus(
  id: string,
  status: "PENDING" | "APPROVED" | "WORK_ORDER_ISSUED" | "COMPLETED" | "REJECTED"
) {
  try {
    const updated = await db.tubewellRepairRequest.update({
      where: { id },
      data: { status },
    });
    revalidateTag("repair-requests", "max");
    revalidatePath("/admindashboard/tubewell/requests");
    return updated;
  } catch (error) {
    console.error("Error updating request status:", error);
    throw new Error("Failed to update status");
  }
}

const getCachedRepairRequests = unstable_cache(
  async (gpProfileId: string | null) =>
    db.tubewellRepairRequest.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: { createdAt: "desc" },
    }),
  ["repair-requests"],
  { tags: ["repair-requests"] }
);

export async function getRepairRequests(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return getCachedRepairRequests(activeGpId);
}

export async function getApprovedRepairRequests(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return db.tubewellRepairRequest.findMany({
    where: withGpScope(
      {
        status: "APPROVED",
      },
      activeGpId
    ),
    orderBy: { createdAt: "desc" },
  });
}

// ==========================================
// WORK ORDER ACTIONS
// ==========================================

export async function createWorkOrder(data: {
  requestId?: string;
  mistriId: string;
  materials: { materialId: string; quantity: number; rate: number }[];
  gpProfileId?: string;
}) {
  if (!data.materials || data.materials.length === 0) {
    throw new Error("Add at least one material before issuing work order.");
  }

  const year = getYear();
  const activeGpId = await getActiveGpProfileId(data.gpProfileId);
  const gpInfo = await getActiveGPProfile(activeGpId);
  const gpPrefix = (gpInfo.gpshortname || gpInfo.gpcode || "GP").trim().replace(/[^A-Za-z0-9_-]/g, "");

  const lastOrder = await db.tubewellWorkOrder.findFirst({
    where: withGpScope(
      {
        OR: [
          { orderNumber: { startsWith: `${gpPrefix}-TW/WO/${year}/` } },
          { orderNumber: { startsWith: `DGP-TW/WO/${year}/` } },
        ],
      },
      activeGpId
    ),
    orderBy: { orderNumber: "desc" },
    select: { orderNumber: true },
  });

  const orderNumber = `${gpPrefix}-TW/WO/${year}/${String(nextSerial(lastOrder?.orderNumber)).padStart(3, "0")}`;

  const order = await db.$transaction(
    async (tx) => {
      if (data.requestId) {
        const existing = await tx.tubewellWorkOrder.findFirst({
          where: { requestId: data.requestId },
          select: { id: true },
        });
        if (existing) throw new Error("Work order already exists.");
      }

      const order = await tx.tubewellWorkOrder.create({
        data: {
          orderNumber,
          requestId: data.requestId ?? null,
          mistriId: data.mistriId,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        },
      });

      await tx.tubewellOrderMaterial.createMany({
        data: data.materials.map((m) => ({
          workOrderId: order.id,
          materialId: m.materialId,
          quantity: m.quantity,
          rate: m.rate,
          ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        })),
      });

      await Promise.all(
        data.materials.map((m) =>
          tx.tubewellMaterial.update({
            where: { id: m.materialId },
            data: {
              stock: { decrement: m.quantity },
              stockLogs: {
                create: {
                  transactionType: "OUT",
                  quantity: m.quantity,
                  rate: m.rate,
                  remarks: `Issued for Work Order ${orderNumber}`,
                  referenceId: order.id,
                  ...(activeGpId ? { gpProfileId: activeGpId } : {}),
                },
              },
            },
          })
        )
      );

      if (data.requestId) {
        await tx.tubewellRepairRequest.update({
          where: { id: data.requestId },
          data: { status: "WORK_ORDER_ISSUED" },
        });
      }

      return order;
    },
    { timeout: 15000, maxWait: 10000 }
  );

  revalidateTag("materials", "max");
  revalidateTag("repair-requests", "max");
  revalidatePath("/admindashboard/tubewell/work-orders");
  revalidatePath("/admindashboard/tubewell/requests");

  return order;
}

export async function addMaterialToWorkOrder(
  workOrderId: string,
  materialId: string,
  quantity: number
) {
  try {
    const [material, order] = await Promise.all([
      db.tubewellMaterial.findUnique({ where: { id: materialId } }),
      db.tubewellWorkOrder.findUnique({ where: { id: workOrderId }, select: { id: true, orderNumber: true } }),
    ]);

    if (!material) throw new Error("Material not found");
    if (!order) throw new Error("Work order not found");
    if (material.stock < quantity) throw new Error(`Not enough stock. Only ${material.stock} left.`);

    const result = await db.$transaction(async (tx) => {
      const orderMaterial = await tx.tubewellOrderMaterial.create({
        data: { workOrderId, materialId, quantity, rate: material.rate },
      });

      await tx.tubewellMaterial.update({
        where: { id: materialId },
        data: {
          stock: { decrement: quantity },
          stockLogs: {
            create: {
              transactionType: "OUT",
              quantity,
              rate: material.rate,
              remarks: `Issued for Work Order ${order.orderNumber}`,
              referenceId: order.id,
            },
          },
        },
      });

      return orderMaterial;
    });

    revalidateTag("materials", "max");
    revalidatePath("/admindashboard/tubewell/work-orders");
    revalidatePath("/admindashboard/tubewell/materials");
    return result;
  } catch (error: any) {
    console.error("Error adding material to work order:", error);
    throw new Error(error.message || "Failed to add material");
  }
}

export async function removeMaterialFromWorkOrder(orderMaterialId: string) {
  try {
    const orderMaterial = await db.tubewellOrderMaterial.findUnique({
      where: { id: orderMaterialId },
      include: { workOrder: { select: { id: true, orderNumber: true } } },
    });

    if (!orderMaterial) throw new Error("Order material not found");

    await db.$transaction(
      async (tx) => {
        await tx.tubewellMaterial.update({
          where: { id: orderMaterial.materialId },
          data: {
            stock: { increment: orderMaterial.quantity },
            stockLogs: {
              create: {
                transactionType: "IN",
                quantity: orderMaterial.quantity,
                rate: orderMaterial.rate,
                remarks: `Restored from Work Order ${orderMaterial.workOrder.orderNumber}`,
                referenceId: orderMaterial.workOrderId,
              },
            },
          },
        });

        await tx.tubewellOrderMaterial.delete({ where: { id: orderMaterialId } });
      },
      { timeout: 15000 }
    );

    revalidateTag("materials", "max");
    revalidateTag("work-orders", "max");
    revalidateTag("repair-requests", "max");
    revalidatePath("/admindashboard/tubewell/work-orders");
    return true;
  } catch (error: any) {
    console.error("Error removing material from work order:", error);
    throw new Error(error.message || "Failed to remove material");
  }
}

export async function deleteWorkOrder(id: string) {
  try {
    const workOrder = await db.tubewellWorkOrder.findUnique({
      where: { id },
      include: { materials: true },
    });

    if (!workOrder) throw new Error("Work order not found");

    await db.$transaction(
      async (tx) => {
        await Promise.all(
          workOrder.materials.map((m) =>
            tx.tubewellMaterial.update({
              where: { id: m.materialId },
              data: {
                stock: { increment: m.quantity },
                stockLogs: {
                  create: {
                    transactionType: "IN",
                    quantity: m.quantity,
                    rate: m.rate,
                    remarks: `Stock restored from deleted Work Order ${workOrder.orderNumber}`,
                    referenceId: workOrder.id,
                  },
                },
              },
            })
          )
        );

        await Promise.all([
          tx.tubewellOrderMaterial.deleteMany({ where: { workOrderId: id } }),
          workOrder.requestId
            ? tx.tubewellRepairRequest.update({
                where: { id: workOrder.requestId },
                data: { status: "APPROVED" },
              })
            : Promise.resolve(),
        ]);

        await tx.tubewellWorkOrder.delete({ where: { id } });
      },
      { timeout: 20000 }
    );

    revalidateTag("materials", "max");
    revalidateTag("work-orders", "max");
    revalidateTag("repair-requests", "max");
    revalidatePath("/admindashboard/tubewell/work-orders");
    revalidatePath("/admindashboard/tubewell/materials");
    revalidatePath("/admindashboard/tubewell/requests");
    return true;
  } catch (error: any) {
    console.error("Error deleting work order:", error);
    throw new Error(error.message || "Failed to delete work order");
  }
}

export async function updateWorkOrderStatus(
  id: string,
  status: "ISSUED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED",
  masterRollData?: {
    nameOfPlace: string;
    villageSansad: string;
    items: { workType: string; quantity: number }[];
  }
) {
  try {
    const data: Record<string, unknown> = { status };

    if (status === "COMPLETED") {
      data.completionDate = new Date();

      if (masterRollData) {
        const activeRates = await getActiveTubewellLaborRates();

        let total = 0;
        const itemsToCreate = masterRollData.items.map((item) => {
          const rate = activeRates[item.workType] ?? 0;
          const itemTotal = item.quantity * rate;
          total += itemTotal;
          return { workType: item.workType, quantity: item.quantity, rate, total: itemTotal };
        });

        const [, updated] = await Promise.all([
          db.tubewellMasterRollEntry.create({
            data: {
              workOrderId: id,
              nameOfPlace: masterRollData.nameOfPlace,
              villageSansad: masterRollData.villageSansad,
              total,
              items: { create: itemsToCreate },
            },
          }),
          db.tubewellWorkOrder.update({ where: { id }, data }),
        ]);

        revalidateTag("work-orders", "max");
        revalidatePath("/admindashboard/tubewell/work-orders");
        return updated;
      }
    }

    const updated = await db.tubewellWorkOrder.update({ where: { id }, data });
    revalidateTag("work-orders", "max");
    revalidatePath("/admindashboard/tubewell/work-orders");
    return updated;
  } catch (error: any) {
    console.error("Error updating work order status:", error);
    throw new Error(error.message || "Failed to update status");
  }
}

const getCachedWorkOrders = unstable_cache(
  async (gpProfileId: string | null) =>
    db.tubewellWorkOrder.findMany({
      where: withGpScope({}, gpProfileId),
      include: {
        mistri: true,
        request: true,
        materials: { include: { material: true } },
        masterRollEntries: { include: { items: true } },
      },
    }),
  ["work-orders"],
  { tags: ["work-orders"] }
);

export async function getWorkOrders(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return getCachedWorkOrders(activeGpId);
}

// ==========================================
// BILLING (MUSTOR) ACTIONS
// ==========================================

export async function generateBill(
  workOrderIds: string | string[],
  gpProfileId?: string
) {
  const ids = Array.isArray(workOrderIds) ? workOrderIds : [workOrderIds];
  const year = getYear();
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  const gpInfo = await getActiveGPProfile(activeGpId);
  const gpPrefix = (gpInfo.gpshortname || gpInfo.gpcode || "GP").trim().replace(/[^A-Za-z0-9_-]/g, "");

  const [lastBill, orders] = await Promise.all([
    db.tubewellBill.findFirst({
      where: withGpScope(
        {
          OR: [
            { billNumber: { startsWith: `${gpPrefix}-TW/BILL/${year}/` } },
            { billNumber: { startsWith: `DGP-TW/BILL/${year}/` } },
          ],
        },
        activeGpId
      ),
      orderBy: { billNumber: "desc" },
      select: { billNumber: true },
    }),
    db.tubewellWorkOrder.findMany({
      where: { id: { in: ids } },
      select: {
        mustiAmount: true,
        materials: { select: { quantity: true, rate: true } },
      },
    }),
  ]);

  const billNumber = `${gpPrefix}-TW/BILL/${year}/${String(nextSerial(lastBill?.billNumber)).padStart(3, "0")}`;

  let totalMaterialCost = 0;
  let totalLaborCost = 0;
  for (const order of orders) {
    totalMaterialCost += order.materials.reduce((a, m) => a + m.quantity * m.rate, 0);
    totalLaborCost += order.mustiAmount;
  }

  const result = await db.tubewellBill.create({
    data: {
      billNumber,
      totalMaterialCost,
      totalLaborCost,
      netAmount: totalMaterialCost + totalLaborCost,
      workOrders: { connect: ids.map((id) => ({ id })) },
      ...(activeGpId ? { gpProfile: { connect: { id: activeGpId } } } : {}),
    },
  });

  revalidateTag("bills", "max");
  revalidatePath("/admindashboard/tubewell/bills");
  return result;
}

const getCachedBills = unstable_cache(
  async (gpProfileId: string | null) =>
    db.tubewellBill.findMany({
      where: withGpScope({}, gpProfileId),
      include: {
        workOrders: {
          select: {
            orderNumber: true,
            mistri: { select: { name: true } },
            request: { select: { citizenName: true } },
          },
        },
      },
      orderBy: { billDate: "desc" },
    }),
  ["bills"],
  { tags: ["bills"] }
);

export async function getBills(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return getCachedBills(activeGpId);
}

export async function updateBillStatus(
  id: string,
  status: "GENERATED" | "PAID" | "CANCELLED"
) {
  try {
    const updated = await db.tubewellBill.update({
      where: { id },
      data: { status },
    });

    revalidatePath("/admindashboard/tubewell/bills");
    return updated;
  } catch (error: any) {
    console.error("Error updating bill status:", error);
    throw new Error(error.message || "Failed to update bill status");
  }
}

// ==========================================
// MASTER ROLL ACTIONS
// ==========================================

export async function addMasterRollEntry(
  workOrderId: string,
  data: {
    nameOfPlace: string;
    villageSansad: string;
    items: { workType: string; quantity: number }[];
  }
) {
  const workOrder = await db.tubewellWorkOrder.findUnique({
    where: { id: workOrderId },
    select: { gpProfileId: true },
  });
  const activeGpId = workOrder?.gpProfileId || (await getActiveGpProfileId());
  const activeRates = await getActiveTubewellLaborRates(activeGpId || undefined);

  let total = 0;
  const itemsToCreate = data.items.map((item) => {
    const rate = activeRates[item.workType] ?? 0;
    const itemTotal = item.quantity * rate;
    total += itemTotal;
    return { workType: item.workType, quantity: item.quantity, rate, total: itemTotal };
  });

  const entry = await db.tubewellMasterRollEntry.create({
    data: {
      workOrderId,
      nameOfPlace: data.nameOfPlace,
      villageSansad: data.villageSansad,
      total,
      ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      items: { create: itemsToCreate },
    },
  });

  revalidatePath("/admindashboard/tubewell/work-orders");
  revalidatePath(`/admindashboard/tubewell/work-orders/${workOrderId}`);
  return entry;
}

export async function removeMasterRollEntry(id: string, workOrderId: string) {
  await db.tubewellMasterRollEntry.delete({ where: { id } });
  revalidatePath("/admindashboard/tubewell/work-orders");
  revalidatePath(`/admindashboard/tubewell/work-orders/${workOrderId}`);
  return true;
}

export async function getMasterRollEntries(workOrderId: string) {
  return db.tubewellMasterRollEntry.findMany({
    where: { workOrderId },
    include: { items: true },
    orderBy: { id: "asc" },
  });
}

// ==========================================
// STOCK ADJUSTMENT ACTIONS
// ==========================================

/**
 * Adjust stock for an active (ISSUED / IN_PROGRESS) work order.
 * Each adjustment is either:
 *   type "ADD"    → issue more stock to the order (decrement material stock)
 *   type "RETURN" → return unused stock from the order (increment material stock)
 */
export async function adjustWorkOrderStock(
  workOrderId: string,
  adjustments: {
    orderMaterialId?: string;
    materialId: string;
    quantity: number;
    type: "ADD" | "RETURN";
  }[]
) {
  if (!adjustments.length) throw new Error("No adjustments provided.");

  const order = await db.tubewellWorkOrder.findUnique({
    where: { id: workOrderId },
    select: { id: true, orderNumber: true, status: true },
  });
  if (!order) throw new Error("Work order not found.");
  if (order.status === "COMPLETED" || order.status === "CANCELLED")
    throw new Error("Cannot adjust stock for a completed or cancelled work order.");

  const materialIds = [...new Set(adjustments.map((a) => a.materialId))];
  const materials = await db.tubewellMaterial.findMany({
    where: { id: { in: materialIds } },
    select: { id: true, stock: true, rate: true },
  });
  const matMap = Object.fromEntries(materials.map((m) => [m.id, m]));

  for (const adj of adjustments) {
    if (adj.type === "ADD") {
      const mat = matMap[adj.materialId];
      if (!mat) throw new Error(`Material not found: ${adj.materialId}`);
      if (mat.stock < adj.quantity)
        throw new Error(
          `Not enough stock for material. Only ${mat.stock} available.`
        );
    }
  }

  await db.$transaction(
    async (tx) => {
      for (const adj of adjustments) {
        const mat = matMap[adj.materialId];
        const rate = mat?.rate ?? 0;

        if (adj.type === "ADD") {
          if (adj.orderMaterialId) {
            await tx.tubewellOrderMaterial.update({
              where: { id: adj.orderMaterialId },
              data: { quantity: { increment: adj.quantity } },
            });
          } else {
            await tx.tubewellOrderMaterial.create({
              data: {
                workOrderId,
                materialId: adj.materialId,
                quantity: adj.quantity,
                rate,
              },
            });
          }

          await tx.tubewellMaterial.update({
            where: { id: adj.materialId },
            data: {
              stock: { decrement: adj.quantity },
              stockLogs: {
                create: {
                  transactionType: "OUT",
                  quantity: adj.quantity,
                  rate,
                  remarks: `Additional issue for Work Order ${order.orderNumber}`,
                  referenceId: workOrderId,
                },
              },
            },
          });
        } else {
          if (adj.orderMaterialId) {
            const om = await tx.tubewellOrderMaterial.findUnique({
              where: { id: adj.orderMaterialId },
              select: { quantity: true },
            });
            if (!om) throw new Error("Order material record not found.");
            const newQty = om.quantity - adj.quantity;
            if (newQty < 0)
              throw new Error("Return quantity exceeds issued quantity.");

            if (newQty === 0) {
              await tx.tubewellOrderMaterial.delete({
                where: { id: adj.orderMaterialId },
              });
            } else {
              await tx.tubewellOrderMaterial.update({
                where: { id: adj.orderMaterialId },
                data: { quantity: newQty },
              });
            }
          }

          await tx.tubewellMaterial.update({
            where: { id: adj.materialId },
            data: {
              stock: { increment: adj.quantity },
              stockLogs: {
                create: {
                  transactionType: "IN",
                  quantity: adj.quantity,
                  rate,
                  remarks: `Returned to stock from Work Order ${order.orderNumber}`,
                  referenceId: workOrderId,
                },
              },
            },
          });
        }
      }
    },
    { timeout: 20000 }
  );

  revalidateTag("materials", "work-orders");
  revalidateTag("work-orders", "materials");
  revalidatePath("/admindashboard/tubewell/work-orders");
  revalidatePath("/admindashboard/tubewell/materials");
  return true;
}

// ==========================================
// TUBEWELL REGISTER ACTIONS
// ==========================================

export async function createTubewell(data: {
  tubewellNo?: string;
  tubewellType: "MARK_II" | "ORDINARY" | "SUBMERSIBLE" | "MINI_PIPED";
  condition: "WORKING" | "DEFECTIVE" | "ABANDONED";
  landmark: string;
  latitude: number;
  longitude: number;
  mouza: string;
  mouzaId?: string;
  sansad?: string;
  ward?: string;
  installYear?: number;
  remarks?: string;
  imageUrl?: string;
  imagePublicId?: string;
  gpProfileId?: string;
}) {
  try {
    const year = getYear();
    const activeGpId = await getActiveGpProfileId(data.gpProfileId);
    const gpInfo = await getActiveGPProfile(activeGpId);
    const gpPrefix = (gpInfo.gpshortname || gpInfo.gpcode || "GP").trim().replace(/[^A-Za-z0-9_-]/g, "");
    let tubewellNo = data.tubewellNo;
    if (!tubewellNo) {
      const last = await db.tubewell.findFirst({
        where: withGpScope(
          {
            OR: [
              { tubewellNo: { startsWith: `${gpPrefix}-TW/${year}/` } },
              { tubewellNo: { startsWith: `DGP-TW/${year}/` } },
            ],
          },
          activeGpId
        ),
        orderBy: { tubewellNo: "desc" },
        select: { tubewellNo: true },
      });
      tubewellNo = `${gpPrefix}-TW/${year}/${String(nextSerial(last?.tubewellNo)).padStart(3, "0")}`;
    }

    const { mouzaId, gpProfileId: _gp, ...rest } = data;
    const tubewell = await db.tubewell.create({
      data: {
        ...rest,
        ...(mouzaId && mouzaId.trim() !== "" ? { mouzaId } : {}),
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
        tubewellNo,
      },
    });
    revalidateTag("tubewells", "max");
    revalidatePath("/admindashboard/tubewell/register");
    revalidatePath("/admindashboard/tubewell/survey");
    return tubewell;
  } catch (error) {
    console.error("Error creating tubewell:", error);
    throw new Error("Failed to create tubewell. Number may already exist.");
  }
}

export async function updateTubewell(
  id: string,
  data: {
    tubewellNo?: string;
    tubewellType?: "MARK_II" | "ORDINARY" | "SUBMERSIBLE" | "MINI_PIPED";
    condition?: "WORKING" | "DEFECTIVE" | "ABANDONED";
    landmark?: string;
    latitude?: number;
    longitude?: number;
    mouza?: string;
    mouzaId?: string;
    sansad?: string;
    ward?: string;
    installYear?: number;
    remarks?: string;
    imageUrl?: string;
    imagePublicId?: string;
  }
) {
  try {
    const { mouzaId, ...rest } = data;
    const updated = await db.tubewell.update({
      where: { id },
      data: {
        ...rest,
        ...(mouzaId !== undefined
          ? { mouzaId: mouzaId && mouzaId.trim() !== "" ? mouzaId : null }
          : {}),
      },
    });
    revalidateTag("tubewells", "max");
    revalidatePath("/admindashboard/tubewell/register");
    revalidatePath("/admindashboard/tubewell/survey");
    return updated;
  } catch (error) {
    console.error("Error updating tubewell:", error);
    throw new Error("Failed to update tubewell");
  }
}

export async function deleteTubewell(id: string) {
  try {
    await db.tubewell.delete({ where: { id } });
    revalidateTag("tubewells", "max");
    revalidatePath("/admindashboard/tubewell/register");
    return true;
  } catch (error) {
    console.error("Error deleting tubewell:", error);
    throw new Error("Failed to delete tubewell");
  }
}

const getCachedTubewells = unstable_cache(
  async (gpProfileId: string | null) =>
    db.tubewell.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: { createdAt: "desc" },
    }),
  ["tubewells"],
  { tags: ["tubewells"] }
);

export async function getTubewells(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  return getCachedTubewells(activeGpId);
}

export async function getTubewellById(id: string) {
  return db.tubewell.findUnique({ where: { id } });
}

// ==========================================
// DASHBOARD STATS
// ==========================================

export async function getTubewellDashboardStats(gpProfileId?: string) {
  const activeGpId = await getActiveGpProfileId(gpProfileId);
  const [
    totalTubewells,
    defectiveTubewells,
    activeRepairRequests,
    pendingWorkOrders,
    totalMaterialTypes,
    lowStockCount,
    activeMistris,
    totalBillsAmount,
    completedThisMonth,
  ] = await Promise.all([
    db.tubewell.count({ where: withGpScope({}, activeGpId) }),
    db.tubewell.count({ where: withGpScope({ condition: "DEFECTIVE" }, activeGpId) }),
    db.tubewellRepairRequest.count({
      where: withGpScope(
        {
          status: { in: ["PENDING", "APPROVED", "WORK_ORDER_ISSUED"] },
        },
        activeGpId
      ),
    }),
    db.tubewellWorkOrder.count({
      where: withGpScope({ status: { in: ["ISSUED", "IN_PROGRESS"] } }, activeGpId),
    }),
    db.tubewellMaterial.count({ where: withGpScope({ isActive: true }, activeGpId) }),
    db.tubewellMaterial.count({
      where: withGpScope({ isActive: true, stock: { lte: 10 } }, activeGpId),
    }),
    db.mistri.count({ where: withGpScope({ isActive: true }, activeGpId) }),
    db.tubewellBill.aggregate({
      where: withGpScope({ status: "PAID" }, activeGpId),
      _sum: { netAmount: true },
    }),
    db.tubewellWorkOrder.count({
      where: withGpScope(
        {
          status: "COMPLETED",
          completionDate: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
        activeGpId
      ),
    }),
  ]);

  return {
    totalTubewells,
    defectiveTubewells,
    workingTubewells: totalTubewells - defectiveTubewells,
    activeRepairRequests,
    pendingWorkOrders,
    totalMaterialTypes,
    lowStockCount,
    activeMistris,
    totalPaidAmount: totalBillsAmount._sum.netAmount ?? 0,
    completedThisMonth,
  };
}
