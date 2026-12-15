import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET() {
  try {
    const gpProfileId = await getActiveGpProfileId();
    const emails = await db.email.findMany({
      where: withGpScope({}, gpProfileId),
      orderBy: {
        createdAt: "desc",
      },
      include: {
        attachments: true,
      },
    });

    return NextResponse.json(emails);
  } catch (error) {
    console.error("Error fetching emails:", error);
    return NextResponse.json(
      { error: "Failed to fetch emails" },
      { status: 500 }
    );
  }
}
