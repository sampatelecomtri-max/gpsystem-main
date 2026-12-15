import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(req: NextRequest) {
  const workId = req.nextUrl.searchParams.get("workId");
  if (!workId) return NextResponse.json({ error: "Missing workId" }, { status: 400 });

  const gpProfileId = await getActiveGpProfileId(
    req.nextUrl.searchParams.get("gpProfileId")
  );

  const [acceptbi, worksDetail, lastAoc] = await Promise.all([
    db.bidagency.findMany({
      where: withGpScope({ worksDetailId: workId }, gpProfileId),
      select: {
        id: true,
        biddingAmount: true,
        agencydetails: true,
        WorksDetail: { include: { nitDetails: true } },
      },
    }),
    db.worksDetail.findFirst({
      where: withGpScope({ id: workId }, gpProfileId),
      include: {
        nitDetails: true,
        ApprovedActionPlanDetails: true,
        AwardofContract: true,
      },
    }),
    db.awardofContract.findFirst({
      where: withGpScope({}, gpProfileId),
      orderBy: {
        id: "desc",
      },
      select: {
        workodermenonumber: true,
        workordeermemodate: true,
        WorksDetail: {
          take: 1,
          select: {
            workslno: true,
            ApprovedActionPlanDetails: {
              select: {
                activityDescription: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return NextResponse.json({ acceptbi, worksDetail, lastAoc });
} 
