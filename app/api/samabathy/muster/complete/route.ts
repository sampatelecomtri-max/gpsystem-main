import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { musterRollNo } = body;
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId);

    if (!musterRollNo) {
      return Response.json(
        { error: "MusterRollNo required" },
        { status: 400 }
      );
    }

    await db.musterRoll.updateMany({
      where: withGpScope({
        musterRollNo,
      }, gpProfileId),
      data: {
        paymentStatus: "COMPLETED",
      },
    });

    return Response.json({
      message: "Muster completed successfully",
    });
  } catch (error) {
    console.error(error);
    return Response.json(
      { error: "Server error" },
      { status: 500 }
    );
  }
}
