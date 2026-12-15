import { type NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cuser = await currentUser()
    const { id } = await params;

    if (!cuser?.id || cuser.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      );
    }
    const body = await request.json();
    const { serviceType, date, available, capacity, maintenance, notes } = body;
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

    const existing = await db.serviceAvailability.findFirst({
      where: withGpScope({ id }, gpProfileId),
      select: { id: true, gpProfileId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Availability not found" },
        { status: 404 }
      );
    }

    const availability = await db.serviceAvailability.update({
      where: { id },
      data: {
        serviceType,
        date: new Date(date),
        available,
        capacity,
        maintenance,
        notes,
        // You might want to add updatedBy from session
      },
    });

    // Log the action
    await db.auditLog.create({
      data: {
        action: "UPDATE_AVAILABILITY",
        entityId: availability.id,
        entityType: "ServiceAvailability",
        details: `Updated availability for ${serviceType} on ${date}`,
        userId: cuser.id, // Replace with actual user ID from session
        ...(existing.gpProfileId || gpProfileId
          ? { gpProfileId: existing.gpProfileId || gpProfileId! }
          : {}),
      },
    });

    return NextResponse.json(availability);
  } catch (error) {
    console.error("Error updating availability:", error);
    return NextResponse.json(
      { error: "Failed to update availability" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cuser = await currentUser()
    const { id } = await params;

    if (!cuser?.id || cuser?.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 403 }
      );
    }
    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );

    const existing = await db.serviceAvailability.findFirst({
      where: withGpScope({ id }, gpProfileId),
      select: { id: true, gpProfileId: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Availability not found" },
        { status: 404 }
      );
    }

    await db.serviceAvailability.delete({
      where: { id },
    });

    // Log the action
    await db.auditLog.create({
      data: {
        action: "DELETE_AVAILABILITY",
        entityId: id,
        entityType: "ServiceAvailability",
        details: `Deleted availability entry`,
        userId: cuser.id, // Replace with actual user ID from session
        ...(existing.gpProfileId || gpProfileId
          ? { gpProfileId: existing.gpProfileId || gpProfileId! }
          : {}),
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting availability:", error);
    return NextResponse.json(
      { error: "Failed to delete availability" },
      { status: 500 }
    );
  }
}
