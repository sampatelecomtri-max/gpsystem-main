import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getCurrentBurialCremationContext,
  getDisposalPlaces,
} from "@/action/burial-cremation";
import { ReportsModule } from "@/components/burial-cremation/ReportsModule";
import type { DisposalPlaceRecord } from "@/components/burial-cremation/DisposalPlaceMasterManager";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Reports & Register | Burial & Cremation Management",
};

export default async function AdminBurialCremationReportsPage() {
  const [ctxRes, placesRes] = await Promise.all([
    getCurrentBurialCremationContext(),
    getDisposalPlaces(),
  ]);

  if (!ctxRes.success || !ctxRes.data) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Unauthorized access.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Button variant="outline" size="sm" asChild>
        <Link href="/admindashboard/burial-cremation">
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Dashboard
        </Link>
      </Button>

      <ReportsModule
        places={(placesRes.data || []) as DisposalPlaceRecord[]}
        canExport={ctxRes.data.permissions.canExportReports}
      />
    </div>
  );
}
