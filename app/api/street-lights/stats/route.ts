import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

// GET /api/street-lights/stats
export async function GET(request: Request) {
  try {
    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );
    const [
      totalLights,
      workingLights,
      notWorkingLights,
      defectiveLights,
      missingLights,
      repairRequired,
      totalMouzas,
      withPhoto,
      withGPS,
      openComplaints,
      ledLights,
    ] = await Promise.all([
      db.streetLight.count({ where: withGpScope({}, gpProfileId) }),
      db.streetLight.count({ where: withGpScope({ workingStatus: "WORKING" }, gpProfileId) }),
      db.streetLight.count({ where: withGpScope({ workingStatus: "NOT_WORKING" }, gpProfileId) }),
      db.streetLight.count({ where: withGpScope({ lightCondition: "DEFECTIVE" }, gpProfileId) }),
      db.streetLight.count({ where: withGpScope({ lightCondition: "MISSING" }, gpProfileId) }),
      db.streetLight.count({ where: withGpScope({ lightCondition: "REPAIR_REQUIRED" }, gpProfileId) }),
      db.mouzaMaster.count({ where: withGpScope({}, gpProfileId) }),
      db.streetLight.count({ where: withGpScope({ lightImageUrl: { not: null } }, gpProfileId) }),
      db.streetLight.count({
        where: withGpScope({ latitude: { not: null }, longitude: { not: null } }, gpProfileId),
      }),
      db.streetLightComplaint.count({
        where: withGpScope({ status: { notIn: ["RESOLVED", "CLOSED"] } }, gpProfileId),
      }),
      db.streetLight.count({ where: withGpScope({ lightType: "LED" }, gpProfileId) }),
    ]);

    // Total wattage
    const wattageResult = await db.streetLight.aggregate({
      where: withGpScope({}, gpProfileId),
      _sum: { wattage: true },
    });

    // Recent installations (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentAdditions = await db.streetLight.count({
      where: withGpScope({ createdAt: { gte: thirtyDaysAgo } }, gpProfileId),
    });

    return NextResponse.json({
      totalLights,
      workingLights,
      notWorkingLights,
      defectiveLights,
      missingLights,
      repairRequired,
      totalMouzas,
      withPhoto,
      withoutPhoto: totalLights - withPhoto,
      withGPS,
      withoutGPS: totalLights - withGPS,
      openComplaints,
      ledLights,
      totalWattage: wattageResult._sum.wattage ?? 0,
      recentAdditions,
    });
  } catch (error) {
    console.error("GET /api/street-lights/stats error:", error);
    return NextResponse.json(
      { error: "Failed to fetch stats" },
      { status: 500 }
    );
  }
}
