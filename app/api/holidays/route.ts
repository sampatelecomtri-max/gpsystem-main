import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );

    const holidays = await db.holiday.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: {
        date: "asc",
      },
    });

    // Convert to plain objects to ensure serializability
    const formattedHolidays = holidays.map((h) => ({
      id: h.id.toString(),
      name: h.name,
      date: h.date.toISOString(),
      description: h.description,
    }));

    return NextResponse.json(formattedHolidays);
  } catch (error) {
    console.error("API ERROR: Failed to fetch holidays:", error);
    return NextResponse.json(
      { error: "Failed to fetch holidays" },
      { status: 500 }
    );
  }
}
