"use server"

import { db } from "@/lib/db"
import { currentUser } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context"

export async function createProcurementOrder(data: {
  orderNo: string,
  orderDate: Date,
  orderType: string,
  quotationId: string,
  agencyId: string,
  amount: number,
  deliveryDate?: Date,
  terms?: string
}) {
  try {
    const user = await currentUser()
    if (!user || !user.id) return { success: false, error: "Unauthorized" }

    const quotation = await db.procurementQuotation.findUnique({
      where: { id: data.quotationId },
      select: { gpProfileId: true },
    })
    const activeGpId = quotation?.gpProfileId || (await getActiveGpProfileId(user.gpProfileId))

    const order = await db.procurementOrder.create({
      data: {
        ...data,
        createdById: user.id,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      }
    })

    // Update quotation status
    await db.procurementQuotation.update({
      where: { id: data.quotationId },
      data: { status: "CLOSED" }
    })

    revalidatePath("/admindashboard/manage-quotation/orders")
    return { success: true, data: order }
  } catch (error) {
    console.error("Error creating order:", error)
    return { success: false, error: "Failed to create order" }
  }
}

export async function getOrders(gpProfileId?: string) {
  try {
    const activeGpId = await getActiveGpProfileId(gpProfileId)
    return await db.procurementOrder.findMany({
      where: withGpScope({}, activeGpId),
      include: {
        quotation: {
          include: { category: true }
        },
        agency: true,
        bills: true,
        certificate: true
      },
      orderBy: { orderDate: "desc" }
    })
  } catch (error) {
    console.error("Error fetching orders:", error)
    return []
  }
}

export async function getQuotationForOrder(quotationId: string) {
  try {
    return await db.procurementQuotation.findUnique({
      where: { id: quotationId },
      include: {
        category: true,
        bidders: {
          where: { rank: 1 },
          include: { agency: true }
        }
      }
    })
  } catch (error) {
    console.error("Error fetching quotation for order:", error)
    return null
  }
}
