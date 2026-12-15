import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { nitId } = body;
    if (!nitId) {
      return NextResponse.json({ error: "Missing nitId" }, { status: 400 });
    }
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);
    // Delete all works under the given nitId

    //update the isPublish to false one by one work

    const works = await db.worksDetail.findMany({
      where: withGpScope({ nitDetailsId: nitId }, gpProfileId),
      include:{
        ApprovedActionPlanDetails: true
      }
    });

    for (const work of works) {
      await db.worksDetail.update({
        where: { id: work.id },
        data: {
          ApprovedActionPlanDetails: {
            update: {
              isPublish: false
            }
          }
        }
      });
    }

    const deleted = await db.worksDetail.deleteMany({
      where: withGpScope({ nitDetailsId: nitId }, gpProfileId),
    });

    return NextResponse.json({ success: true, count: deleted.count });
  } catch (error) {
    console.error("Failed to delete works for nitId:", error);
    return NextResponse.json({ error: "Failed to delete works" }, { status: 500 });
  }
} 