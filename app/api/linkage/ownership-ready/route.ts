import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { LinkageApplicationStatus } from "@prisma/client";
import { getPaginationParams, apiResponse, apiError } from "@/lib/api-utils";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function GET(req: NextRequest) {
  try {
    const { q, page, pageSize, skip } = getPaginationParams(req.url);
    const gpProfileId = await getActiveGpProfileId(
      req.nextUrl.searchParams.get("gpProfileId")
    );

    const where: any = withGpScope({
      status: LinkageApplicationStatus.OWNERSHIP_PENDING,
    }, gpProfileId);

    if (q) {
      where.OR = [
        { applicationNo: { contains: q, mode: "insensitive" } },
        { applicantName: { contains: q, mode: "insensitive" } },
        { linkedEntityName: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      db.linkageApplication.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
      }),
      db.linkageApplication.count({ where }),
    ]);

    return apiResponse({ items, total, page, pageSize });
  } catch (error) {
    console.error("Linkage Ownership Ready API Error:", error);
    return apiError("Failed to fetch applications");
  }
}
