"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { getActiveGPProfile, getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// Temporary auth mock until I check how auth works
const currentUser = async () => {
    // try to use next-auth session
    try {
        const { auth } = await import("@/auth");
        const session = await auth();
        return session?.user;
    } catch {
        return { id: undefined };
    }
}

export const createVoucher = async (data: any) => {
  try {
    const user = await currentUser();
    const activeGpId = await getActiveGpProfileId(data?.gpProfileId || (user as any)?.gpProfileId);
    const gpInfo = await getActiveGPProfile(activeGpId);
    const gpPrefix = (gpInfo.gpshortname || gpInfo.gpcode || "").trim().replace(/[^A-Za-z0-9_-]/g, "");
    
    // Auto generate voucher ID if not provided
    const voucherDate = data.voucherDate ? new Date(data.voucherDate) : new Date();
    const year = voucherDate.getFullYear().toString().slice(-2);
    const nextYear = (voucherDate.getFullYear() + 1).toString().slice(-2);
    const datePrefix = `${year}${nextYear}R`; // e.g., 2526R
    const prefix = gpPrefix ? `${gpPrefix}-${datePrefix}` : datePrefix;
    
    // Get last voucher to increment ID within GP
    const lastVoucher = await db.voucher.findFirst({
      where: withGpScope(
        {
          voucherId: {
            startsWith: prefix
          }
        },
        activeGpId
      ),
      orderBy: {
        createdAt: 'desc'
      }
    });

    let newSequence = 1;
    if (lastVoucher && lastVoucher.voucherId) {
      const lastSeq = parseInt(lastVoucher.voucherId.replace(prefix, ''));
      if (!isNaN(lastSeq)) {
        newSequence = lastSeq + 1;
      }
    }
    
    const voucherId = `${prefix}${newSequence.toString().padStart(6, '0')}`;
    const voucherNo = data.voucherNo || `XXXXXXXXXXX`;

    // Create AccountHead if not exists or use existing
    let accountHeadId = data.accountHeadId;
    if (!accountHeadId && data.headOfAccount && data.accountCode) {
       const existingHead = await db.accountHead.findUnique({
          where: { accountCode: data.accountCode }
       });
       if (existingHead) {
          accountHeadId = existingHead.id;
       } else {
          const newHead = await db.accountHead.create({
             data: {
                headOfAccount: data.headOfAccount,
                accountCode: data.accountCode,
                description: data.accountCodeDesc || "",
                nationalAccountCode: data.nationalAccountCode || "",
                ...(activeGpId ? { gpProfileId: activeGpId } : {}),
             }
          });
          accountHeadId = newHead.id;
       }
    }

    const newVoucher = await db.voucher.create({
      data: {
        voucherType: data.voucherType || "CREDIT",
        voucherId,
        voucherNo,
        voucherDate,
        accountHeadId,
        receivedFrom: data.receivedFrom,
        address: data.address,
        description: data.description,
        amount: parseFloat(data.amount),
        amountInWords: data.amountInWords,
        allotmentNo: data.allotmentNo,
        drawnOn: data.drawnOn,
        enteredById: user?.id,
        ...(activeGpId ? { gpProfileId: activeGpId } : {}),
      }
    });

    revalidatePath("/(protected)/vouchers", "page");
    return { success: "Voucher generated successfully!", data: newVoucher };
  } catch (error) {
    console.error("Voucher creation error:", error);
    return { error: "Failed to create voucher." };
  }
};

export const getVouchers = async (gpProfileId?: string) => {
   try {
      const activeGpId = await getActiveGpProfileId(gpProfileId);
      const vouchers = await db.voucher.findMany({
         where: withGpScope({}, activeGpId),
         orderBy: { createdAt: 'desc' },
         include: { accountHead: true, enteredBy: true }
      });
      return { data: vouchers };
   } catch (error) {
      return { error: "Failed to fetch vouchers." };
   }
};

export const getVoucherById = async (id: string) => {
   try {
      const voucher = await db.voucher.findUnique({
         where: { id },
         include: { accountHead: true, enteredBy: true, verifiedBy: true }
      });
      if (!voucher) return { error: "Voucher not found" };
      return { data: voucher };
   } catch (error) {
      return { error: "Failed to fetch voucher." };
   }
};
