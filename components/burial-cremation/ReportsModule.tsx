"use client";

import React, { useEffect, useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Search,
} from "lucide-react";
import {
  getBurialCremationReport,
  type BurialCremationReportType,
} from "@/action/burial-cremation";
import {
  exportBurialCremationReportToExcel,
  exportBurialCremationReportToPDF,
} from "@/lib/burial-cremation-pdf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DisposalPlaceRecord } from "./DisposalPlaceMasterManager";

interface ReportsModuleProps {
  places: DisposalPlaceRecord[];
  canExport: boolean;
}

const REPORT_OPTIONS: Array<{
  value: BurialCremationReportType;
  label: string;
}> = [
  { value: "DATE_WISE", label: "Date-wise Deceased Person Report" },
  { value: "VILLAGE_WISE", label: "Village-wise Summary & Report" },
  { value: "SAMSAN_WISE", label: "Samsan-wise Cremation Report" },
  { value: "KABARSTHAN_WISE", label: "Kabarsthan-wise Burial Report" },
  { value: "CERTIFICATE_REGISTER", label: "Certificate Issue Register" },
];

function fmtDate(d?: Date | string | null) {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return format(parsed, "dd/MM/yyyy");
}

export function ReportsModule({ places, canExport }: ReportsModuleProps) {
  const [reportType, setReportType] =
    useState<BurialCremationReportType>("DATE_WISE");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [placeId, setPlaceId] = useState("ALL");
  const [loading, setLoading] = useState(false);

  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [summaryRows, setSummaryRows] = useState<Array<Record<string, unknown>>>(
    []
  );

  const loadReport = async () => {
    setLoading(true);
    try {
      const res = await getBurialCremationReport({
        reportType,
        search: search.trim() || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        placeId: placeId !== "ALL" ? placeId : undefined,
      });

      if (!res.success || !res.data) {
        toast.error(res.message);
        return;
      }

      const payload = res.data as {
        rows?: Array<Record<string, unknown>>;
        summaryRows?: Array<Record<string, unknown>>;
      };
      setRows(payload.rows || []);
      setSummaryRows(payload.summaryRows || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportType]);

  const activeTitle =
    REPORT_OPTIONS.find((r) => r.value === reportType)?.label || "Report";

  const handleExportExcel = () => {
    if (!canExport) {
      toast.error("Your role does not permit report exports");
      return;
    }

    if (reportType === "CERTIFICATE_REGISTER") {
      if (!rows.length) return toast.info("No records to export");
      const data = rows.map((r, i) => ({
        "Sl No": i + 1,
        "Certificate No": String(r.certificateNo || ""),
        "Verification Code": String(r.verificationCode || ""),
        "Certificate Type": String(r.certificateType || ""),
        "Registration No": String(r.registrationNo || ""),
        "Deceased Name": String(r.deceasedName || ""),
        "Father / Husband": String(r.fatherOrHusbandName || ""),
        "Age / Gender": `${r.ageDisplay || ""} / ${r.gender || ""}`,
        "Date of Death": fmtDate(r.dateOfDeath as string),
        "Date of Cremation/Burial": fmtDate(r.dateOfDisposal as string),
        "Samsan / Kabarsthan": String(r.disposalPlaceName || ""),
        "Issue Date": fmtDate(r.issueDate as string),
        Status: String(r.status || ""),
        "Cancellation Reason": String(r.cancellationReason || ""),
      }));
      exportBurialCremationReportToExcel(
        data,
        "Certificate Register",
        `burial-cremation-certificate-register`
      );
      return;
    }

    if (
      (reportType === "VILLAGE_WISE" ||
        reportType === "SAMSAN_WISE" ||
        reportType === "KABARSTHAN_WISE") &&
      summaryRows.length > 0
    ) {
      exportBurialCremationReportToExcel(
        summaryRows,
        reportType,
        `burial-cremation-${reportType.toLowerCase()}`
      );
      return;
    }

    if (!rows.length) return toast.info("No records to export");
    const data = rows.map((r, i) => {
      const certs = Array.isArray(r.certificates)
        ? (r.certificates as Array<{ certificateNo?: string }>)
        : [];
      return {
        "Sl No": i + 1,
        "Registration No": String(r.registrationNo || ""),
        "Deceased Name": String(r.deceasedName || ""),
        "Father / Husband": String(r.fatherOrHusbandName || ""),
        Gender: String(r.gender || ""),
        Age: `${r.ageAtDeath || ""} ${r.ageUnit || ""}`,
        "Date of Death": fmtDate(r.dateOfDeath as string),
        Village: String(r.village || ""),
        "Place Type": String(r.placeType || ""),
        "Samsan / Kabarsthan": String(r.disposalPlaceNameSnapshot || ""),
        "Date of Cremation/Burial": fmtDate(r.dateOfDisposal as string),
        Status: String(r.status || ""),
        "Certificate No": certs[0]?.certificateNo || "—",
      };
    });
    exportBurialCremationReportToExcel(
      data,
      "Deceased Report",
      `burial-cremation-${reportType.toLowerCase()}`
    );
  };

  const handleExportPDF = () => {
    if (!canExport) {
      toast.error("Your role does not permit report exports");
      return;
    }

    if (reportType === "CERTIFICATE_REGISTER") {
      if (!rows.length) return toast.info("No records to export");
      exportBurialCremationReportToPDF({
        title: activeTitle.toUpperCase(),
        subtitle: `Generated on ${format(new Date(), "dd/MM/yyyy")}`,
        headers: [
          "Sl",
          "Certificate No",
          "Type",
          "Deceased Name",
          "Samsan / Kabarsthan",
          "Issue Date",
          "Status",
        ],
        rows: rows.map((r, i) => [
          i + 1,
          String(r.certificateNo || ""),
          String(r.certificateType || ""),
          String(r.deceasedName || ""),
          String(r.disposalPlaceName || ""),
          fmtDate(r.issueDate as string),
          String(r.status || ""),
        ]),
        fileName: "burial-cremation-certificate-register",
      });
      return;
    }

    if (reportType === "VILLAGE_WISE" && summaryRows.length > 0) {
      exportBurialCremationReportToPDF({
        title: activeTitle.toUpperCase(),
        headers: [
          "Sl",
          "Village",
          "Total Deceased",
          "Cremation",
          "Burial",
          "Issued",
          "Pending",
        ],
        rows: summaryRows.map((r, i) => [
          i + 1,
          String(r.village || ""),
          Number(r.totalDeceased || 0),
          Number(r.cremationCount || 0),
          Number(r.burialCount || 0),
          Number(r.issuedCount || 0),
          Number(r.pendingCount || 0),
        ]),
        fileName: "burial-cremation-village-wise-report",
      });
      return;
    }

    if (
      (reportType === "SAMSAN_WISE" || reportType === "KABARSTHAN_WISE") &&
      summaryRows.length > 0
    ) {
      exportBurialCremationReportToPDF({
        title: activeTitle.toUpperCase(),
        headers: [
          "Sl",
          reportType === "SAMSAN_WISE" ? "Samsan Name" : "Kabarsthan Name",
          "Village / Mouza",
          "Gram Sansad",
          "Total Records",
          "Issued",
          "Pending",
        ],
        rows: summaryRows.map((r, i) => [
          i + 1,
          String(r.placeName || ""),
          String(r.villageOrMouza || ""),
          String(r.gramSansad || ""),
          Number(r.totalCount || 0),
          Number(r.issuedCount || 0),
          Number(r.pendingCount || 0),
        ]),
        fileName: `burial-cremation-${reportType.toLowerCase()}`,
      });
      return;
    }

    if (!rows.length) return toast.info("No records to export");
    exportBurialCremationReportToPDF({
      title: activeTitle.toUpperCase(),
      subtitle: `Generated on ${format(new Date(), "dd/MM/yyyy")}`,
      headers: [
        "Sl",
        "Reg No",
        "Deceased Name",
        "Date of Death",
        "Village",
        "Type",
        "Location",
        "Status",
      ],
      rows: rows.map((r, i) => [
        i + 1,
        String(r.registrationNo || ""),
        String(r.deceasedName || ""),
        fmtDate(r.dateOfDeath as string),
        String(r.village || ""),
        String(r.placeType || ""),
        String(r.disposalPlaceNameSnapshot || ""),
        String(r.status || ""),
      ]),
      fileName: `burial-cremation-${reportType.toLowerCase()}`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-orange-600" />
            Burial &amp; Cremation Reports &amp; Registers
          </h2>
          <p className="text-sm text-muted-foreground">
            Generate date-wise, village-wise, Samsan-wise, Kabarsthan-wise
            reports and the official Certificate Issue Register.
          </p>
        </div>

        {canExport && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleExportExcel}
              className="gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Export Excel
            </Button>
            <Button
              onClick={handleExportPDF}
              className="gap-1.5 bg-slate-900 hover:bg-slate-800 text-white"
            >
              <FileText className="w-4 h-4" />
              Export PDF
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold uppercase text-muted-foreground">
            Report Type &amp; Parameters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="space-y-1">
              <Label>Report Type</Label>
              <Select
                value={reportType}
                onValueChange={(v) => setReportType(v as BurialCremationReportType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>Search Name / Cert No</Label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                <Input
                  placeholder="Deceased name or cert no..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>From Date</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>To Date</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <div className="flex-1 space-y-1">
                <Label>Location</Label>
                <Select value={placeId} onValueChange={setPlaceId}>
                  <SelectTrigger>
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Locations</SelectItem>
                    {places.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.placeName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={loadReport} disabled={loading} className="self-end">
                <Download className="w-4 h-4 mr-1" /> Run
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Section for Village / Samsan / Kabarsthan reports */}
      {(reportType === "VILLAGE_WISE" ||
        reportType === "SAMSAN_WISE" ||
        reportType === "KABARSTHAN_WISE") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{activeTitle} — Summary</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>#</TableHead>
                  {reportType === "VILLAGE_WISE" ? (
                    <>
                      <TableHead>Village</TableHead>
                      <TableHead className="text-center">Total Deceased</TableHead>
                      <TableHead className="text-center">Cremation</TableHead>
                      <TableHead className="text-center">Burial</TableHead>
                      <TableHead className="text-center">Issued</TableHead>
                      <TableHead className="text-center">Pending</TableHead>
                    </>
                  ) : (
                    <>
                      <TableHead>
                        {reportType === "SAMSAN_WISE" ? "Samsan Name" : "Kabarsthan Name"}
                      </TableHead>
                      <TableHead>Village / Mouza</TableHead>
                      <TableHead>Gram Sansad</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-center">Total</TableHead>
                      <TableHead className="text-center">Issued</TableHead>
                      <TableHead className="text-center">Pending</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {summaryRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No summary records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  summaryRows.map((s, idx) => (
                    <TableRow key={idx}>
                      <TableCell>{idx + 1}</TableCell>
                      {reportType === "VILLAGE_WISE" ? (
                        <>
                          <TableCell className="font-semibold">
                            {String(s.village)}
                          </TableCell>
                          <TableCell className="text-center font-bold">
                            {Number(s.totalDeceased)}
                          </TableCell>
                          <TableCell className="text-center">
                            {Number(s.cremationCount)}
                          </TableCell>
                          <TableCell className="text-center">
                            {Number(s.burialCount)}
                          </TableCell>
                          <TableCell className="text-center text-emerald-700 font-semibold">
                            {Number(s.issuedCount)}
                          </TableCell>
                          <TableCell className="text-center text-amber-700">
                            {Number(s.pendingCount)}
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="font-semibold">
                            {String(s.placeName)}
                          </TableCell>
                          <TableCell>{String(s.villageOrMouza)}</TableCell>
                          <TableCell>{String(s.gramSansad)}</TableCell>
                          <TableCell>
                            <Badge variant={s.isActive ? "default" : "secondary"}>
                              {s.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-bold">
                            {Number(s.totalCount)}
                          </TableCell>
                          <TableCell className="text-center text-emerald-700 font-semibold">
                            {Number(s.issuedCount)}
                          </TableCell>
                          <TableCell className="text-center text-amber-700">
                            {Number(s.pendingCount)}
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Detailed Records Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {reportType === "CERTIFICATE_REGISTER"
              ? "Official Certificate Issue Register"
              : "Detailed Deceased Person Records"}{" "}
            ({rows.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {reportType === "CERTIFICATE_REGISTER" ? (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Certificate No</TableHead>
                  <TableHead>Verification ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Deceased Name</TableHead>
                  <TableHead>Samsan / Kabarsthan</TableHead>
                  <TableHead>Issue Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No issued certificates found.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={String(r.id)}>
                      <TableCell className="font-mono font-bold text-xs">
                        {String(r.certificateNo)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {String(r.verificationCode)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {String(r.certificateType)}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {String(r.deceasedName)}
                      </TableCell>
                      <TableCell>{String(r.disposalPlaceName)}</TableCell>
                      <TableCell>{fmtDate(r.issueDate as string)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            r.status === "CANCELLED" ? "destructive" : "default"
                          }
                        >
                          {String(r.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Reg. No</TableHead>
                  <TableHead>Deceased Name</TableHead>
                  <TableHead>Date of Death</TableHead>
                  <TableHead>Village</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Samsan / Kabarsthan</TableHead>
                  <TableHead>Disposal Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No matching records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow key={String(r.id)}>
                      <TableCell className="font-mono text-xs font-bold">
                        {String(r.registrationNo)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {String(r.deceasedName)}
                      </TableCell>
                      <TableCell>{fmtDate(r.dateOfDeath as string)}</TableCell>
                      <TableCell>{String(r.village)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{String(r.placeType)}</Badge>
                      </TableCell>
                      <TableCell>{String(r.disposalPlaceNameSnapshot)}</TableCell>
                      <TableCell>{fmtDate(r.dateOfDisposal as string)}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{String(r.status)}</Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
