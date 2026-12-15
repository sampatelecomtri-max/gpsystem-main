"use client";

import React from "react";
import Link from "next/link";
import {
  BarChart3,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  Flame,
  History,
  Landmark,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { BurialCremationPermissions } from "@/lib/burial-cremation-auth";
import {
  DeceasedRecordsTable,
  type DeceasedRecordItem,
} from "./DeceasedRecordsTable";

interface DashboardStats {
  totalDeceased: number;
  totalBurialIssued: number;
  totalCremationIssued: number;
  currentMonthRegistrations: number;
  pendingApplications: number;
  approvedApplications: number;
  activePlacesCount: number;
}

interface DashboardOverviewProps {
  stats: DashboardStats;
  initialRecords: DeceasedRecordItem[];
  initialTotal: number;
  initialTotalPages: number;
  permissions: BurialCremationPermissions;
  baseDashboardPath: string;
  gpName: string;
  defaultAuthorityName: string;
}

export function DashboardOverview({
  stats,
  initialRecords,
  initialTotal,
  initialTotalPages,
  permissions,
  baseDashboardPath,
  gpName,
  defaultAuthorityName,
}: DashboardOverviewProps) {
  const cards = [
    {
      label: "Total Deceased Records",
      value: stats.totalDeceased,
      icon: Users,
      border: "border-l-slate-700",
      text: "text-slate-900",
    },
    {
      label: "Total Burial Certificates Issued",
      value: stats.totalBurialIssued,
      icon: Landmark,
      border: "border-l-emerald-600",
      text: "text-emerald-700",
    },
    {
      label: "Total Cremation Certificates Issued",
      value: stats.totalCremationIssued,
      icon: Flame,
      border: "border-l-amber-600",
      text: "text-amber-700",
    },
    {
      label: "Current Month Registrations",
      value: stats.currentMonthRegistrations,
      icon: CalendarDays,
      border: "border-l-blue-600",
      text: "text-blue-700",
    },
    {
      label: "Pending Applications",
      value: stats.pendingApplications,
      icon: Clock,
      border: "border-l-rose-600",
      text: "text-rose-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-orange-900 text-white rounded-2xl p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Burial &amp; Cremation Certificate Management
            </h1>
            <Badge className="bg-white/15 text-white border-white/20 hover:bg-white/20">
              Role: {permissions.roleLabel}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-200 mt-1">
            {gpName} &bull; Samsan (শ্মশান) &amp; Kabarsthan (কবরস্থান) Register
            &amp; Official Certificate Issuance
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {permissions.canRegister && (
            <Button
              asChild
              className="bg-orange-500 hover:bg-orange-600 text-white gap-1.5"
            >
              <Link href={`${baseDashboardPath}/register`}>
                <Plus className="w-4 h-4" /> New Deceased Registration
              </Link>
            </Button>
          )}
          {permissions.canManageMasters && (
            <Button
              asChild
              variant="secondary"
              className="gap-1.5"
            >
              <Link href={`${baseDashboardPath}/places`}>
                <Building2 className="w-4 h-4" /> Samsan &amp; Kabarsthan Master
              </Link>
            </Button>
          )}
          <Button
            asChild
            variant="outline"
            className="bg-white/10 text-white border-white/25 hover:bg-white/20 gap-1.5"
          >
            <Link href={`${baseDashboardPath}/reports`}>
              <BarChart3 className="w-4 h-4" /> Reports
            </Link>
          </Button>
          {permissions.canViewAuditLogs && (
            <Button
              asChild
              variant="outline"
              className="bg-white/10 text-white border-white/25 hover:bg-white/20 gap-1.5"
            >
              <Link href={`${baseDashboardPath}/audit-logs`}>
                <History className="w-4 h-4" /> Audit Logs
              </Link>
            </Button>
          )}
          <Button
            asChild
            variant="outline"
            className="bg-white/10 text-white border-white/25 hover:bg-white/20 gap-1.5"
          >
            <Link href="/verify-burial-cremation" target="_blank">
              <ShieldCheck className="w-4 h-4" /> Public Verify Portal
            </Link>
          </Button>
        </div>
      </div>

      {/* Statutory Note */}
      <Alert className="border-amber-200 bg-amber-50/60">
        <FileText className="w-4 h-4 text-amber-700" />
        <AlertDescription className="text-xs sm:text-sm text-amber-900">
          <strong>Statutory Separation Notice:</strong> Burial &amp; Cremation
          Certificates confirm disposal at a Samsan or Kabarsthan only and are
          maintained separately from statutory Birth &amp; Death Registration.
        </AlertDescription>
      </Alert>

      {/* 5 Dashboard Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((c) => (
          <Card key={c.label} className={`border-l-4 ${c.border} shadow-sm`}>
            <CardHeader className="p-4 pb-1">
              <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between gap-2">
                <span>{c.label}</span>
                <c.icon className="w-4 h-4 shrink-0 opacity-70" />
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-1">
              <p className={`text-3xl font-extrabold ${c.text}`}>{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Records Table */}
      <DeceasedRecordsTable
        initialRecords={initialRecords}
        initialTotal={initialTotal}
        initialTotalPages={initialTotalPages}
        permissions={permissions}
        baseDashboardPath={baseDashboardPath}
        defaultAuthorityName={defaultAuthorityName}
      />
    </div>
  );
}
