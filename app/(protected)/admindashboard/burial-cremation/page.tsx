import React from "react";
import {
  getBurialCremationDashboardStats,
  getCurrentBurialCremationContext,
  getDeceasedRegistrations,
} from "@/action/burial-cremation";
import { DashboardOverview } from "@/components/burial-cremation/DashboardOverview";
import type { DeceasedRecordItem } from "@/components/burial-cremation/DeceasedRecordsTable";

export const metadata = {
  title: "Burial & Cremation Certificate Management | Admin Dashboard",
  description:
    "Manage Samsan & Kabarsthan records, deceased registrations, and official Burial / Cremation Certificates.",
};

export default async function AdminBurialCremationPage() {
  const [ctxRes, statsRes, listRes] = await Promise.all([
    getCurrentBurialCremationContext(),
    getBurialCremationDashboardStats(),
    getDeceasedRegistrations({ page: 1, limit: 15 }),
  ]);

  if (!ctxRes.success || !ctxRes.data) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Unauthorized or unable to load Burial &amp; Cremation Management module.
      </div>
    );
  }

  const stats = statsRes.data || {
    totalDeceased: 0,
    totalBurialIssued: 0,
    totalCremationIssued: 0,
    currentMonthRegistrations: 0,
    pendingApplications: 0,
    approvedApplications: 0,
    activePlacesCount: 0,
  };

  const listData = (listRes.data || {
    records: [],
    total: 0,
    totalPages: 1,
  }) as {
    records: DeceasedRecordItem[];
    total: number;
    totalPages: number;
  };

  return (
    <DashboardOverview
      stats={stats}
      initialRecords={listData.records}
      initialTotal={listData.total}
      initialTotalPages={listData.totalPages}
      permissions={ctxRes.data.permissions}
      baseDashboardPath="/admindashboard/burial-cremation"
      gpName={ctxRes.data.gpProfile.gpname}
      defaultAuthorityName={
        ctxRes.data.user?.name || ctxRes.data.gpProfile.nameinprodhan || "Pradhan"
      }
    />
  );
}
