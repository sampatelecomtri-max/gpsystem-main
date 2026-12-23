"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ColumnDef } from "@tanstack/react-table";
import {
  ArrowUpDown,
  Pencil,
  Calculator,
  BookOpen,
  FileText,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  CalendarDays,
  FileQuestion,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectGroup,
  SelectLabel,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { DataTable } from "@/components/data-table";
import { ApprovedActionPlanDetails, WorksDetail, UpasamitiName } from "@prisma/client";
import { SCHEME_FUNDS, getFundDisplayName } from "@/constants/funds";
import { toast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";

type ActionPlanWithWorks = ApprovedActionPlanDetails & {
  WorksDetail: (WorksDetail & {
    _count: {
      workEstimateItems: number;
      workMeasurementBooks: number;
      workBillAbstracts: number;
    };
  })[];
};

async function updateActionPlan(id: string, data: Partial<ApprovedActionPlanDetails>) {
  const res = await fetch(`/api/approved-action-plans/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(error || "Update failed");
  }
  return res.json();
}

// ----------------------------- CONSTANTS ---------------------------------
const FINANCIAL_YEARS = [
  "2023-2024",
  "2024-2025",
  "2025-2026",
  "2026-2027",
  "2027-2028",
  "2028-2029",
  "2029-2030",
];

// Normalize both "2026-27" and "2026-2027" to "2026-2027" so filtering never hides plans
function normalizeFinancialYear(value: string | null | undefined): string {
  const trimmed = (value || "").trim();
  const shortMatch = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (shortMatch) {
    const startYear = shortMatch[1];
    const century = startYear.slice(0, 2);
    return `${startYear}-${century}${shortMatch[2]}`;
  }
  return trimmed;
}
const SECTORS = [
  "Education",
  "Health",
  "Roads",
  "Water",
  "Agriculture",
  "Sanitation",
  "Infrastructure",
];
const WORK_TYPES = ["Construction", "Renovation", "Repair", "Supply"];
const COMPONENT_TYPES = [
  "Building",
  "Bridge",
  "Culvert",
  "Pipeline",
  "Road",
  "Waterbody",
];
const ACTIVITY_FOR_OPTIONS = ["Community", "Individual", "Group", "Institution"];

const THEMES_WITH_NUMBERS = [
  { number: "Theme_1", name: "Poverty Free and Enhanced Livelihoods Village" },
  { number: "Theme_2", name: "Healthy Village" },
  { number: "Theme_3", name: "Child Friendly Village" },
  { number: "Theme_4", name: "Water Sufficient Village" },
  { number: "Theme_5", name: "Clean and Green Village" },
  { number: "Theme_6", name: "Self sufficient Infrastructure in Village" },
  { number: "Theme_7", name: "Socially Just and Socially Secured Village" },
  { number: "Theme_8", name: "Village with Good Governance" },
  { number: "Theme_9", name: "Women Friendly Village" },
];

// ----------------------------- COMPONENT ---------------------------------
interface InlineEditActionPlanTableProps {
  data: ActionPlanWithWorks[];
}

export function InlineEditActionPlanTable({ data }: InlineEditActionPlanTableProps) {
  const router = useRouter();
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedScheme, setSelectedScheme] = useState<string>("ALL");
  const [editingPlan, setEditingPlan] = useState<ActionPlanWithWorks | null>(null);
  const [formData, setFormData] = useState<Partial<ApprovedActionPlanDetails>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const openEditSheet = (plan: ActionPlanWithWorks) => {
    setEditingPlan(plan);
    setFormData({
      activityCode: plan.activityCode,
      activityName: plan.activityName,
      activityDescription: plan.activityDescription,
      financialYear: plan.financialYear,
      themeName: plan.themeName,
      activityFor: plan.activityFor,
      sector: plan.sector,
      locationofAsset: plan.locationofAsset,
      estimatedCost: plan.estimatedCost,
      generalFund: plan.generalFund,
      scFund: plan.scFund,
      stFund: plan.stFund,
      fundType: plan.fundType,
      totalduration: plan.totalduration,
      schemeName: plan.schemeName,
      upasamiti: plan.upasamiti,
      focusArea: plan.focusArea,
      workType: plan.workType,
      componentType: plan.componentType,
      gramSansad: plan.gramSansad,
      sdgs: plan.sdgs,
      beneficiariesSC: plan.beneficiariesSC,
      beneficiariesST: plan.beneficiariesST,
      beneficiariesGen: plan.beneficiariesGen,
      unitType: plan.unitType,
      totalUnit: plan.totalUnit,
      implementedBy: plan.implementedBy,
      remarks: plan.remarks,
      isPublish: plan.isPublish,
    });
    setSheetOpen(true);
  };

  const handleFieldChange = (field: keyof ApprovedActionPlanDetails, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Fund validation for edit sheet
  const general = formData.generalFund || 0;
  const sc = formData.scFund || 0;
  const st = formData.stFund || 0;
  const estimatedCost = formData.estimatedCost || 0;
  const totalFund = general + sc + st;
  const isFundMatched = totalFund === estimatedCost && estimatedCost > 0;
  const fundDifference = estimatedCost - totalFund;

  const handleSave = async () => {
    if (!editingPlan) return;
    if (estimatedCost > 0 && !isFundMatched) {
      toast({
        title: "Fund Mismatch",
        description: `Total funds (₹${totalFund.toLocaleString(
          "en-IN"
        )}) do not match Estimated Cost (₹${estimatedCost.toLocaleString(
          "en-IN"
        )}). Difference: ₹${Math.abs(fundDifference).toLocaleString("en-IN")}.`,
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      await updateActionPlan(editingPlan.id, formData);
      toast({ title: "Success", description: "Action plan updated successfully." });
      router.refresh();
      setSheetOpen(false);
    } catch (error) {
      console.error("Save failed", error);
      toast({
        title: "Error",
        description: "Failed to save changes. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const formatTheme = (themeName: string | null) => {
    if (!themeName) return "-";
    const found = THEMES_WITH_NUMBERS.find((t) => t.name === themeName);
    return found ? `${found.number} – ${found.name}` : themeName;
  };

  // Helper to compute shortfall for a row
  const computeShortfall = (plan: ActionPlanWithWorks) => {
    const est = plan.estimatedCost || 0;
    const total = (plan.generalFund || 0) + (plan.scFund || 0) + (plan.stFund || 0);
    return est - total;
  };

  // ----------------------------- COLUMNS ----------------------------------
  const columns: ColumnDef<ActionPlanWithWorks>[] = [
    {
      id: "slNo",
      header: "SL No.",
      cell: ({ row, table }) => {
        const pageIndex = table.getState().pagination?.pageIndex ?? 0;
        const pageSize = table.getState().pagination?.pageSize ?? 10;
        return (
          <div className="text-muted-foreground font-medium text-center">
            {pageIndex * pageSize + row.index + 1}
          </div>
        );
      },
    },
    {
      accessorKey: "activityCode",
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="px-0 hover:bg-transparent"
        >
          Activity Code <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => <div className="font-mono text-sm">{row.original.activityCode}</div>,
    },
    {
      accessorKey: "activityName",
      header: "Activity Name",
      cell: ({ row }) => (
        <div className="font-medium min-w-[200px]">{row.original.activityName}</div>
      ),
    },
    {
      accessorKey: "financialYear",
      header: "FY",
      cell: ({ row }) => (
        <Badge variant="outline" className="whitespace-nowrap font-mono text-xs">
          {row.original.financialYear || "-"}
        </Badge>
      ),
    },
    {
      accessorKey: "schemeName",
      header: "Scheme",
      cell: ({ row }) => (
        <div
          className="max-w-[200px] truncate font-medium text-indigo-700 dark:text-indigo-300"
          title={getFundDisplayName(row.original.schemeName ?? "")}
        >
          {row.original.schemeName || "-"}
        </div>
      ),
    },
    {
      accessorKey: "activityDescription",
      header: "Description",
      cell: ({ row }) => (
        <div
          className="max-w-[300px] text-sm text-muted-foreground line-clamp-2"
          title={row.original.activityDescription ?? ""}
        >
          {row.original.activityDescription}
        </div>
      ),
    },

    {
      accessorKey: "themeName",
      header: "Theme",
      cell: ({ row }) => <div>{formatTheme(row.original.themeName)}</div>,
    },
    {
      accessorKey: "activityFor",
      header: "Activity For",
      cell: ({ row }) => <div>{row.original.activityFor || "-"}</div>,
    },
    {
      accessorKey: "sector",
      header: "Sector",
      cell: ({ row }) => <div>{row.original.sector || "-"}</div>,
    },
    {
      accessorKey: "locationofAsset",
      header: "Location",
      cell: ({ row }) => <div>{row.original.locationofAsset || "-"}</div>,
    },
    {
      accessorKey: "estimatedCost",
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          className="px-0 hover:bg-transparent"
        >
          Est. Cost (₹) <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="font-semibold text-right">
          ₹{row.original.estimatedCost?.toLocaleString("en-IN") || 0}
        </div>
      ),
    },

    {
      id: "fundShortfall",
      header: "Fund Shortfall (₹)",
      cell: ({ row }) => {
        const shortfall = computeShortfall(row.original);
        if (shortfall === 0) {
          return (
            <Badge variant="outline" className="bg-green-50 text-green-700">
              Matched
            </Badge>
          );
        } else if (shortfall > 0) {
          return (
            <Badge variant="destructive" className="bg-red-100 text-red-800 hover:bg-red-100">
              <AlertCircle className="h-3 w-3 mr-1" /> ₹{shortfall.toLocaleString("en-IN")} short
            </Badge>
          );
        } else {
          return (
            <Badge variant="outline" className="bg-amber-50 text-amber-700">
              <AlertTriangle className="h-3 w-3 mr-1" /> Over-allocated by ₹{Math.abs(shortfall).toLocaleString("en-IN")}
            </Badge>
          );
        }
      },
    },
    {
      accessorKey: "fundType",
      header: "Fund Type",
      cell: ({ row }) => <Badge variant="secondary">{row.original.fundType || "-"}</Badge>,
    },
    {
      accessorKey: "totalduration",
      header: "Duration",
      cell: ({ row }) => <div>{row.original.totalduration || "-"}</div>,
    },
    {
      accessorKey: "upasamiti",
      header: "Upasamiti",
      cell: ({ row }) => <div>{row.original.upasamiti?.replace(/_/g, " ") || "-"}</div>,
    },




    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => openEditSheet(row.original)}
          className="h-8 px-2"
        >
          <Pencil className="h-3.5 w-3.5 mr-1" />
          Edit
        </Button>
      ),
    },
  ];

  // ----------------------------- FILTERS & DATA ------------------------------
  const availableYears = useMemo(() => {
    const yearSet = new Set<string>(FINANCIAL_YEARS);
    for (const row of data) {
      const normalized = normalizeFinancialYear(row.financialYear);
      if (normalized) yearSet.add(normalized);
    }
    return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  }, [data]);

  const yearFilteredData = useMemo(() => {
    if (selectedYear === "ALL") return data;
    return data.filter(
      (d) => normalizeFinancialYear(d.financialYear) === normalizeFinancialYear(selectedYear)
    );
  }, [data, selectedYear]);

  const availableSchemes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of yearFilteredData) {
      const scheme = (row.schemeName || "").trim();
      if (!scheme) continue;
      counts.set(scheme, (counts.get(scheme) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [yearFilteredData]);

  const filteredData = useMemo(() => {
    if (selectedScheme === "ALL") return yearFilteredData;
    return yearFilteredData.filter(
      (d) => (d.schemeName || "").trim() === selectedScheme
    );
  }, [yearFilteredData, selectedScheme]);

  const editYearOptions = useMemo(() => {
    const set = new Set<string>(availableYears);
    if (formData.financialYear) set.add(formData.financialYear);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [availableYears, formData.financialYear]);

  return (
    <div className="space-y-8">
      {/* Financial Year & Scheme Selectors */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-indigo-500/5 dark:via-purple-500/5 dark:to-pink-500/5 p-6 rounded-2xl border border-indigo-100 dark:border-zinc-800 transition-all duration-300 hover:shadow-md">
        <div className="flex items-center gap-4 w-full lg:w-auto">
          <div className="bg-white dark:bg-zinc-900 p-3 rounded-xl shadow-sm border border-indigo-50 dark:border-zinc-800 text-indigo-600 dark:text-indigo-400">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <Label className="text-lg font-bold text-gray-900 dark:text-gray-100">
              Filter Plans
            </Label>
            <p className="text-sm text-muted-foreground mt-0.5">
              Showing {filteredData.length} of {data.length} approved plans
              {selectedYear !== "ALL" ? ` for ${selectedYear}` : ""}
              {selectedScheme !== "ALL" ? ` · ${selectedScheme}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <Select
            value={selectedYear}
            onValueChange={(value) => {
              setSelectedYear(value);
              setSelectedScheme("ALL");
            }}
          >
            <SelectTrigger className="w-full sm:w-[210px] h-11 bg-white dark:bg-zinc-900 border-indigo-100 dark:border-zinc-700 shadow-sm rounded-xl text-sm font-medium focus:ring-indigo-500 transition-all">
              <SelectValue placeholder="Financial year..." />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-indigo-100 dark:border-zinc-800 shadow-lg">
              <SelectItem value="ALL" className="rounded-lg my-0.5 cursor-pointer font-medium">
                All Years ({data.length})
              </SelectItem>
              {availableYears.map((year) => {
                const count = data.filter(
                  (d) => normalizeFinancialYear(d.financialYear) === year
                ).length;
                return (
                  <SelectItem
                    key={year}
                    value={year}
                    className="rounded-lg my-0.5 cursor-pointer hover:bg-indigo-50 dark:hover:bg-zinc-800"
                  >
                    {year} {count > 0 ? `(${count})` : ""}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>

          <Select value={selectedScheme} onValueChange={setSelectedScheme}>
            <SelectTrigger className="w-full sm:w-[240px] h-11 bg-white dark:bg-zinc-900 border-indigo-100 dark:border-zinc-700 shadow-sm rounded-xl text-sm font-medium focus:ring-indigo-500 transition-all">
              <SelectValue placeholder="All schemes..." />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-indigo-100 dark:border-zinc-800 shadow-lg max-h-72">
              <SelectItem value="ALL" className="rounded-lg my-0.5 cursor-pointer font-medium">
                All Schemes ({yearFilteredData.length})
              </SelectItem>
              {availableSchemes.map(([scheme, count]) => (
                <SelectItem
                  key={scheme}
                  value={scheme}
                  className="rounded-lg my-0.5 cursor-pointer hover:bg-indigo-50 dark:hover:bg-zinc-800"
                >
                  {scheme} ({count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {data.length > 0 ? (
        <div className="animate-in slide-in-from-bottom-4 fade-in duration-500">
          <DataTable columns={columns} data={filteredData} />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 px-4 border-2 border-dashed border-indigo-100 dark:border-zinc-800 rounded-3xl bg-indigo-50/30 dark:bg-zinc-900/30 animate-in fade-in duration-500">
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl shadow-sm border border-indigo-50 dark:border-zinc-800 mb-6 relative">
            <div className="absolute -top-2 -right-2 w-6 h-6 bg-indigo-500 rounded-full animate-ping opacity-20" />
            <FileQuestion className="w-12 h-12 text-indigo-400" strokeWidth={1.5} />
          </div>
          <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">No Action Plans Found</h3>
          <p className="text-muted-foreground text-center max-w-md text-lg">
            No approved action plans are saved for this Gram Panchayat yet. Upload a GP-wise Excel template or add a single plan to get started.
          </p>
        </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-3xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Edit Action Plan Activity</SheetTitle>
          </SheetHeader>

          <div className="py-6 space-y-6">
            {/* Section: Basic Info */}
            <div className="border-l-4 border-blue-500 pl-4 space-y-4">
              <h3 className="text-lg font-semibold">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="activityName">Activity Name *</Label>
                  <Input
                    id="activityName"
                    value={formData.activityName || ""}
                    onChange={(e) => handleFieldChange("activityName", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="activityCode">Activity Code</Label>
                  <Input
                    id="activityCode"
                    value={formData.activityCode || ""}
                    onChange={(e) => handleFieldChange("activityCode", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="financialYear">Financial Year</Label>
                  <Select
                    value={formData.financialYear || ""}
                    onValueChange={(v) => handleFieldChange("financialYear", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select year" />
                    </SelectTrigger>
                    <SelectContent>
                      {editYearOptions.map((year) => (
                        <SelectItem key={year} value={year}>
                          {year}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="themeName">Theme</Label>
                  <Select
                    value={formData.themeName || ""}
                    onValueChange={(v) => handleFieldChange("themeName", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select theme" />
                    </SelectTrigger>
                    <SelectContent>
                      {THEMES_WITH_NUMBERS.map((theme) => (
                        <SelectItem key={theme.number} value={theme.name}>
                          {theme.number} – {theme.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="activityDescription">Description</Label>
                  <Textarea
                    id="activityDescription"
                    value={formData.activityDescription || ""}
                    onChange={(e) => handleFieldChange("activityDescription", e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
            </div>

            {/* Section: Classification */}
            <div className="border-l-4 border-purple-500 pl-4 space-y-4">
              <h3 className="text-lg font-semibold">Classification</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sector">Sector</Label>
                  <Select
                    value={formData.sector || ""}
                    onValueChange={(v) => handleFieldChange("sector", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select sector" />
                    </SelectTrigger>
                    <SelectContent>
                      {SECTORS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="upasamiti">Upasamiti</Label>
                  <Select
                    value={formData.upasamiti || ""}
                    onValueChange={(v) => handleFieldChange("upasamiti", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Upasamiti" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(UpasamitiName).map((name) => (
                        <SelectItem key={name} value={name}>
                          {name.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="activityFor">Target Audience</Label>
                  <Select
                    value={formData.activityFor || ""}
                    onValueChange={(v) => handleFieldChange("activityFor", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIVITY_FOR_OPTIONS.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workType">Work Type</Label>
                  <Select
                    value={formData.workType || ""}
                    onValueChange={(v) => handleFieldChange("workType", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {WORK_TYPES.map((w) => (
                        <SelectItem key={w} value={w}>
                          {w}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="componentType">Component Type</Label>
                  <Select
                    value={formData.componentType || ""}
                    onValueChange={(v) => handleFieldChange("componentType", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select component" />
                    </SelectTrigger>
                    <SelectContent>
                      {COMPONENT_TYPES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="locationofAsset">Location of Asset</Label>
                  <Input
                    id="locationofAsset"
                    value={formData.locationofAsset || ""}
                    onChange={(e) => handleFieldChange("locationofAsset", e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Section: Funding & Budget */}
            <div className="border-l-4 border-green-500 pl-4 space-y-4">
              <h3 className="text-lg font-semibold">Funding & Budget</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Scheme Name - Grouped Select */}
                <div className="space-y-2">
                  <Label htmlFor="schemeName">Scheme Source</Label>
                  <Select
                    value={formData.schemeName || ""}
                    onValueChange={(v) => handleFieldChange("schemeName", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Scheme" />
                    </SelectTrigger>
                    <SelectContent>
                      {SCHEME_FUNDS.map((group, idx) => (
                        <SelectGroup key={idx}>
                          <SelectLabel className="font-bold text-gray-900 bg-gray-100">
                            {group.category}
                          </SelectLabel>
                          {group.funds.map((fund) => (
                            <SelectItem key={fund} value={fund}>
                              {fund}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fundType">Fund Type</Label>
                  <Select
                    value={formData.fundType || ""}
                    onValueChange={(v) => handleFieldChange("fundType", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select fund type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Tied">Tied</SelectItem>
                      <SelectItem value="Untied">Untied</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="estimatedCost">Total Estimated Cost (₹)</Label>
                  <Input
                    id="estimatedCost"
                    type="number"
                    value={formData.estimatedCost || 0}
                    onChange={(e) =>
                      handleFieldChange("estimatedCost", parseInt(e.target.value) || 0)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="totalduration">Total Duration</Label>
                  <Input
                    id="totalduration"
                    value={formData.totalduration || ""}
                    onChange={(e) => handleFieldChange("totalduration", e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="generalFund">General Fund (₹)</Label>
                  <Input
                    id="generalFund"
                    type="number"
                    value={formData.generalFund || 0}
                    onChange={(e) =>
                      handleFieldChange("generalFund", parseInt(e.target.value) || 0)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="scFund">SC Fund (₹)</Label>
                  <Input
                    id="scFund"
                    type="number"
                    value={formData.scFund || 0}
                    onChange={(e) =>
                      handleFieldChange("scFund", parseInt(e.target.value) || 0)
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stFund">ST Fund (₹)</Label>
                  <Input
                    id="stFund"
                    type="number"
                    value={formData.stFund || 0}
                    onChange={(e) =>
                      handleFieldChange("stFund", parseInt(e.target.value) || 0)
                    }
                  />
                </div>
              </div>

              {/* Fund Validation Status */}
              {estimatedCost > 0 && (
                <div
                  className={cn(
                    "p-3 rounded-md flex items-center justify-between",
                    isFundMatched
                      ? "bg-green-50 border border-green-200"
                      : "bg-red-50 border border-red-200"
                  )}
                >
                  <div className="text-sm">
                    <span className="font-medium">Fund Distribution:</span> ₹
                    {totalFund.toLocaleString("en-IN")} allocated of ₹
                    {estimatedCost.toLocaleString("en-IN")}
                  </div>
                  {isFundMatched ? (
                    <Badge className="bg-green-600">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Matched
                    </Badge>
                  ) : (
                    <Badge variant="destructive">
                      <AlertCircle className="h-3 w-3 mr-1" /> Short by ₹
                      {Math.abs(fundDifference).toLocaleString("en-IN")}
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {/* Section: Beneficiaries & Units */}
            <div className="border-l-4 border-orange-500 pl-4 space-y-4">
              <h3 className="text-lg font-semibold">Beneficiaries & Units</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="beneficiariesSC">Beneficiaries (SC)</Label>
                  <Input
                    id="beneficiariesSC"
                    type="number"
                    value={formData.beneficiariesSC || 0}
                    onChange={(e) =>
                      handleFieldChange("beneficiariesSC", parseInt(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="beneficiariesST">Beneficiaries (ST)</Label>
                  <Input
                    id="beneficiariesST"
                    type="number"
                    value={formData.beneficiariesST || 0}
                    onChange={(e) =>
                      handleFieldChange("beneficiariesST", parseInt(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="beneficiariesGen">Beneficiaries (Gen)</Label>
                  <Input
                    id="beneficiariesGen"
                    type="number"
                    value={formData.beneficiariesGen || 0}
                    onChange={(e) =>
                      handleFieldChange("beneficiariesGen", parseInt(e.target.value) || 0)
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unitType">Unit Type</Label>
                  <Input
                    id="unitType"
                    value={formData.unitType || ""}
                    onChange={(e) => handleFieldChange("unitType", e.target.value)}
                    placeholder="e.g. Nos, Meters"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="totalUnit">Total Unit</Label>
                  <Input
                    id="totalUnit"
                    type="number"
                    value={formData.totalUnit || 0}
                    onChange={(e) =>
                      handleFieldChange("totalUnit", parseInt(e.target.value) || 0)
                    }
                  />
                </div>
              </div>
            </div>

            {/* Section: Additional Info */}
            <div className="border-l-4 border-gray-500 pl-4 space-y-4">
              <h3 className="text-lg font-semibold">Additional Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="focusArea">Focus Area</Label>
                  <Input
                    id="focusArea"
                    value={formData.focusArea || ""}
                    onChange={(e) => handleFieldChange("focusArea", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gramSansad">Gram Sansad</Label>
                  <Input
                    id="gramSansad"
                    value={formData.gramSansad || ""}
                    onChange={(e) => handleFieldChange("gramSansad", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sdgs">SDGs</Label>
                  <Input
                    id="sdgs"
                    value={formData.sdgs || ""}
                    onChange={(e) => handleFieldChange("sdgs", e.target.value)}
                    placeholder="e.g. 1,2,3"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="implementedBy">Implemented By</Label>
                  <Input
                    id="implementedBy"
                    value={formData.implementedBy || ""}
                    onChange={(e) => handleFieldChange("implementedBy", e.target.value)}
                  />
                </div>
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="remarks">Remarks</Label>
                  <Textarea
                    id="remarks"
                    value={formData.remarks || ""}
                    onChange={(e) => handleFieldChange("remarks", e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="isPublish">Publication Status</Label>
                  <Select
                    value={formData.isPublish ? "true" : "false"}
                    onValueChange={(v) => handleFieldChange("isPublish", v === "true")}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Published?" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="true">Published</SelectItem>
                      <SelectItem value="false">Draft</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>

          <SheetFooter className="mt-6 gap-2">
            <SheetClose asChild>
              <Button variant="outline">Cancel</Button>
            </SheetClose>
            <Button onClick={handleSave} disabled={isSaving || (estimatedCost > 0 && !isFundMatched)}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
