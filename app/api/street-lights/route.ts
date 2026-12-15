import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { StreetLightSchema } from "@/schema/street-light";

// GET /api/street-lights  — list with filters
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mouzaId = searchParams.get("mouzaId");
    const sansad = searchParams.get("sansad");
    const workingStatus = searchParams.get("workingStatus");
    const lightCondition = searchParams.get("lightCondition");
    const lightType = searchParams.get("lightType");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const gpProfileId = await getActiveGpProfileId(searchParams.get("gpProfileId"));

    const baseWhere: Record<string, unknown> = {};
    if (mouzaId) baseWhere.mouzaId = mouzaId;
    if (sansad) baseWhere.sansad = { contains: sansad, mode: "insensitive" };
    if (workingStatus) baseWhere.workingStatus = workingStatus;
    if (lightCondition) baseWhere.lightCondition = lightCondition;
    if (lightType) baseWhere.lightType = lightType;
    const where = withGpScope(baseWhere, gpProfileId);

    const [lights, total] = await Promise.all([
      db.streetLight.findMany({
        where,
        include: { mouza: { select: { mouzaName: true, jlNo: true } } },
        orderBy: { lightId: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.streetLight.count({ where }),
    ]);

    return NextResponse.json({ lights, total, page, limit });
  } catch (error) {
    console.error("GET /api/street-lights error:", error);
    return NextResponse.json(
      { error: "Failed to fetch street lights" },
      { status: 500 }
    );
  }
}

// POST /api/street-lights  — create new street light
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);
    const parsed = StreetLightSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Auto-generate Light ID: GP-SL-{MOUZACODE}-{SANSADCODE}-{SERIAL}
    const mouza = await db.mouzaMaster.findFirst({
      where: withGpScope({ id: data.mouzaId }, gpProfileId),
    });
    if (!mouza) {
      return NextResponse.json({ error: "Mouza not found" }, { status: 404 });
    }

    const resolvedGpId = mouza.gpProfileId || gpProfileId;

    // Find existing lights for this mouza to find gaps in the sequence
    const existingLights = await db.streetLight.findMany({
      where: withGpScope({ mouzaId: data.mouzaId }, resolvedGpId),
      select: { lightId: true },
    });

    const serials = existingLights
      .map((light) => {
        const parts = light.lightId.split("-");
        const serialStr = parts[parts.length - 1];
        return parseInt(serialStr, 10);
      })
      .filter((n) => !isNaN(n))
      .sort((a, b) => a - b);

    let nextSerialNum = 1;
    for (const num of serials) {
      if (num === nextSerialNum) {
        nextSerialNum++;
      } else if (num > nextSerialNum) {
        break; // Gap found!
      }
    }

    const serial = String(nextSerialNum).padStart(4, "0");
    const sansadCode = mouza.sansadCode || "GEN";
    const lightId = `GP-SL-${mouza.mouzaCode}-${sansadCode}-${serial}`;

    const { lastInspection, bulbInstallationDate, ...rest } = data;

    const light = await db.streetLight.create({
      data: {
        ...rest,
        lightId,
        ...(resolvedGpId ? { gpProfileId: resolvedGpId } : {}),
        ...(lastInspection ? { lastInspection: new Date(lastInspection) } : {}),
        ...(bulbInstallationDate ? { bulbInstallationDate: new Date(bulbInstallationDate) } : {}),
      },
      include: { mouza: { select: { mouzaName: true } } },
    });

    return NextResponse.json(light, { status: 201 });
  } catch (error) {
    console.error("POST /api/street-lights error:", error);
    return NextResponse.json(
      { error: "Failed to create street light" },
      { status: 500 }
    );
  }
}
