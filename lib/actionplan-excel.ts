import * as XLSX from "xlsx";
import { actionplanschema, type ActionPlanDetailsProps } from "@/schema/actionplan";
import { SCHEME_FUNDS } from "@/constants/funds";
import type { GPInfo } from "@/constants/gpinfor";

export const FINANCIAL_YEAR_OPTIONS = [
  "2024-25",
  "2025-26",
  "2026-27",
  "2027-28",
  "2028-29",
  "2029-30",
  "2030-31",
] as const;

export const UPASAMITI_OPTIONS = [
  { value: "Janasastha", label: "Janasastha (Public Health)" },
  { value: "Nari_O_Sishu", label: "Nari O Sishu Unnoyan (Women & Child Dev)" },
  { value: "Samajkalyan", label: "Samajkalyan (Social Welfare)" },
  { value: "Krishi", label: "Krishi (Agriculture)" },
  { value: "Pranisampad_Bikash", label: "Pranisampad Bikash (Animal Resources)" },
  { value: "Silpa", label: "Silpa (Industry / Infrastructure)" },
  { value: "Parikathama", label: "Parikathama" },
  { value: "Annayna_o_Bividho", label: "Annayna O Bividho (Others)" },
] as const;

export const THEME_OPTIONS = [
  "Poverty Free and Enhanced Livelihood Village",
  "Healthy Village",
  "Child Friendly Village",
  "Water Sufficient Village",
  "Clean and Green Village",
  "Self Sufficient Infrastructure in Village",
  "Socially Secured Village",
  "Village with Good Governance",
  "Women Friendly Village",
] as const;

export const SECTOR_OPTIONS = [
  "Infrastructure",
  "Education",
  "Health",
  "Agriculture",
  "Sanitation",
  "Water Supply",
] as const;

export const FUND_TYPE_OPTIONS = ["Tied", "Untied"] as const;

export const ALL_SCHEME_NAMES: string[] = Array.from(
  new Set(SCHEME_FUNDS.flatMap((group) => group.funds))
);

export type ActionPlanColumnGroup =
  | "Classification"
  | "Activity"
  | "Budget"
  | "Additional"
  | "Beneficiaries";

export interface ActionPlanColumnMeta {
  key: string;
  label: string;
  group: ActionPlanColumnGroup;
  required: boolean;
  type: "text" | "number" | "enum";
  description: string;
  example: string;
  width: number;
  aliases?: string[];
}

export const ACTION_PLAN_COLUMNS: ActionPlanColumnMeta[] = [
  {
    key: "gpCode",
    label: "GP Code",
    group: "Classification",
    required: false,
    type: "text",
    description: "Optional GP code guard (prevents uploading to wrong GP)",
    example: "KMGP",
    width: 12,
    aliases: ["gp_code", "gp", "gram panchayat code", "gpcode"],
  },
  {
    key: "financialYear",
    label: "Financial Year",
    group: "Classification",
    required: true,
    type: "text",
    description: "Format YYYY-YYYY (e.g., 2026-2027)",
    example: "2026-2027",
    width: 15,
    aliases: ["fy", "financial_year", "year"],
  },
  {
    key: "upasamiti",
    label: "Upasamiti",
    group: "Classification",
    required: false,
    type: "enum",
    description: `Optional. One of: ${UPASAMITI_OPTIONS.map((o) => o.value).join(", ")}`,
    example: "Annayna_o_Bividho",
    width: 22,
    aliases: ["upa samiti", "upasamiti name", "subcommittee"],
  },
  {
    key: "themeName",
    label: "Theme Name",
    group: "Classification",
    required: true,
    type: "enum",
    description: "LSDG Theme name (see Allowed Values sheet)",
    example: "Child Friendly Village",
    width: 34,
    aliases: ["theme", "theme_name", "lsdg theme"],
  },
  {
    key: "sector",
    label: "Sector",
    group: "Classification",
    required: true,
    type: "text",
    description: "Work sector (e.g., Infrastructure, Health, Water Supply)",
    example: "Infrastructure",
    width: 20,
    aliases: ["work sector"],
  },
  {
    key: "activityCode",
    label: "Activity Code",
    group: "Activity",
    required: true,
    type: "text",
    description: "Unique code within the Gram Panchayat",
    example: "ACT-2026-001",
    width: 18,
    aliases: ["activity_code", "code", "work code", "plan code"],
  },
  {
    key: "activityName",
    label: "Activity Name",
    group: "Activity",
    required: true,
    type: "text",
    description: "Brief title of the work (min 2 chars)",
    example: "Repair of Anganwadi Centre",
    width: 34,
    aliases: ["activity_name", "work name", "title", "name of work"],
  },
  {
    key: "activityDescription",
    label: "Activity Description",
    group: "Activity",
    required: true,
    type: "text",
    description: "Detailed description of the activity (min 10 chars)",
    example: "Maintenance and repair of Anganwadi Centre building under Gram Panchayat",
    width: 42,
    aliases: ["activity_description", "description", "details", "work description"],
  },
  {
    key: "activityFor",
    label: "Activity For",
    group: "Activity",
    required: true,
    type: "text",
    description: "Target group (e.g., All, General Public, Farmers, Children)",
    example: "All",
    width: 18,
    aliases: ["activity_for", "target audience", "target group"],
  },
  {
    key: "locationofAsset",
    label: "Location of Asset",
    group: "Activity",
    required: true,
    type: "text",
    description: "Specific village / sansad / site location",
    example: "Sansad No 1",
    width: 24,
    aliases: ["location", "location_of_asset", "site", "asset location"],
  },
  {
    key: "totalduration",
    label: "Total Duration",
    group: "Activity",
    required: true,
    type: "text",
    description: "Expected completion time (e.g., 30 Days, 3 Months)",
    example: "60 Days",
    width: 16,
    aliases: ["total_duration", "duration", "time"],
  },
  {
    key: "schemeName",
    label: "Scheme Name",
    group: "Budget",
    required: true,
    type: "text",
    description: "Funding scheme source (see Allowed Values sheet)",
    example: "15th CFC",
    width: 24,
    aliases: ["scheme", "scheme_name", "scheme source", "fund source", "source of fund"],
  },
  {
    key: "fundType",
    label: "Fund Type",
    group: "Budget",
    required: true,
    type: "enum",
    description: "Strictly Tied or Untied",
    example: "Untied",
    width: 12,
    aliases: ["fund_type", "tied/untied", "fund type category"],
  },
  {
    key: "estimatedCost",
    label: "Estimated Cost (₹)",
    group: "Budget",
    required: true,
    type: "number",
    description: "Positive whole number. Must equal generalFund + scFund + stFund",
    example: "200000",
    width: 18,
    aliases: [
      "estimated_cost",
      "estimated cost",
      "estimated cost rs",
      "estimated cost inr",
      "total cost",
      "total estimated cost",
      "estimate",
    ],
  },
  {
    key: "generalFund",
    label: "General Fund (₹)",
    group: "Budget",
    required: true,
    type: "number",
    description: "Whole number >= 0",
    example: "150000",
    width: 16,
    aliases: ["general_fund", "gen fund", "general fund split"],
  },
  {
    key: "scFund",
    label: "SC Fund (₹)",
    group: "Budget",
    required: true,
    type: "number",
    description: "Whole number >= 0",
    example: "30000",
    width: 14,
    aliases: ["sc_fund", "sc fund split"],
  },
  {
    key: "stFund",
    label: "ST Fund (₹)",
    group: "Budget",
    required: true,
    type: "number",
    description: "Whole number >= 0",
    example: "20000",
    width: 14,
    aliases: ["st_fund", "st fund split"],
  },
  {
    key: "focusArea",
    label: "Focus Area",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional focus area",
    example: "Infrastructure",
    width: 18,
    aliases: ["focus_area"],
  },
  {
    key: "workType",
    label: "Work Type",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional work type (e.g., New, Renovation, Maintenance)",
    example: "Renovation",
    width: 16,
    aliases: ["work_type"],
  },
  {
    key: "componentType",
    label: "Component Type",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional component type (e.g., Building, Road, Drain)",
    example: "Building",
    width: 18,
    aliases: ["component_type"],
  },
  {
    key: "gramSansad",
    label: "Gram Sansad",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional Gram Sansad name or number",
    example: "Sansad No 1",
    width: 20,
    aliases: ["gram_sansad", "sansad"],
  },
  {
    key: "sdgs",
    label: "SDGs",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional SDG tag (e.g., SDG-4)",
    example: "SDG-4",
    width: 14,
    aliases: ["sdg"],
  },
  {
    key: "implementedBy",
    label: "Implemented By",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional implementing agency (e.g., GP)",
    example: "GP",
    width: 16,
    aliases: ["implemented_by", "implementer", "agency"],
  },
  {
    key: "beneficiariesSC",
    label: "Beneficiaries SC",
    group: "Beneficiaries",
    required: false,
    type: "number",
    description: "Optional expected SC beneficiaries (whole number, default 0)",
    example: "20",
    width: 16,
    aliases: ["beneficiaries_sc", "expected sc", "sc beneficiaries"],
  },
  {
    key: "beneficiariesST",
    label: "Beneficiaries ST",
    group: "Beneficiaries",
    required: false,
    type: "number",
    description: "Optional expected ST beneficiaries (whole number, default 0)",
    example: "15",
    width: 16,
    aliases: ["beneficiaries_st", "expected st", "st beneficiaries"],
  },
  {
    key: "beneficiariesGen",
    label: "Beneficiaries Gen",
    group: "Beneficiaries",
    required: false,
    type: "number",
    description: "Optional expected General beneficiaries (whole number, default 0)",
    example: "65",
    width: 16,
    aliases: ["beneficiaries_gen", "expected gen", "general beneficiaries"],
  },
  {
    key: "unitType",
    label: "Unit Type",
    group: "Beneficiaries",
    required: false,
    type: "text",
    description: "Optional unit (e.g., Nos, Meter, Rooms)",
    example: "Nos",
    width: 14,
    aliases: ["unit_type", "unit"],
  },
  {
    key: "totalUnit",
    label: "Total Unit",
    group: "Beneficiaries",
    required: false,
    type: "number",
    description: "Optional total units (whole number, default 0)",
    example: "1",
    width: 14,
    aliases: ["total_unit", "units", "qty"],
  },
  {
    key: "remarks",
    label: "Remarks",
    group: "Additional",
    required: false,
    type: "text",
    description: "Optional remarks or notes",
    example: "",
    width: 28,
    aliases: ["remark", "note", "notes"],
  },
];

export const DATA_SHEET_NAME = "GP Action Plan";
export const INFO_SHEET_NAME = "GP Info & Instructions";
export const ALLOWED_VALUES_SHEET_NAME = "Allowed Values";

function sanitizeFileSegment(value: string): string {
  return (value || "GP")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "") || "GP";
}

function normalizeHeaderKey(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/₹|\(rs\.?\)|\(inr\)/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

const COLUMN_LOOKUP_MAP: Map<string, string> = (() => {
  const map = new Map<string, string>();
  for (const col of ACTION_PLAN_COLUMNS) {
    map.set(normalizeHeaderKey(col.key), col.key);
    map.set(normalizeHeaderKey(col.label), col.key);
    if (col.aliases) {
      for (const alias of col.aliases) {
        map.set(normalizeHeaderKey(alias), col.key);
      }
    }
  }
  return map;
})();

const UPASAMITI_LOOKUP_MAP = new Map<string, string>(
  UPASAMITI_OPTIONS.map((o) => [o.value.toLowerCase(), o.value])
);

function buildTemplateWorkbook(params: {
  gp: Partial<GPInfo>;
  financialYear: string;
  includeSampleRow: boolean;
}) {
  const { gp, financialYear, includeSampleRow } = params;
  const gpCode = (gp.gpcode || "GP").trim().toUpperCase();
  const gpName = gp.gpname || "Gram Panchayat";
  const headers = ACTION_PLAN_COLUMNS.map((c) => c.key);

  const dataRows: (string | number)[][] = [];
  if (includeSampleRow) {
    const sampleMap: Record<string, string | number> = {
      gpCode,
      financialYear,
      upasamiti: "Annayna_o_Bividho",
      themeName: "Child Friendly Village",
      sector: "Infrastructure",
      activityCode: `ACT-${gpCode}-${financialYear.slice(0, 4)}-001`,
      activityName: "Maintenance of Anganwadi Centre",
      activityDescription: `Repair and maintenance of Anganwadi Centre building under ${gpName}`,
      activityFor: "All",
      locationofAsset: "Sansad No 1",
      totalduration: "60 Days",
      schemeName: "15th CFC",
      fundType: "Untied",
      estimatedCost: 200000,
      generalFund: 150000,
      scFund: 30000,
      stFund: 20000,
      focusArea: "Infrastructure",
      workType: "Renovation",
      componentType: "Building",
      gramSansad: "Sansad No 1",
      sdgs: "SDG-4",
      implementedBy: "GP",
      beneficiariesSC: 20,
      beneficiariesST: 15,
      beneficiariesGen: 65,
      unitType: "Nos",
      totalUnit: 1,
      remarks: "Sample row - replace or delete before uploading real data",
    };
    dataRows.push(headers.map((h) => sampleMap[h] ?? ""));
  }

  const wb = XLSX.utils.book_new();

  // Sheet 1: GP Action Plan (Header row on Row 1; blank data rows for blank template)
  const wsData = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);
  wsData["!cols"] = ACTION_PLAN_COLUMNS.map((col) => ({ wch: col.width }));
  wsData["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: Math.max(dataRows.length, 1), c: headers.length - 1 },
    }),
  };
  XLSX.utils.book_append_sheet(wb, wsData, DATA_SHEET_NAME);

  // Sheet 2: GP Info & Instructions
  const infoRows: (string | number)[][] = [
    ["GRAM PANCHAYAT ACTION PLAN — TEMPLATE DETAILS"],
    ["Field", "Value"],
    ["GP Name", gpName],
    ["GP Code", gpCode],
    ["Block", gp.blockname || ""],
    ["District", gp.district || ""],
    ["State", gp.state || "West Bengal"],
    ["LGD Code", gp.lgdCode || ""],
    ["Financial Year", financialYear],
    ["Template Type", includeSampleRow ? "Sample Template (1 Example Row)" : "Blank Template (Ready to Fill)"],
    ["Generated On", new Date().toLocaleString("en-IN")],
    [],
    ["IMPORTANT INSTRUCTIONS"],
    ["1", "Do NOT rename or delete the Row 1 column headers in the 'GP Action Plan' sheet."],
    ["2", "Fill one activity/work per row starting from Row 2 in the 'GP Action Plan' sheet."],
    ["3", "Estimated Cost must be a positive whole number and MUST equal generalFund + scFund + stFund."],
    ["4", "activityCode must be unique within this Gram Panchayat."],
    ["5", "fundType must be strictly 'Tied' or 'Untied'."],
    ["6", "If you fill 'upasamiti', use an exact value from the 'Allowed Values' sheet."],
    ["7", "Leaving 'gpCode' blank is allowed — it will automatically upload to the selected GP. Filling it protects against accidental upload to the wrong GP."],
    [],
    ["COLUMN GUIDE"],
    ["Column Key", "Display Name", "Group", "Required", "Type", "Description", "Example"],
    ...ACTION_PLAN_COLUMNS.map((col) => [
      col.key,
      col.label,
      col.group,
      col.required ? "YES" : "No",
      col.type,
      col.description,
      col.example,
    ]),
  ];
  const wsInfo = XLSX.utils.aoa_to_sheet(infoRows);
  wsInfo["!cols"] = [
    { wch: 24 },
    { wch: 26 },
    { wch: 15 },
    { wch: 10 },
    { wch: 10 },
    { wch: 52 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsInfo, INFO_SHEET_NAME);

  // Sheet 3: Allowed Values reference
  const maxLen = Math.max(
    FINANCIAL_YEAR_OPTIONS.length,
    UPASAMITI_OPTIONS.length,
    THEME_OPTIONS.length,
    SECTOR_OPTIONS.length,
    FUND_TYPE_OPTIONS.length,
    ALL_SCHEME_NAMES.length
  );
  const allowedHeader = [
    "Financial Year",
    "Upasamiti (Use Exact Value)",
    "Upasamiti Description",
    "Theme Name",
    "Sector",
    "Fund Type",
    "Scheme Name",
  ];
  const allowedRows: string[][] = [];
  for (let i = 0; i < maxLen; i++) {
    allowedRows.push([
      FINANCIAL_YEAR_OPTIONS[i] ?? "",
      UPASAMITI_OPTIONS[i]?.value ?? "",
      UPASAMITI_OPTIONS[i]?.label ?? "",
      THEME_OPTIONS[i] ?? "",
      SECTOR_OPTIONS[i] ?? "",
      FUND_TYPE_OPTIONS[i] ?? "",
      ALL_SCHEME_NAMES[i] ?? "",
    ]);
  }
  const wsAllowed = XLSX.utils.aoa_to_sheet([allowedHeader, ...allowedRows]);
  wsAllowed["!cols"] = [
    { wch: 16 },
    { wch: 24 },
    { wch: 36 },
    { wch: 42 },
    { wch: 18 },
    { wch: 12 },
    { wch: 40 },
  ];
  XLSX.utils.book_append_sheet(wb, wsAllowed, ALLOWED_VALUES_SHEET_NAME);

  return wb;
}

export function downloadBlankGpTemplate(params: {
  gp: Partial<GPInfo>;
  financialYear: string;
}) {
  const wb = buildTemplateWorkbook({ ...params, includeSampleRow: false });
  const gpSegment = sanitizeFileSegment(params.gp.gpcode || params.gp.gpname || "GP");
  const fySegment = sanitizeFileSegment(params.financialYear);
  XLSX.writeFile(wb, `${gpSegment}_Action_Plan_Blank_Template_${fySegment}.xlsx`);
}

export function downloadSampleGpTemplate(params: {
  gp: Partial<GPInfo>;
  financialYear: string;
}) {
  const wb = buildTemplateWorkbook({ ...params, includeSampleRow: true });
  const gpSegment = sanitizeFileSegment(params.gp.gpcode || params.gp.gpname || "GP");
  const fySegment = sanitizeFileSegment(params.financialYear);
  XLSX.writeFile(wb, `${gpSegment}_Action_Plan_Sample_Template_${fySegment}.xlsx`);
}

export interface ParsedActionPlanRow {
  rowNumber: number;
  rawGpCode?: string;
  data: ActionPlanDetailsProps | null;
  preview: {
    financialYear: string;
    activityCode: string;
    activityName: string;
    themeName: string;
    sector: string;
    schemeName: string;
    fundType: string;
    upasamiti: string;
    gramSansad: string;
    estimatedCost: number;
    generalFund: number;
    scFund: number;
    stFund: number;
  };
  errors: string[];
  isDuplicateInFile: boolean;
  status: "valid" | "error" | "duplicate";
  rawRow: Record<string, unknown>;
}

export interface ParsedWorkbookSummary {
  totalRows: number;
  validRows: number;
  errorRows: number;
  duplicateRows: number;
  totalEstimatedCost: number;
  totalGeneralFund: number;
  totalScFund: number;
  totalStFund: number;
}

export interface ParsedWorkbookResult {
  sheetName: string;
  rows: ParsedActionPlanRow[];
  detectedGpCode?: string;
  detectedGpName?: string;
  gpMismatchWarning?: string;
  missingRequiredHeaders: string[];
  summary: ParsedWorkbookSummary;
}

function parseStrictNumber(
  raw: unknown,
  label: string,
  opts: { required: boolean; positive?: boolean }
): { value: number; error?: string } {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    if (opts.required) {
      return { value: 0, error: `Missing ${label}` };
    }
    return { value: 0 };
  }

  const cleaned =
    typeof raw === "number"
      ? raw
      : Number(String(raw).replace(/[₹,\s]/g, ""));

  if (!Number.isFinite(cleaned)) {
    return { value: 0, error: `${label} must be a valid number (got "${String(raw)}")` };
  }

  if (!Number.isInteger(cleaned)) {
    return { value: cleaned, error: `${label} must be a whole number (got ${cleaned})` };
  }

  if (cleaned < 0) {
    return { value: cleaned, error: `${label} cannot be negative` };
  }

  if (opts.positive && cleaned <= 0) {
    return { value: cleaned, error: `${label} must be greater than 0` };
  }

  return { value: cleaned };
}

function readEmbeddedGpInfo(workbook: XLSX.WorkBook): {
  gpCode?: string;
  gpName?: string;
} {
  const infoSheet = workbook.Sheets[INFO_SHEET_NAME];
  if (!infoSheet) return {};
  const rows = XLSX.utils.sheet_to_json<unknown[]>(infoSheet, { header: 1 });
  let gpCode: string | undefined;
  let gpName: string | undefined;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const key = String(row[0] ?? "").trim().toLowerCase();
    const val = String(row[1] ?? "").trim();
    if (!val) continue;
    if (key === "gp code") gpCode = val.toUpperCase();
    if (key === "gp name") gpName = val;
  }
  return { gpCode, gpName };
}

export async function parseAndValidateExcelFile(
  file: File,
  options: { expectedGpCode?: string } = {}
): Promise<ParsedWorkbookResult> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: "array" });

  if (!workbook.SheetNames.length) {
    throw new Error("The uploaded workbook has no sheets.");
  }

  const sheetName = workbook.SheetNames.includes(DATA_SHEET_NAME)
    ? DATA_SHEET_NAME
    : workbook.SheetNames[0];

  const worksheet = workbook.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: "",
    blankrows: true,
  });

  if (aoa.length === 0) {
    throw new Error("The selected sheet is empty.");
  }

  // Locate first non-empty row as header row so Excel row numbers stay exact
  const headerRowIndex = aoa.findIndex((row) =>
    Array.isArray(row) &&
    row.some((cell) => cell !== undefined && cell !== null && String(cell).trim() !== "")
  );
  if (headerRowIndex === -1) {
    throw new Error("The selected sheet is empty.");
  }

  const headerRow = (aoa[headerRowIndex] as unknown[]).map((h) => String(h ?? "").trim());
  const headerIndexToKey = new Map<number, string>();
  const presentKeys = new Set<string>();

  headerRow.forEach((header, idx) => {
    const canonical = COLUMN_LOOKUP_MAP.get(normalizeHeaderKey(header));
    if (canonical) {
      headerIndexToKey.set(idx, canonical);
      presentKeys.add(canonical);
    }
  });

  const missingRequiredHeaders = ACTION_PLAN_COLUMNS.filter(
    (col) => col.required && !presentKeys.has(col.key)
  ).map((col) => col.key);

  const embeddedGp = readEmbeddedGpInfo(workbook);
  let detectedGpCode = embeddedGp.gpCode;
  const detectedGpName = embeddedGp.gpName;

  const seenActivityCodes = new Set<string>();
  const mismatchedRowGpCodes = new Set<string>();
  const rows: ParsedActionPlanRow[] = [];

  for (let i = headerRowIndex + 1; i < aoa.length; i++) {
    const rawCells = aoa[i] as unknown[];
    const hasContent = rawCells.some(
      (cell) => cell !== undefined && cell !== null && String(cell).trim() !== ""
    );
    if (!hasContent) continue; // skip blank rows cleanly

    const rowNumber = i + 1; // Excel 1-indexed row number
    const mapped: Record<string, unknown> = {};
    const rawRow: Record<string, unknown> = {};

    headerRow.forEach((header, colIdx) => {
      const value = rawCells[colIdx] ?? "";
      if (header) rawRow[header] = value;
      const canonical = headerIndexToKey.get(colIdx);
      if (canonical) {
        mapped[canonical] = value;
      }
    });

    const getStr = (key: string) => {
      const v = mapped[key];
      return v === undefined || v === null ? "" : String(v).trim();
    };
    const getOptStr = (key: string) => {
      const v = getStr(key);
      return v === "" ? undefined : v;
    };

    const rowErrors: string[] = [];

    const rawGpCode = getStr("gpCode").toUpperCase() || undefined;
    if (rawGpCode && !detectedGpCode) detectedGpCode = rawGpCode;
    if (
      rawGpCode &&
      options.expectedGpCode &&
      rawGpCode !== options.expectedGpCode.trim().toUpperCase()
    ) {
      mismatchedRowGpCodes.add(rawGpCode);
      rowErrors.push(
        `GP Code mismatch: row has "${rawGpCode}", selected GP is "${options.expectedGpCode.toUpperCase()}"`
      );
    }

    const financialYear = getStr("financialYear");
    const themeName = getStr("themeName");
    const activityCode = getStr("activityCode");
    const activityName = getStr("activityName");
    const activityDescription = getStr("activityDescription");
    const activityFor = getStr("activityFor");
    const sector = getStr("sector");
    const locationofAsset = getStr("locationofAsset");
    const totalduration = getStr("totalduration");
    const schemeName = getStr("schemeName");

    const estParsed = parseStrictNumber(mapped.estimatedCost, "estimatedCost", {
      required: true,
      positive: true,
    });
    const genParsed = parseStrictNumber(mapped.generalFund, "generalFund", {
      required: true,
    });
    const scParsed = parseStrictNumber(mapped.scFund, "scFund", {
      required: true,
    });
    const stParsed = parseStrictNumber(mapped.stFund, "stFund", {
      required: true,
    });
    const benSCParsed = parseStrictNumber(mapped.beneficiariesSC, "beneficiariesSC", {
      required: false,
    });
    const benSTParsed = parseStrictNumber(mapped.beneficiariesST, "beneficiariesST", {
      required: false,
    });
    const benGenParsed = parseStrictNumber(mapped.beneficiariesGen, "beneficiariesGen", {
      required: false,
    });
    const totalUnitParsed = parseStrictNumber(mapped.totalUnit, "totalUnit", {
      required: false,
    });

    for (const p of [
      estParsed,
      genParsed,
      scParsed,
      stParsed,
      benSCParsed,
      benSTParsed,
      benGenParsed,
      totalUnitParsed,
    ]) {
      if (p.error) rowErrors.push(p.error);
    }

    // Strict fundType validation
    const rawFundType = getStr("fundType").toLowerCase();
    let fundType: "Tied" | "Untied" | undefined;
    if (rawFundType === "tied") fundType = "Tied";
    else if (rawFundType === "untied") fundType = "Untied";
    else if (rawFundType === "") rowErrors.push("Missing fundType (Tied or Untied)");
    else rowErrors.push(`Invalid fundType "${getStr("fundType")}" (must be Tied or Untied)`);

    // Strict upasamiti validation when provided
    const rawUpasamiti = getStr("upasamiti");
    let upasamiti: ActionPlanDetailsProps["upasamiti"] | undefined;
    if (rawUpasamiti) {
      const matched = UPASAMITI_LOOKUP_MAP.get(rawUpasamiti.toLowerCase());
      if (matched) {
        upasamiti = matched as ActionPlanDetailsProps["upasamiti"];
      } else {
        rowErrors.push(
          `Invalid upasamiti "${rawUpasamiti}". Allowed: ${UPASAMITI_OPTIONS.map((o) => o.value).join(", ")}`
        );
      }
    }

    // Fund distribution check (matches AddActionPlanForm rule)
    if (!estParsed.error && !genParsed.error && !scParsed.error && !stParsed.error) {
      const fundSum = genParsed.value + scParsed.value + stParsed.value;
      if (fundSum !== estParsed.value) {
        const diff = estParsed.value - fundSum;
        rowErrors.push(
          `Fund mismatch: Gen+SC+ST (₹${fundSum.toLocaleString("en-IN")}) ≠ Estimated Cost (₹${estParsed.value.toLocaleString("en-IN")}), diff ₹${Math.abs(diff).toLocaleString("en-IN")}`
        );
      }
    }

    // Duplicate activity code check within file
    let isDuplicateInFile = false;
    if (activityCode) {
      const normalizedCode = activityCode.toLowerCase();
      if (seenActivityCodes.has(normalizedCode)) {
        isDuplicateInFile = true;
        rowErrors.push(`Duplicate activityCode "${activityCode}" in uploaded file`);
      } else {
        seenActivityCodes.add(normalizedCode);
      }
    }

    const candidate = {
      financialYear,
      themeName,
      activityCode,
      activityName,
      activityDescription,
      activityFor,
      sector,
      locationofAsset,
      estimatedCost: estParsed.value,
      totalduration,
      schemeName,
      generalFund: genParsed.value,
      scFund: scParsed.value,
      stFund: stParsed.value,
      fundType: fundType ?? "Tied",
      upasamiti,
      focusArea: getOptStr("focusArea"),
      workType: getOptStr("workType"),
      componentType: getOptStr("componentType"),
      gramSansad: getOptStr("gramSansad"),
      sdgs: getOptStr("sdgs"),
      beneficiariesSC: benSCParsed.value,
      beneficiariesST: benSTParsed.value,
      beneficiariesGen: benGenParsed.value,
      unitType: getOptStr("unitType"),
      totalUnit: totalUnitParsed.value,
      implementedBy: getOptStr("implementedBy"),
      remarks: getOptStr("remarks"),
    };

    const zodResult = actionplanschema.safeParse(candidate);
    if (!zodResult.success) {
      for (const issue of zodResult.error.issues) {
        const field = issue.path.join(".");
        const msg = `${field}: ${issue.message}`;
        // Avoid duplicating messages we already produced explicitly
        if (
          (field === "fundType" && !fundType) ||
          (field === "upasamiti" && rawUpasamiti && !upasamiti) ||
          (field === "estimatedCost" && estParsed.error)
        ) {
          continue;
        }
        rowErrors.push(msg);
      }
    }

    const uniqueErrors = Array.from(new Set(rowErrors));
    const status: ParsedActionPlanRow["status"] =
      uniqueErrors.length === 0
        ? "valid"
        : isDuplicateInFile && uniqueErrors.length === 1
          ? "duplicate"
          : "error";

    rows.push({
      rowNumber,
      rawGpCode,
      data: uniqueErrors.length === 0 && zodResult.success ? zodResult.data : null,
      preview: {
        financialYear,
        activityCode,
        activityName,
        themeName,
        sector,
        schemeName,
        fundType: fundType ?? getStr("fundType"),
        upasamiti: upasamiti ?? rawUpasamiti,
        gramSansad: getStr("gramSansad"),
        estimatedCost: estParsed.value,
        generalFund: genParsed.value,
        scFund: scParsed.value,
        stFund: stParsed.value,
      },
      errors: uniqueErrors,
      isDuplicateInFile,
      status,
      rawRow,
    });
  }

  let gpMismatchWarning: string | undefined;
  const expectedUpper = options.expectedGpCode?.trim().toUpperCase();
  if (expectedUpper && embeddedGp.gpCode && embeddedGp.gpCode !== expectedUpper) {
    gpMismatchWarning = `This Excel template was generated for ${embeddedGp.gpName || embeddedGp.gpCode} (${embeddedGp.gpCode}), but your selected target GP is ${expectedUpper}.`;
  } else if (expectedUpper && mismatchedRowGpCodes.size > 0) {
    gpMismatchWarning = `Some rows contain GP Code(s) ${Array.from(mismatchedRowGpCodes).join(", ")} that do not match the selected target GP (${expectedUpper}).`;
  }

  const summary: ParsedWorkbookSummary = {
    totalRows: rows.length,
    validRows: rows.filter((r) => r.status === "valid").length,
    errorRows: rows.filter((r) => r.status === "error").length,
    duplicateRows: rows.filter((r) => r.isDuplicateInFile).length,
    totalEstimatedCost: rows
      .filter((r) => r.status === "valid")
      .reduce((sum, r) => sum + r.preview.estimatedCost, 0),
    totalGeneralFund: rows
      .filter((r) => r.status === "valid")
      .reduce((sum, r) => sum + r.preview.generalFund, 0),
    totalScFund: rows
      .filter((r) => r.status === "valid")
      .reduce((sum, r) => sum + r.preview.scFund, 0),
    totalStFund: rows
      .filter((r) => r.status === "valid")
      .reduce((sum, r) => sum + r.preview.stFund, 0),
  };

  return {
    sheetName,
    rows,
    detectedGpCode,
    detectedGpName,
    gpMismatchWarning,
    missingRequiredHeaders,
    summary,
  };
}

export function downloadErrorReport(
  rows: ParsedActionPlanRow[],
  gpCode?: string
) {
  const errorRows = rows.filter((r) => r.status !== "valid");
  if (!errorRows.length) return;

  const exportData = errorRows.map((row) => ({
    ExcelRow: row.rowNumber,
    Status: row.status.toUpperCase(),
    Errors: row.errors.join(" | "),
    ...row.rawRow,
  }));

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(exportData);
  ws["!cols"] = [{ wch: 10 }, { wch: 12 }, { wch: 55 }];
  XLSX.utils.book_append_sheet(wb, ws, "Validation Errors");
  XLSX.writeFile(
    wb,
    `${sanitizeFileSegment(gpCode || "GP")}_Action_Plan_Errors.xlsx`
  );
}

export function downloadUploadResultReport(
  details: { activityCode: string; status: "created" | "skipped" | "error"; message: string }[],
  gpCode?: string
) {
  if (!details.length) return;

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    details.map((d) => ({
      ActivityCode: d.activityCode,
      Status: d.status.toUpperCase(),
      Message: d.message,
    }))
  );
  ws["!cols"] = [{ wch: 22 }, { wch: 12 }, { wch: 50 }];
  XLSX.utils.book_append_sheet(wb, ws, "Upload Report");
  XLSX.writeFile(
    wb,
    `${sanitizeFileSegment(gpCode || "GP")}_Action_Plan_Upload_Report.xlsx`
  );
}
