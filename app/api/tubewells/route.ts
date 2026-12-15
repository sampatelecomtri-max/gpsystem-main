import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// GET /api/tubewells — lightweight tubewell list for dropdowns (e.g. repair requests)
export async function GET(request: Request) {
  try {
    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );
    const tubewells = await db.tubewell.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: { tubewellNo: "asc" },
      select: {
        id: true,
        tubewellNo: true,
        mouza: true,
        mouzaId: true,
        condition: true,
        landmark: true,
      },
    });

    return NextResponse.json(tubewells);
  } catch (error) {
    console.error("GET /api/tubewells error:", error);
    return NextResponse.json(
      { error: "Failed to fetch tubewells" },
      { status: 500 }
    );
  }
}
