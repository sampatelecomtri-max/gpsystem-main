import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { workId, bidId, aocMemoNumber, aocMemoDate, bidAmount } = body;
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

    if (!workId || !bidId || !aocMemoNumber || !aocMemoDate  || !bidAmount) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const work = await db.worksDetail.findFirst({
      where: withGpScope({ id: workId }, gpProfileId),
      select: { id: true, gpProfileId: true },
    });

    if (!work) {
      return NextResponse.json(
        { error: "Work not found" },
        { status: 404 }
      );
    }

    const resolvedGpId = work.gpProfileId || gpProfileId;

    const aoc = await db.aOC.create({
      data: {
        worksDetailId: workId,
        bidagencyid: bidId,
        aocmenonumber: aocMemoNumber,
        bidAmount: bidAmount,
        aocordeermemodate: new Date(aocMemoDate),
        ...(resolvedGpId ? { gpProfileId: resolvedGpId } : {}),
      },
    });

    return NextResponse.json({ success: true, aoc }, { status: 201 });
  } catch (error: any) {
    console.error("AOC API error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}



