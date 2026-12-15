import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(req: Request) {
  const gpProfileId = await getActiveGpProfileId(
    new URL(req.url).searchParams.get("gpProfileId")
  );
  const data = await db.musterRoll.findMany({
    where: withGpScope({}, gpProfileId),
    include: { application: true },
    orderBy: { createdAt: "desc" },
  });

  return Response.json(data);
}