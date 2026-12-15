import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getBurialCremationAuditLogs,
  getCurrentBurialCremationContext,
} from "@/action/burial-cremation";
import {
  AuditLogTable,
  type AuditLogEntry,
} from "@/components/burial-cremation/AuditLogTable";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Audit Logs | Burial & Cremation Management",
};

export default async function AdminBurialCremationAuditLogsPage() {
  const [ctxRes, logsRes] = await Promise.all([
    getCurrentBurialCremationContext(),
    getBurialCremationAuditLogs({ limit: 200 }),
  ]);

  if (
    !ctxRes.success ||
    !ctxRes.data ||
    !ctxRes.data.permissions.canViewAuditLogs
  ) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Only Administrators can view Burial &amp; Cremation audit logs.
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

      <AuditLogTable initialLogs={(logsRes.data || []) as AuditLogEntry[]} />
    </div>
  );
}
