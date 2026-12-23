"use client";

import { useState, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Building2,
  PlusCircle,
  Eye,
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  FileDown,
  Clock,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import type { GPInfo } from "@/constants/gpinfor";
import { createbulkschme, getUploadStats } from "@/action/uploadwork";
import {
  ACTION_PLAN_COLUMNS,
  FINANCIAL_YEAR_OPTIONS,
  UPASAMITI_OPTIONS,
  downloadBlankGpTemplate,
  downloadSampleGpTemplate,
  downloadErrorReport,
  downloadUploadResultReport,
  parseAndValidateExcelFile,
  type ParsedWorkbookResult,
} from "@/lib/actionplan-excel";

export interface UploadStatsData {
  total: number;
  recent: {
    activityCode: string;
    activityName: string;
    financialYear: string;
    schemeName: string;
    estimatedCost: number;
    createdAt: string | Date | null;
  }[];
}

interface UploadResultState {
  total: number;
  created: number;
  skipped: number;
  duplicates: { activityCode: string; reason: string }[];
  errors: { activityCode: string; error: string }[];
  details: {
    activityCode: string;
    status: "created" | "skipped" | "error";
    message: string;
  }[];
}

interface UploadActionPlanClientProps {
  initialGp: GPInfo;
  gpProfiles: GPInfo[];
  isSuperAdmin: boolean;
  initialStats: UploadStatsData | null;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".xlsx", ".xls", ".csv"];

function formatCurrency(amount: number): string {
  return `₹${(amount || 0).toLocaleString("en-IN")}`;
}

export default function UploadActionPlanClient({
  initialGp,
  gpProfiles,
  isSuperAdmin,
  initialStats,
}: UploadActionPlanClientProps) {
  const [selectedGpId, setSelectedGpId] = useState<string>(
    initialGp.id || gpProfiles[0]?.id || ""
  );
  const [financialYear, setFinancialYear] = useState<string>("2026-2027");
  const [stats, setStats] = useState<UploadStatsData | null>(initialStats);
  const [loadingStats, setLoadingStats] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedResult, setParsedResult] = useState<ParsedWorkbookResult | null>(
    null
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResultState | null>(
    null
  );

  const [rowFilter, setRowFilter] = useState<"all" | "valid" | "errors">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showColumnGuide, setShowColumnGuide] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedGp = useMemo(() => {
    return (
      gpProfiles.find((g) => g.id && g.id === selectedGpId) || initialGp
    );
  }, [gpProfiles, selectedGpId, initialGp]);

  const parseFile = useCallback(
    async (file: File, expectedGpCode?: string) => {
      setParseError(null);
      setUploadResult(null);

      const lowerName = file.name.toLowerCase();
      const hasValidExt = ALLOWED_EXTENSIONS.some((ext) =>
        lowerName.endsWith(ext)
      );
      if (!hasValidExt) {
        setParseError(
          "Unsupported file format. Please upload an Excel (.xlsx, .xls) or CSV (.csv) file."
        );
        setSelectedFile(null);
        setParsedResult(null);
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        setParseError("File exceeds the 5 MB limit. Please split it into smaller batches.");
        setSelectedFile(null);
        setParsedResult(null);
        return;
      }

      setIsParsing(true);
      setSelectedFile(file);
      try {
        const result = await parseAndValidateExcelFile(file, {
          expectedGpCode,
        });
        setParsedResult(result);
        setRowFilter(result.summary.errorRows > 0 ? "errors" : "all");
        if (result.summary.totalRows === 0) {
          setParseError(
            "No data rows found below the header row. Fill rows starting from Row 2 in the template and try again."
          );
        }
      } catch (err: any) {
        setParsedResult(null);
        setParseError(
          err?.message || "Failed to read the Excel file. Please check the file format."
        );
      } finally {
        setIsParsing(false);
      }
    },
    []
  );

  const handleGpChange = async (newGpId: string) => {
    setSelectedGpId(newGpId);
    setUploadResult(null);
    const nextGp = gpProfiles.find((g) => g.id === newGpId) || initialGp;

    setLoadingStats(true);
    try {
      const nextStats = await getUploadStats(newGpId);
      setStats(
        nextStats
          ? {
              total: nextStats.total,
              recent: nextStats.recent.map((r) => ({
                ...r,
                createdAt: r.createdAt ? r.createdAt.toString() : null,
              })),
            }
          : null
      );
    } catch {
      // keep previous stats on transient failure
    } finally {
      setLoadingStats(false);
    }

    if (selectedFile) {
      await parseFile(selectedFile, nextGp.gpcode);
    }
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      await parseFile(file, selectedGp.gpcode);
    }
    if (e.target) e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await parseFile(file, selectedGp.gpcode);
    }
  };

  const clearSelection = () => {
    setSelectedFile(null);
    setParsedResult(null);
    setParseError(null);
    setUploadResult(null);
    setSearchQuery("");
    setRowFilter("all");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadBlankTemplate = () => {
    downloadBlankGpTemplate({ gp: selectedGp, financialYear });
    toast({
      title: "Blank GP template downloaded",
      description: `${selectedGp.gpcode || "GP"} template for FY ${financialYear} is ready to fill (3 sheets included).`,
    });
  };

  const handleDownloadSampleTemplate = () => {
    downloadSampleGpTemplate({ gp: selectedGp, financialYear });
    toast({
      title: "Sample GP template downloaded",
      description: `Includes 1 valid example row for ${selectedGp.gpcode || "GP"} (${financialYear}).`,
    });
  };

  const handleUploadValidRows = async () => {
    if (!parsedResult) return;
    const validPayload = parsedResult.rows
      .filter((r) => r.status === "valid" && r.data !== null)
      .map((r) => r.data!);

    if (!validPayload.length) {
      toast({
        title: "No valid rows to upload",
        description: "Please fix the validation errors in your file and re-upload.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadResult(null);
    try {
      const targetGpId = isSuperAdmin ? selectedGp.id : undefined;
      const result = await createbulkschme(validPayload, targetGpId);
      setUploadResult(result);

      if (result.created > 0) {
        toast({
          title: "Upload Complete",
          description: `${result.created} action plan(s) uploaded for ${selectedGp.gpname}.`,
        });
      } else {
        toast({
          title: "Upload Finished",
          description: `${result.skipped} skipped, ${result.errors.length} failed.`,
          variant: result.errors.length > 0 ? "destructive" : "default",
        });
      }

      // Refresh GP stats
      const refreshed = await getUploadStats(targetGpId || selectedGp.id);
      if (refreshed) {
        setStats({
          total: refreshed.total,
          recent: refreshed.recent.map((r) => ({
            ...r,
            createdAt: r.createdAt ? r.createdAt.toString() : null,
          })),
        });
      }
    } catch (err: any) {
      toast({
        title: "Upload Failed",
        description: err?.message || "Unexpected error while uploading action plans.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const filteredRows = useMemo(() => {
    if (!parsedResult) return [];
    const q = searchQuery.trim().toLowerCase();
    return parsedResult.rows.filter((row) => {
      if (rowFilter === "valid" && row.status !== "valid") return false;
      if (rowFilter === "errors" && row.status === "valid") return false;
      if (!q) return true;
      return (
        row.preview.activityCode.toLowerCase().includes(q) ||
        row.preview.activityName.toLowerCase().includes(q) ||
        row.preview.schemeName.toLowerCase().includes(q) ||
        row.preview.gramSansad.toLowerCase().includes(q) ||
        row.preview.themeName.toLowerCase().includes(q)
      );
    });
  }, [parsedResult, rowFilter, searchQuery]);

  const invalidCount = parsedResult
    ? parsedResult.summary.totalRows - parsedResult.summary.validRows
    : 0;

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Link
              href="/admindashboard/work-manage"
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Work Management
            </Link>
            <span>/</span>
            <span className="text-foreground font-medium">Bulk Upload</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <FileSpreadsheet className="h-7 w-7 text-blue-600" />
            Upload GP-Wise Action Plan
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Download a clean blank Excel template pre-configured for your Gram Panchayat, fill in works, validate, and upload in bulk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/admindashboard/work-manage/view">
              <Eye className="h-4 w-4" />
              View All Plans
            </Link>
          </Button>
          <Button asChild size="sm" className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white">
            <Link href="/admindashboard/work-manage/add">
              <PlusCircle className="h-4 w-4" />
              Add Single Plan
            </Link>
          </Button>
        </div>
      </div>

      {/* Step 1: GP Context & Template Downloads */}
      <Card className="border-t-4 border-t-blue-600 shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                  1
                </span>
                Target Gram Panchayat &amp; Blank Template
              </CardTitle>
              <CardDescription className="mt-1">
                Templates include 3 sheets: <span className="font-medium text-foreground">GP Action Plan</span> (blank header sheet), <span className="font-medium text-foreground">GP Info &amp; Instructions</span>, and <span className="font-medium text-foreground">Allowed Values</span>.
              </CardDescription>
            </div>
            <Badge variant="outline" className="w-fit gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 border-blue-200">
              <Building2 className="h-3.5 w-3.5" />
              {selectedGp.gpcode || "GP"} · {loadingStats ? "..." : stats?.total ?? 0} Plans Saved
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* GP Selection / Display */}
            <div className="md:col-span-5 space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Gram Panchayat {isSuperAdmin ? "(Selectable)" : "(Assigned)"}
              </label>
              {isSuperAdmin && gpProfiles.length > 1 ? (
                <Select value={selectedGpId} onValueChange={handleGpChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Gram Panchayat" />
                  </SelectTrigger>
                  <SelectContent>
                    {gpProfiles.map((gp) => (
                      <SelectItem key={gp.id || gp.gpcode} value={gp.id || ""}>
                        {gp.gpname} ({gp.gpcode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
                  <div className="font-semibold text-foreground">
                    {selectedGp.gpname} ({selectedGp.gpcode})
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Block: {selectedGp.blockname}
                    {selectedGp.district ? ` · Dist: ${selectedGp.district}` : ""}
                  </div>
                </div>
              )}
            </div>

            {/* Financial Year */}
            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Template Financial Year
              </label>
              <Select value={financialYear} onValueChange={setFinancialYear}>
                <SelectTrigger>
                  <SelectValue placeholder="Select FY" />
                </SelectTrigger>
                <SelectContent>
                  {FINANCIAL_YEAR_OPTIONS.map((fy) => (
                    <SelectItem key={fy} value={fy}>
                      {fy}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Template Buttons */}
            <div className="md:col-span-4 flex flex-wrap sm:flex-nowrap gap-2">
              <Button
                type="button"
                onClick={handleDownloadBlankTemplate}
                className="flex-1 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Download className="h-4 w-4" />
                Blank Template
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleDownloadSampleTemplate}
                className="gap-2"
              >
                <FileDown className="h-4 w-4" />
                Sample
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground bg-muted/40 rounded-md px-3 py-2 border">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Info className="h-3.5 w-3.5 text-blue-600" />
              Key rules:
            </span>
            <span>Estimated Cost must equal Gen + SC + ST</span>
            <span>•</span>
            <span>Activity Code must be unique per GP</span>
            <span>•</span>
            <span>Fund Type: Tied / Untied</span>
            <span>•</span>
            <span>FY format: YYYY-YYYY</span>
          </div>
        </CardContent>
      </Card>

      {/* Step 2: File Dropzone & Validation Preview */}
      <Card className="border-t-4 border-t-purple-600 shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-purple-100 text-purple-700 text-xs font-bold">
              2
            </span>
            Upload &amp; Validate Excel File
          </CardTitle>
          <CardDescription>
            Files are checked row-by-row in your browser before anything is saved to the database.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-all",
              isDragging
                ? "border-purple-600 bg-purple-50"
                : selectedFile
                  ? "border-emerald-400 bg-emerald-50/40"
                  : "border-muted-foreground/30 hover:border-purple-400 hover:bg-muted/30"
            )}
          >
            <input
              ref={fileInputRef}
              id="action-plan-file-upload"
              type="file"
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileInputChange}
            />

            {isParsing ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2 className="h-9 w-9 animate-spin text-purple-600" />
                <p className="text-sm font-medium">Reading and validating rows...</p>
              </div>
            ) : selectedFile ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 w-full max-w-2xl">
                <div className="flex items-center gap-3 text-left">
                  <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-700">
                    <FileSpreadsheet className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground break-all">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {(selectedFile.size / 1024).toFixed(1)} KB
                      {parsedResult ? ` · Sheet: "${parsedResult.sheetName}"` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearSelection}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="p-3 rounded-full bg-purple-100 text-purple-600 mb-3">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  Drag &amp; drop your filled template here, or{" "}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-purple-600 font-semibold hover:underline"
                  >
                    browse files
                  </button>
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Supports .xlsx, .xls, and .csv (up to 5 MB) · Blank rows are skipped automatically
                </p>
              </>
            )}
          </div>

          {/* Parse error */}
          {parseError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Could not load file</AlertTitle>
              <AlertDescription>{parseError}</AlertDescription>
            </Alert>
          )}

          {/* Missing required headers */}
          {parsedResult && parsedResult.missingRequiredHeaders.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Missing Required Columns</AlertTitle>
              <AlertDescription>
                Please use the latest Blank Template. Missing:{" "}
                <span className="font-mono text-xs font-semibold">
                  {parsedResult.missingRequiredHeaders.join(", ")}
                </span>
              </AlertDescription>
            </Alert>
          )}

          {/* GP Mismatch Warning */}
          {parsedResult?.gpMismatchWarning && (
            <Alert className="border-amber-300 bg-amber-50 text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <AlertTitle className="text-amber-900">
                Gram Panchayat Mismatch Detected
              </AlertTitle>
              <AlertDescription className="text-amber-800">
                {parsedResult.gpMismatchWarning}{" "}
                {isSuperAdmin
                  ? "Switch the Target Gram Panchayat above before uploading."
                  : "Verify that you selected the correct GP file."}
              </AlertDescription>
            </Alert>
          )}

          {/* Validation Summary & Preview Table */}
          {parsedResult && parsedResult.summary.totalRows > 0 && (
            <div className="space-y-4">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="rounded-lg border bg-card p-3">
                  <div className="text-xs text-muted-foreground">Total Rows</div>
                  <div className="text-2xl font-bold mt-0.5">
                    {parsedResult.summary.totalRows}
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                  <div className="text-xs text-emerald-700 font-medium">
                    Valid (Ready)
                  </div>
                  <div className="text-2xl font-bold text-emerald-700 mt-0.5">
                    {parsedResult.summary.validRows}
                  </div>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50/70 p-3">
                  <div className="text-xs text-red-700 font-medium">
                    Rows with Issues
                  </div>
                  <div className="text-2xl font-bold text-red-700 mt-0.5">
                    {invalidCount}
                  </div>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                  <div className="text-xs text-amber-700 font-medium">
                    Duplicates in File
                  </div>
                  <div className="text-2xl font-bold text-amber-700 mt-0.5">
                    {parsedResult.summary.duplicateRows}
                  </div>
                </div>
                <div className="col-span-2 lg:col-span-1 rounded-lg border border-blue-200 bg-blue-50/70 p-3">
                  <div className="text-xs text-blue-700 font-medium">
                    Valid Total Cost
                  </div>
                  <div className="text-lg font-bold text-blue-800 mt-1 truncate">
                    {formatCurrency(parsedResult.summary.totalEstimatedCost)}
                  </div>
                  <div className="text-[11px] text-blue-700/80 truncate">
                    G:{formatCurrency(parsedResult.summary.totalGeneralFund)} · SC:
                    {formatCurrency(parsedResult.summary.totalScFund)} · ST:
                    {formatCurrency(parsedResult.summary.totalStFund)}
                  </div>
                </div>
              </div>

              {/* Filter + Search + Action bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Tabs
                    value={rowFilter}
                    onValueChange={(v) =>
                      setRowFilter(v as "all" | "valid" | "errors")
                    }
                  >
                    <TabsList>
                      <TabsTrigger value="all">
                        All ({parsedResult.summary.totalRows})
                      </TabsTrigger>
                      <TabsTrigger value="valid">
                        Valid ({parsedResult.summary.validRows})
                      </TabsTrigger>
                      <TabsTrigger value="errors">
                        Issues ({invalidCount})
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <div className="relative w-full sm:w-64">
                    <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-2.5" />
                    <Input
                      placeholder="Search code, name, scheme..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 h-9"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {invalidCount > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        downloadErrorReport(parsedResult.rows, selectedGp.gpcode)
                      }
                      className="gap-1.5 text-red-700 border-red-200 hover:bg-red-50"
                    >
                      <Download className="h-4 w-4" />
                      Download Errors ({invalidCount})
                    </Button>
                  )}

                  <Button
                    type="button"
                    disabled={
                      isUploading || parsedResult.summary.validRows === 0
                    }
                    onClick={handleUploadValidRows}
                    className="gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4" />
                        Upload {parsedResult.summary.validRows} Valid Row
                        {parsedResult.summary.validRows === 1 ? "" : "s"}
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Preview Table */}
              <div className="rounded-lg border overflow-hidden">
                <div className="max-h-[420px] overflow-auto">
                  <Table>
                    <TableHeader className="bg-muted/60 sticky top-0 z-10">
                      <TableRow>
                        <TableHead className="w-16">Row</TableHead>
                        <TableHead className="w-24">Status</TableHead>
                        <TableHead className="min-w-[140px]">Activity Code</TableHead>
                        <TableHead className="min-w-[200px]">Activity Name</TableHead>
                        <TableHead className="min-w-[100px]">FY</TableHead>
                        <TableHead className="min-w-[120px]">Scheme</TableHead>
                        <TableHead className="min-w-[85px]">Fund Type</TableHead>
                        <TableHead className="text-right min-w-[115px]">Est. Cost</TableHead>
                        <TableHead className="text-right min-w-[160px]">
                          Gen / SC / ST
                        </TableHead>
                        <TableHead className="min-w-[260px]">Validation Issues</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRows.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={10}
                            className="text-center py-8 text-muted-foreground text-sm"
                          >
                            No rows match the current filter.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredRows.slice(0, 200).map((row) => (
                          <TableRow
                            key={row.rowNumber}
                            className={cn(
                              row.status === "error" && "bg-red-50/40",
                              row.status === "duplicate" && "bg-amber-50/40"
                            )}
                          >
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              #{row.rowNumber}
                            </TableCell>
                            <TableCell>
                              {row.status === "valid" ? (
                                <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Valid
                                </Badge>
                              ) : row.status === "duplicate" ? (
                                <Badge className="bg-amber-500 hover:bg-amber-600 text-white gap-1">
                                  <AlertTriangle className="h-3 w-3" />
                                  Dup
                                </Badge>
                              ) : (
                                <Badge variant="destructive" className="gap-1">
                                  <AlertCircle className="h-3 w-3" />
                                  Error
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-medium">
                              {row.preview.activityCode || (
                                <span className="text-red-500 italic">missing</span>
                              )}
                            </TableCell>
                            <TableCell className="text-sm">
                              <div className="line-clamp-2">
                                {row.preview.activityName || (
                                  <span className="text-red-500 italic">missing</span>
                                )}
                              </div>
                              {row.preview.gramSansad && (
                                <div className="text-[11px] text-muted-foreground">
                                  {row.preview.gramSansad}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap">
                              {row.preview.financialYear || "—"}
                            </TableCell>
                            <TableCell className="text-xs">
                              {row.preview.schemeName || "—"}
                            </TableCell>
                            <TableCell className="text-xs">
                              {row.preview.fundType || "—"}
                            </TableCell>
                            <TableCell className="text-right font-medium text-sm whitespace-nowrap">
                              {formatCurrency(row.preview.estimatedCost)}
                            </TableCell>
                            <TableCell className="text-right text-xs text-muted-foreground whitespace-nowrap">
                              {formatCurrency(row.preview.generalFund)} /{" "}
                              {formatCurrency(row.preview.scFund)} /{" "}
                              {formatCurrency(row.preview.stFund)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {row.errors.length === 0 ? (
                                <span className="text-emerald-700 font-medium">
                                  Ready to upload
                                </span>
                              ) : (
                                <ul className="list-disc pl-4 space-y-0.5 text-red-700">
                                  {row.errors.map((err, idx) => (
                                    <li key={idx}>{err}</li>
                                  ))}
                                </ul>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                {filteredRows.length > 200 && (
                  <div className="px-4 py-2 text-xs text-muted-foreground bg-muted/40 border-t">
                    Showing first 200 of {filteredRows.length} rows in preview. All valid rows will still be uploaded.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Upload Result Panel */}
          {uploadResult && (
            <div className="rounded-xl border p-4 space-y-3 bg-muted/20">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {uploadResult.errors.length === 0 && uploadResult.created > 0 ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
                  ) : uploadResult.errors.length > 0 ? (
                    <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <h3 className="font-semibold text-sm">
                      Upload Result for {selectedGp.gpname} ({selectedGp.gpcode})
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {uploadResult.created} created · {uploadResult.skipped} skipped (duplicates) ·{" "}
                      {uploadResult.errors.length} failed out of {uploadResult.total} submitted.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      downloadUploadResultReport(
                        uploadResult.details,
                        selectedGp.gpcode
                      )
                    }
                    className="gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Result Report (.xlsx)
                  </Button>
                  <Button asChild size="sm" variant="secondary" className="gap-1.5">
                    <Link href="/admindashboard/work-manage/view">
                      <Eye className="h-3.5 w-3.5" />
                      View Plans
                    </Link>
                  </Button>
                </div>
              </div>

              {(uploadResult.duplicates.length > 0 ||
                uploadResult.errors.length > 0) && (
                <div className="max-h-48 overflow-auto rounded-md border bg-background">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-40">Activity Code</TableHead>
                        <TableHead className="w-24">Outcome</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {uploadResult.duplicates.map((dup, idx) => (
                        <TableRow key={`dup-${idx}`}>
                          <TableCell className="font-mono text-xs">
                            {dup.activityCode}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-amber-700 border-amber-300 bg-amber-50">
                              Skipped
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{dup.reason}</TableCell>
                        </TableRow>
                      ))}
                      {uploadResult.errors.map((err, idx) => (
                        <TableRow key={`err-${idx}`}>
                          <TableCell className="font-mono text-xs">
                            {err.activityCode}
                          </TableCell>
                          <TableCell>
                            <Badge variant="destructive">Error</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-red-700">
                            {err.error}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Grid: Column Reference Guide + Recent GP Uploads */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader className="pb-3">
            <button
              type="button"
              onClick={() => setShowColumnGuide((v) => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <div>
                <CardTitle className="text-base">
                  Template Column Reference ({ACTION_PLAN_COLUMNS.length} columns)
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  {ACTION_PLAN_COLUMNS.filter((c) => c.required).length} required ·{" "}
                  {ACTION_PLAN_COLUMNS.filter((c) => !c.required).length} optional (exact match with Add Action Plan form)
                </CardDescription>
              </div>
              {showColumnGuide ? (
                <ChevronUp className="h-5 w-5 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-5 w-5 text-muted-foreground" />
              )}
            </button>
          </CardHeader>
          {showColumnGuide && (
            <CardContent className="space-y-4">
              <div className="max-h-80 overflow-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-muted/60 sticky top-0">
                    <TableRow>
                      <TableHead>Column Key</TableHead>
                      <TableHead>Group</TableHead>
                      <TableHead>Required</TableHead>
                      <TableHead>Notes / Example</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ACTION_PLAN_COLUMNS.map((col) => (
                      <TableRow key={col.key}>
                        <TableCell className="font-mono text-xs font-medium">
                          {col.key}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {col.group}
                        </TableCell>
                        <TableCell>
                          {col.required ? (
                            <Badge className="bg-blue-600 text-white text-[10px]">
                              Required
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              Optional
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div>{col.description}</div>
                          {col.example && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              Ex: <span className="font-mono">{col.example}</span>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="rounded-md bg-muted/40 border p-3 text-xs">
                <div className="font-semibold mb-1.5">Valid Upasamiti Values:</div>
                <div className="flex flex-wrap gap-1.5">
                  {UPASAMITI_OPTIONS.map((u) => (
                    <Badge key={u.value} variant="secondary" className="font-mono text-[11px]">
                      {u.value}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          )}
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Recent Plans ({selectedGp.gpcode})
            </CardTitle>
            <CardDescription className="text-xs">
              Latest saved entries in this Gram Panchayat
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingStats ? (
              <div className="flex items-center justify-center py-6 text-sm text-muted-foreground gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading...
              </div>
            ) : !stats || stats.recent.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No action plans uploaded yet for this GP.
              </p>
            ) : (
              <div className="space-y-3">
                {stats.recent.map((item) => (
                  <div
                    key={item.activityCode}
                    className="rounded-md border p-2.5 text-xs space-y-1 bg-muted/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-blue-700 truncate">
                        {item.activityCode}
                      </span>
                      <span className="font-semibold whitespace-nowrap">
                        {formatCurrency(item.estimatedCost)}
                      </span>
                    </div>
                    <div className="text-foreground line-clamp-1">
                      {item.activityName}
                    </div>
                    <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                      <span>{item.schemeName}</span>
                      <span>{item.financialYear}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
