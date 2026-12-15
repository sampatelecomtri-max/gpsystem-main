import { type NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { currentUser } from "@/lib/auth";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(request: NextRequest) {
  try {
    const gpParam = new URL(request.url).searchParams.get("gpProfileId");
    const gpProfileId = await getActiveGpProfileId(gpParam);

    const availabilities = await db.serviceAvailability.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: [{ date: "asc" }, { serviceType: "asc" }],
    })

    return NextResponse.json(availabilities)
  } catch (error) {
    console.error("Error fetching availabilities:", error)
    return NextResponse.json({ error: "Failed to fetch availabilities" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const cuser = await currentUser()
    
        if (!cuser?.id || cuser.role !== "admin") {
          return NextResponse.json(
            { error: "Unauthorized" },
            { status: 403 }
          );
        }
    const body = await request.json()
    const { serviceType, date, available, capacity, maintenance, notes } = body
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

    // Check if availability already exists for this date and service
    const existing = await db.serviceAvailability.findFirst({
      where: withGpScope({
        serviceType,
        date: new Date(date),
      }, gpProfileId),
    })

    if (existing) {
      return NextResponse.json({ error: "Availability already exists for this date and service" }, { status: 400 })
    }

    const availability = await db.serviceAvailability.create({
      data: {
        serviceType,
        date: new Date(date),
        available,
        capacity,
        maintenance,
        notes,
        ...(gpProfileId ? { gpProfileId } : {}),
        // You might want to add createdBy from session
      },
    })

    // Log the action
    await db.auditLog.create({
      data: {
        action: "CREATE_AVAILABILITY",
        entityId: availability.id,
        entityType: "ServiceAvailability",
        details: `Created availability for ${serviceType} on ${date}`,
        userId: cuser.id, // Replace with actual user ID from session
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    })

    return NextResponse.json(availability)
  } catch (error) {
    console.error("Error creating availability:", error)
    return NextResponse.json({ error: "Failed to create availability" }, { status: 500 })
  }
}
