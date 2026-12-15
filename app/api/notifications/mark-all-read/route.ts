import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    const gpProfileId = await getActiveGpProfileId();
    await db.notification.updateMany({
      where: withGpScope(
        {
          read: false,
          // Add any other conditions (e.g., userId)
        },
        gpProfileId,
      ),
      data: {
        read: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error marking notifications as read:", error);
    return NextResponse.json(
      { error: "Failed to mark notifications as read" },
      { status: 500 }
    );
  }
}
