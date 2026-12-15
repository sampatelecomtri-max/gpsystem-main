import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ServiceType } from "@prisma/client";
import { currentUser } from "@/lib/auth";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// PUT - Update Fee
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { amount, serviceType, feeId } = body;

    // Validation
    if (isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid amount" },
        { status: 400 }
      );
    }

    const user = await currentUser();
    if (!user?.id) {
      return NextResponse.json(
        { success: false, message: "User not authenticated" },
        { status: 401 }
      );
    }

    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

    if (feeId) {
      const existing = await db.serviceFee.findFirst({
        where: withGpScope({ id: feeId }, gpProfileId),
        select: { id: true },
      });

      if (!existing) {
        return NextResponse.json(
          { success: false, message: "Service fee not found" },
          { status: 404 }
        );
      }

      await db.serviceFee.update({
        where: { id: feeId },
        data: {
          amount,
          updatedBy: user.id,
        },
      });
    } else {
      const existing = await db.serviceFee.findFirst({
        where: withGpScope({ serviceType: serviceType as ServiceType }, gpProfileId),
        select: { id: true },
      });

      if (existing) {
        await db.serviceFee.update({
          where: { id: existing.id },
          data: {
            amount,
            updatedBy: user.id,
          },
        });
      } else {
        await db.serviceFee.create({
          data: {
            serviceType: serviceType as ServiceType,
            amount,
            updatedBy: user.id,
            ...(gpProfileId ? { gpProfileId } : {}),
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Fee updated successfully",
    });
  } catch (error) {
    console.error("Fee update error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update fee" },
      { status: 500 }
    );
  }
}
