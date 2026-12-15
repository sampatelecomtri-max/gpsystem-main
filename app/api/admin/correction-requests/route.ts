import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

/**
 * GET /api/admin/correction-requests
 * Fetches all correction requests grouped by status
 */
export async function GET(request: NextRequest) {
    try {
        const gpProfileId = await getActiveGpProfileId(
            new URL(request.url).searchParams.get("gpProfileId")
        );

        // Fetch all requests with different statuses in parallel
        const [pendingRequests, approvedRequests, rejectedRequests, stats] = await Promise.all([
            db.warishModificationRequest.findMany({
                where: withGpScope({ status: "pending" }, gpProfileId),
                orderBy: { requestedDate: "desc" },
                include: {
                    warishApplication: {
                        select: {
                            id: true,
                            acknowlegment: true,
                            applicantName: true,
                        },
                    },
                },
            }),
            db.warishModificationRequest.findMany({
                where: withGpScope({ status: "approved" }, gpProfileId),
                orderBy: { reviewedDate: "desc" },
                take: 20,
                include: {
                    warishApplication: {
                        select: {
                            id: true,
                            acknowlegment: true,
                            applicantName: true,
                        },
                    },
                },
            }),
            db.warishModificationRequest.findMany({
                where: withGpScope({ status: "rejected" }, gpProfileId),
                orderBy: { reviewedDate: "desc" },
                take: 20,
                include: {
                    warishApplication: {
                        select: {
                            id: true,
                            acknowlegment: true,
                            applicantName: true,
                        },
                    },
                },
            }),
            db.warishModificationRequest.groupBy({
                by: ["status"],
                where: withGpScope({}, gpProfileId),
                _count: {
                    status: true,
                },
            }),
        ]);

        // Transform stats into a simple object
        const statsMap = stats.reduce(
            (acc, stat) => {
                acc[stat.status] = stat._count.status;
                return acc;
            },
            {} as Record<string, number>
        );

        return NextResponse.json({
            pendingRequests,
            approvedRequests,
            rejectedRequests,
            stats: statsMap,
        });
    } catch (error) {
        console.error("Error fetching correction requests:", error);
        return NextResponse.json(
            { error: "Failed to fetch correction requests" },
            { status: 500 }
        );
    }
}
