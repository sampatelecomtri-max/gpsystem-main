import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(req: NextRequest) {
  const ack = req.nextUrl.searchParams.get("ack");
  if (!ack) return NextResponse.json({ app: null });

  const gpProfileId = await getActiveGpProfileId(
    req.nextUrl.searchParams.get("gpProfileId")
  );

  const app = await db.warishApplication.findFirst({
    where: withGpScope({ acknowlegment: ack }, gpProfileId),
    include: { warishDetails: true },
  });

  return NextResponse.json({ app });
}
