import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { StreetLightSchema } from "@/schema/street-light";

// GET /api/street-lights/[id]
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const gpProfileId = await getActiveGpProfileId(
      new URL(req.url).searchParams.get("gpProfileId")
    );
    const light = await db.streetLight.findFirst({
      where: withGpScope({ id }, gpProfileId),
      include: {
        mouza: true,
        complaints: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!light)
      return NextResponse.json({ error: "Street light not found" }, { status: 404 });
    return NextResponse.json(light);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to fetch street light" }, { status: 500 });
  }
}

// PUT /api/street-lights/[id]
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);
    const parsed = StreetLightSchema.partial().safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await db.streetLight.findFirst({
      where: withGpScope({ id }, gpProfileId),
      select: { id: true },
    });
    if (!existing)
      return NextResponse.json({ error: "Street light not found" }, { status: 404 });

    const { lastInspection, bulbInstallationDate, ...rest } = parsed.data;

    const light = await db.streetLight.update({
      where: { id },
      data: {
        ...rest,
        ...(lastInspection ? { lastInspection: new Date(lastInspection) } : {}),
        ...(bulbInstallationDate ? { bulbInstallationDate: new Date(bulbInstallationDate) } : {}),
      },
      include: { mouza: { select: { mouzaName: true } } },
    });
    return NextResponse.json(light);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to update street light" }, { status: 500 });
  }
}

// DELETE /api/street-lights/[id]
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const gpProfileId = await getActiveGpProfileId(
      new URL(req.url).searchParams.get("gpProfileId")
    );
    const existing = await db.streetLight.findFirst({
      where: withGpScope({ id }, gpProfileId),
      select: { id: true },
    });
    if (!existing)
      return NextResponse.json({ error: "Street light not found" }, { status: 404 });

    await db.streetLight.delete({ where: { id } });
    return NextResponse.json({ message: "Street light deleted successfully" });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed to delete street light" }, { status: 500 });
  }
}
