import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const year = searchParams.get("year");
  const gpProfileId = await getActiveGpProfileId(searchParams.get("gpProfileId"));

  let dateFilter: any = {};
  if (year && year !== "all") {
    const startOfYear = new Date(`${year}-01-01T00:00:00.000Z`);
    const endOfYear = new Date(`${year}-12-31T23:59:59.999Z`);
    dateFilter = {
      createdAt: {
        gte: startOfYear,
        lte: endOfYear,
      },
    };
  }

  // Some models might use different date fields, but most use createdAt
  const paymentDateFilter = year && year !== "all"
    ? { billPaymentDate: { gte: new Date(`${year}-01-01`), lte: new Date(`${year}-12-31`) } }
    : {};

  try {
    // Core counts (keep existing behaviour)
    const [
      totalWarish,
      approvedWarish,
      rejectedWarish,
      processWarish,
      pendingWarish,
      totalverify,
      verifypending,
      totalWorks,
      completedWorks,
      inProgressWorks,
      approvedWorks,
      workOrders,
      agreements,
      totalNITs,
      publishedNITs,
      aocNITs,
      retenderNITs,
      cancelledNITs,
      totalAgencies,
      totalBids,
      totalPayments,
      totalBookings,
      completedBookings,
      pendingBookings,
      staffAttendance,
    ] = await Promise.all([
      db.warishApplication.count({ where: withGpScope(dateFilter, gpProfileId) }),
      db.warishApplication.count({ where: withGpScope({ ...dateFilter, warishApplicationStatus: "approved" }, gpProfileId) }),
      db.warishApplication.count({ where: withGpScope({ ...dateFilter, warishApplicationStatus: "rejected" }, gpProfileId) }),
      db.warishApplication.count({ where: withGpScope({ ...dateFilter, warishApplicationStatus: "process" }, gpProfileId) }),
      db.warishApplication.count({ where: withGpScope({ ...dateFilter, warishApplicationStatus: "pending" }, gpProfileId) }),
      db.warishApplication.count({ where: withGpScope({ ...dateFilter, warishdocumentverified: true }, gpProfileId) }),
      db.warishApplication.count({ where: withGpScope({ ...dateFilter, warishdocumentverified: false }, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope(dateFilter, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, workStatus: "workcompleted" }, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, workStatus: "workinprogress" }, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, workStatus: "approved" }, gpProfileId) }),
      db.workorderdetails.count({ where: withGpScope({}, gpProfileId) }), // No date field easily available without join
      db.aggrementModel.count({ where: withGpScope({}, gpProfileId) }), // No date field easily available
      db.nitDetails.count({ where: withGpScope(dateFilter, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, tenderStatus: "published" }, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, tenderStatus: "AOC" }, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, tenderStatus: "Retender" }, gpProfileId) }),
      db.worksDetail.count({ where: withGpScope({ ...dateFilter, tenderStatus: "Cancelled" }, gpProfileId) }),
      db.agencyDetails.count({ where: withGpScope({}, gpProfileId) }), // Agencies are scoped per GP when present
      db.bidagency.count({ where: withGpScope({}, gpProfileId) }),
      db.paymentDetails.count({ where: withGpScope(paymentDateFilter, gpProfileId) }),
      db.booking.count({ where: withGpScope(dateFilter, gpProfileId) }),
      db.booking.count({ where: withGpScope({ ...dateFilter, status: "COMPLETED" }, gpProfileId) }),
      db.booking.count({ where: withGpScope({ ...dateFilter, status: "PENDING" }, gpProfileId) }),
      db.user.findMany({
        where: withGpScope({ role: "staff" }, gpProfileId),
        select: {
          id: true,
          name: true,
          designation: true,
          attendances: {
            where: {
              date: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
                lt: new Date(new Date().setHours(24, 0, 0, 0)),
              },
            },
          },
        },
      }),
    ]);

    // NEW: Pending payments grouped by fund type (tied/untied/unknown)
    const pendingPaymentsRaw = await db.paymentDetails.findMany({
      where: withGpScope({ isVerified: false }, gpProfileId),
      include: {
        WorksDetail: {
          include: { ApprovedActionPlanDetails: true }
        }
      }
    });

    const pendingPaymentsByFundType: Record<string, { count: number; amount: number }> = {
      tied: { count: 0, amount: 0 },
      untied: { count: 0, amount: 0 },
      unknown: { count: 0, amount: 0 },
    };

    pendingPaymentsRaw.forEach(p => {
      const fundType = p.WorksDetail?.ApprovedActionPlanDetails?.fundType?.toLowerCase?.() || "";
      const key = fundType.includes("untied") ? "untied" : fundType.includes("tied") ? "tied" : "unknown";
      pendingPaymentsByFundType[key].count += 1;
      pendingPaymentsByFundType[key].amount += (p.netAmt || 0);
    });

    // NEW: Work orders pending (works with statuses that indicate not started or in-progress or workorder)
    const workOrdersPending = await db.worksDetail.count({
      where: withGpScope({ workStatus: { in: ["yettostart", "workinprogress", "workorder"] } }, gpProfileId)
    });

    // NEW: Tender status counts (group by tenderStatus)
    const tenderGroup = await db.worksDetail.groupBy({
      by: ["tenderStatus"],
      where: withGpScope({}, gpProfileId),
      _count: { _all: true },
    });

    const tenderStatusCounts: Record<string, number> = {};
    tenderGroup.forEach(g => {
      const statusKey = g.tenderStatus || "unknown";
      tenderStatusCounts[statusKey] = g._count._all;
    });

    return NextResponse.json({
      totalWarish,
      approvedWarish,
      rejectedWarish,
      processWarish,
      pendingWarish,
      totalverify,
      verifypending,
      totalWorks,
      completedWorks,
      inProgressWorks,
      approvedWorks,
      workOrders,
      agreements,
      totalNITs,
      publishedNITs,
      aocNITs,
      retenderNITs,
      cancelledNITs,
      totalAgencies,
      totalBids,
      totalPayments,
      totalBookings,
      completedBookings,
      pendingBookings,
      staffAttendance: staffAttendance.map((staff: any) => ({
        id: staff.id,
        name: staff.name,
        designation: staff.designation,
        attendance: staff.attendances[0] || null,
      })),

      // New payloads
      pendingPaymentsByFundType,
      workOrdersPending,
      tenderStatusCounts,

      timestamp: Date.now(),
    });
  } catch (error) {
    console.error("Error building dashboard payload:", error);
    return NextResponse.json({ error: "Failed to build dashboard data" }, { status: 500 });
  }
}
