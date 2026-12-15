import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(
  request: Request,
  context: any
) {
  try {
    const params = await context.params;
    const id = params?.id as string | undefined;
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const gpProfileId = await getActiveGpProfileId(
      new URL(request.url).searchParams.get("gpProfileId")
    );

    const plan = await db.approvedActionPlanDetails.findFirst({
      where: withGpScope({ id }, gpProfileId),
    });
    if (!plan) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(plan);
  } catch (error: any) {
    console.error("/api/approved-action-plans/[id] GET error", error);
    return NextResponse.json({ error: "Failed to fetch plan" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: any
) {
  try {
    const params = await context.params;
    const id = params?.id as string | undefined;
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const body = await request.json();
    const { gpProfileId: bodyGpId, ...data } = body;
    const gpProfileId = await getActiveGpProfileId(
      bodyGpId || new URL(request.url).searchParams.get("gpProfileId")
    );

    const existing = await db.approvedActionPlanDetails.findFirst({
      where: withGpScope({ id }, gpProfileId),
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updatedPlan = await db.approvedActionPlanDetails.update({
      where: { id },
      data,
    });

    return NextResponse.json(updatedPlan);
  } catch (error: any) {
    console.error("/api/approved-action-plans/[id] PATCH error", error);
    return NextResponse.json({ error: "Failed to update plan" }, { status: 500 });
  }
}
