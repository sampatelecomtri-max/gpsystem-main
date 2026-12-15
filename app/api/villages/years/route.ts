import { NextResponse } from "next/server";
import { db } from "@/lib/db"; // Adjust path to your Prisma client
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(req: Request) {
  const gpProfileId = await getActiveGpProfileId(
    new URL(req.url).searchParams.get("gpProfileId")
  );
  const years = await db.yeardatas.findMany({
    where: withGpScope({}, gpProfileId),
    orderBy: { yeardata: "asc" },
  });
  return NextResponse.json(years);
}
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { year } = body;
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);
    const newYear = await db.yeardatas.create({
      data: {
        yeardata: year,
        ...(gpProfileId ? { gpProfileId } : {}),
      }
    });
    return NextResponse.json(newYear, { status: 201 });
  } catch (error) {
    console.error("Create error:", error);
    return NextResponse.json(
      { error: "Failed to create year" },
      { status: 500 }
    );
  }
}
