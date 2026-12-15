import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { NextResponse } from "next/server";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const gpProfileId = await getActiveGpProfileId(
      new URL(req.url).searchParams.get("gpProfileId")
    );
    const emd = await db.earnestMoneyRegister.findFirst({
      where: withGpScope({
        id,
      }, gpProfileId),
      include: {
        bidderName: {
          include: {
            agencydetails: true,
            workorderdetails: {
              include: {
                awardofcontractdetails: true,
              },
            },
            WorksDetail: {
              include: {
                nitDetails: true,
                ApprovedActionPlanDetails: true,
                biddingAgencies: {
                  include: {
                    agencydetails: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!emd) {
      return new NextResponse("Not Found", { status: 404 });
    }

    return NextResponse.json(emd);
  } catch (error) {
    console.error("[EMD_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
