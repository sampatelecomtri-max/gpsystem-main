import { NextRequest, NextResponse } from 'next/server';
import { db } from "@/lib/db"
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(request: NextRequest) {
  try {
    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );

    // Fetch service fees from database
    const serviceFees = await db.serviceFee.findMany({
      where: withGpScope({}, gpProfileId),
      select: {
        serviceType: true,
        amount: true,
        
      },
    })

   

      return NextResponse.json({
        success: true,
        fees: serviceFees,
        message: "Service fees retrieved successfully",
      })
    
  } catch (error) {
    console.error("Service fees fetch error:", error)
   
  }
}
