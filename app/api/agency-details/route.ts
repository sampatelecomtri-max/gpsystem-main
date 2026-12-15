import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const gpProfileId = await getActiveGpProfileId(searchParams.get("gpProfileId"));

    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    // Try direct AgencyDetails lookup first
    const agencyDirect = await db.agencyDetails.findFirst({
      where: withGpScope({ id }, gpProfileId),
      select: { name: true, contactDetails: true },
    });
    if (agencyDirect) {
      return NextResponse.json(agencyDirect, { status: 200 });
    }

    // Fallback: treat id as Bidagency.id and resolve linked agency
    const bid = await db.bidagency.findFirst({
      where: withGpScope({ id }, gpProfileId),
      include: {
        agencydetails: { select: { name: true, contactDetails: true } },
      },
    });

    if (bid?.agencydetails) {
      return NextResponse.json(bid.agencydetails, { status: 200 });
    }

    return NextResponse.json({ error: "Agency not found" }, { status: 404 });
  } catch (error: any) {
    console.error("Agency details API error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}


