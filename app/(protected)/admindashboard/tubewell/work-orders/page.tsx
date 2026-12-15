import { getWorkOrders } from "@/action/tubewell";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { WorkOrdersClient } from "./work-orders-client";
import { PageHeader } from "../_components/page-header";
import { StatsCard } from "../_components/stats-card";

export const dynamic = "force-dynamic";

export default async function WorkOrdersPage() {
  const gpProfileId = await getActiveGpProfileId();
  const [orders, stats, gpProfile, allMaterials] = await Promise.all([
    getWorkOrders(),
    db.tubewellWorkOrder.groupBy({
      by: ["status"],
      where: withGpScope({}, gpProfileId),
      _count: { id: true },
    }),
    gpProfileId
      ? db.gPProfile.findUnique({ where: { id: gpProfileId } })
      : db.gPProfile.findFirst(),
    db.tubewellMaterial.findMany({
      where: withGpScope({ isActive: true }, gpProfileId),
      orderBy: { name: "asc" },
    }),
  ]);

  const statsMap = stats.reduce(
    (acc, curr) => {
      acc[curr.status] = curr._count.id;
      return acc;
    },
    {} as Record<string, number>,
  );

  const total = stats.reduce((acc, curr) => acc + curr._count.id, 0);
  const issued = (statsMap["ISSUED"] || 0) + (statsMap["IN_PROGRESS"] || 0);
  const completed = statsMap["COMPLETED"] || 0;
  const cancelled = statsMap["CANCELLED"] || 0;

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <PageHeader
          title="Work Orders"
          description="Manage and monitor technical assignments. Issue new orders to mistris and track material utilization."
          icon="Settings2"
        >
          <Button
            asChild
            className="gap-2 rounded-xl px-6 py-6 shadow-md hover:shadow-lg transition-all duration-200"
          >
            <Link href="/admindashboard/tubewell/work-orders/create">
              <Plus className="h-5 w-5" />
              <span className="font-semibold">Issue New Work Order</span>
            </Link>
          </Button>
        </PageHeader>

        {/* STATS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatsCard
            label="Total Orders"
            value={total}
            color="slate"
            icon="ClipboardList"
          />
          <StatsCard
            label="Active Orders"
            value={issued}
            color="blue"
            icon="Settings2"
          />
          <StatsCard
            label="Completed"
            value={completed}
            color="emerald"
            icon="CheckCircle2"
          />
          <StatsCard
            label="Cancelled"
            value={cancelled}
            color="rose"
            icon="Ban"
          />
        </div>

        {/* TABLE SECTION */}
        {orders.length === 0 ? (
          <div className="bg-white rounded-3xl border shadow-sm flex flex-col items-center justify-center py-24 text-center">
            <div className="p-4 bg-slate-50 rounded-full mb-6">
              <Settings2 className="h-12 w-12 text-slate-300" />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
              No Work Orders Found
            </h3>
            <p className="text-slate-500 mt-2 max-w-xs mx-auto">
              Your work order history is currently empty. Issue your first
              assignment to get started.
            </p>

            <Button asChild className="mt-8 gap-2 rounded-xl px-8 shadow-sm">
              <Link href="/admindashboard/tubewell/work-orders/create">
                <Plus className="h-4 w-4" />
                Issue Work Order
              </Link>
            </Button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border shadow-sm overflow-hidden">
            <WorkOrdersClient
              orders={orders}
              gpProfile={gpProfile}
              allMaterials={allMaterials}
            />
          </div>
        )}
      </div>
    </div>
  );
}
