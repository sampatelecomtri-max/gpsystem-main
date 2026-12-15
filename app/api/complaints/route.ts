import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId } from "@/lib/gp-context";

export async function POST(req: Request) {
  const body = await req.json();
  const { title, details, status } = body;
  const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

  try {
    const newComplaint = await db.complaint.create({
      data: {
        title,
        details,
        status,
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    });

    return NextResponse.json(newComplaint, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to create complaint" },
      { status: 500 }
    );
  }
}
