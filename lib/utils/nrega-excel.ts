import * as XLSX from "xlsx";
import type {
  NregaWork,
  NregaCertificate,
  NregaCertificateVerification,
  NregaCertificateTemplate,
} from "@prisma/client";
import { formatDate } from "@/lib/date";
import { formatCurrency } from "@/lib/utils";
import { getCertificateApplicabilityStatus } from "@/lib/utils/nrega";

export interface CertificateExportInput {
  work: NregaWork;
  certificate: NregaCertificate;
  verifications: Array<
    Pick<NregaCertificateVerification, "parameterKey" | "parameter" | "status" | "remarks">
  >;
  templateTitle: string;
}

const SCHEME_SUBTITLE =
  "Viksit Bharat – Guarantee for Rozgar and Ajeevika Mission (Gramin)";

function formatOptionalDate(value: Date | string | null | undefined): string {
  if (!value) return "N/A";
  return formatDate(value);
}

function buildWorkDetailRows(
  work: NregaWork,
  certNum: number
): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: "Work ID", value: work.workId },
    { label: "Financial Year", value: work.financialYear },
    { label: "Name of Proposed Work", value: work.workName },
    { label: "Master Category", value: work.masterCategory || "N/A" },
    { label: "Sub Category", value: work.subCategory || "N/A" },
    { label: "Beneficiary Type", value: work.beneficiaryType || "N/A" },
    {
      label: "Name & No. of Gram Sansad",
      value:
        work.gramSansadName && work.gramSansadNumber
          ? `${work.gramSansadName} (No. ${work.gramSansadNumber})`
          : work.gramSansadName || "N/A",
    },
    { label: "Name of Gram Panchayat", value: work.gramPanchayat },
    { label: "Name of Block", value: work.block },
    { label: "Name of District", value: work.district },
    {
      label: "Proposed Cost of Work",
      value: work.estimatedCost ? formatCurrency(work.estimatedCost) : "N/A",
    },
    { label: "Wage-Material Ratio", value: work.wageMaterialRatio || "N/A" },
  ];

  if (certNum === 5) {
    rows.push(
      { label: "Beneficiary Name", value: work.beneficiaryName || "N/A" },
      { label: "Job Card No.", value: work.jobCardNumber || "N/A" },
      { label: "Category of Beneficiary", value: work.beneficiaryCategory || "N/A" }
    );
  }

  if (certNum === 7) {
    rows.push(
      {
        label: "Converging Department & Scheme",
        value: work.convergingDepartment
          ? `${work.convergingDepartment} - ${work.convergingScheme || ""}`
          : "N/A",
      },
      {
        label: "Estimated Scheme Share",
        value: work.vbGramgShare ? formatCurrency(work.vbGramgShare) : "N/A",
      },
      { label: "Convergence Category", value: work.convergenceCategory || "N/A" },
      {
        label: "Technical Knowledge Provided",
        value: work.technicalKnowledgeProvided || "N/A",
      },
      {
        label: "Estimated Departmental Share",
        value: work.convergenceDeptShare
          ? formatCurrency(work.convergenceDeptShare)
          : "N/A",
      },
      {
        label: "Total Estimated Cost",
        value: work.totalEstimatedCost
          ? formatCurrency(work.totalEstimatedCost)
          : "N/A",
      },
      { label: "Whether NOC Received", value: work.nocReceived || "N/A" },
      { label: "NOC/Memo Number", value: work.nocMemoNumber || "N/A" },
      { label: "NOC Date", value: formatOptionalDate(work.nocDate) }
    );
  }

  return rows;
}

function buildCertificateWorksheet({
  work,
  certificate,
  verifications,
  templateTitle,
}: CertificateExportInput): XLSX.WorkSheet {
  const certNum = certificate.certificateNumber;
  const isApplicable = getCertificateApplicabilityStatus(certNum, work) !== "NOT_APPLICABLE";

  const aoa: (string | number)[][] = [];
  const merges: XLSX.Range[] = [];

  const pushMergedRow = (text: string) => {
    const r = aoa.length;
    aoa.push([text, "", "", ""]);
    merges.push({ s: { r, c: 0 }, e: { r, c: 3 } });
  };

  const pushTwoColRow = (left: string, right: string) => {
    const r = aoa.length;
    aoa.push([left, "", right, ""]);
    merges.push({ s: { r, c: 0 }, e: { r, c: 1 } });
    merges.push({ s: { r, c: 2 }, e: { r, c: 3 } });
  };

  // Header
  pushMergedRow(SCHEME_SUBTITLE);
  pushMergedRow(`CERTIFICATE-${certNum}`);
  pushMergedRow(templateTitle.toUpperCase());
  pushTwoColRow(`Work ID: ${work.workId}`, `Certificate Status: ${certificate.status}`);
  aoa.push([]);

  // Basic Details of the Work
  pushMergedRow("BASIC DETAILS OF THE WORK");
  pushTwoColRow("Particulars", "Details");
  for (const row of buildWorkDetailRows(work, certNum)) {
    pushTwoColRow(row.label, row.value);
  }
  aoa.push([]);

  // Certificate-specific section
  if (certNum === 2) {
    pushMergedRow("GRAM SABHA APPROVAL DETAILS");
    pushTwoColRow("Gram Sabha Approval Date", formatOptionalDate(work.gramSabhaApprovalDate));
    aoa.push([]);
  } else if (certNum === 3) {
    pushMergedRow("ADMINISTRATIVE APPROVAL DETAILS");
    pushTwoColRow("Admin Approval Number", work.adminApprovalNumber || "N/A");
    pushTwoColRow("Admin Approval Date", formatOptionalDate(work.adminApprovalDate));
    aoa.push([]);
  } else if (certNum === 4) {
    pushMergedRow("PERMISSIBLE WORK DETAILS");
    aoa.push(["Sl. No.", "Master Category", "Sub Category", "Permissible Work Description"]);
    aoa.push([
      work.permissibleWorkSlNo || "N/A",
      work.masterCategory || "N/A",
      work.subCategory || "N/A",
      work.permissibleWorkDesc || "N/A",
    ]);
    aoa.push([]);
  } else if (certNum === 5 && !isApplicable) {
    pushMergedRow("Not Applicable — Community Work");
    aoa.push([]);
  } else if (certNum === 6) {
    pushMergedRow("DPR DETAILS");
    pushTwoColRow("DPR Number", work.dprNumber || "N/A");
    pushTwoColRow("DPR Date", formatOptionalDate(work.dprDate));
    aoa.push([]);
  } else if (certNum === 7 && !isApplicable) {
    pushMergedRow("Not Applicable — Non-Convergence Work");
    aoa.push([]);
  } else if (certNum === 8) {
    pushMergedRow("TECHNICAL SANCTION DETAILS");
    pushTwoColRow("Technical Sanction Number", work.technicalSanctionNumber || "N/A");
    pushTwoColRow("Technical Sanction Date", formatOptionalDate(work.technicalSanctionDate));
    aoa.push([]);
  }

  // Verification Table
  if (verifications.length > 0) {
    pushMergedRow("VERIFICATION");
    aoa.push(["Sl.", "Parameters of Verification", "Status", "Remarks"]);
    verifications.forEach((v, idx) => {
      aoa.push([
        idx + 1,
        v.parameter,
        v.status === "NA" ? "N/A" : v.status,
        v.remarks || "—",
      ]);
    });
    aoa.push([]);
  }

  // Certification Text
  pushMergedRow("CERTIFICATION");
  pushMergedRow(certificate.certificationText || "—");
  aoa.push([]);

  // Signature
  pushMergedRow("SIGNATURE & SEAL");
  pushTwoColRow("Date", formatOptionalDate(certificate.signatureDate));
  pushTwoColRow(
    "Designation",
    certificate.signatureDesignation || "Block Development Officer"
  );
  if (certificate.signatureBlock || work.block) {
    pushTwoColRow("Block", certificate.signatureBlock || work.block);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!merges"] = merges;
  ws["!cols"] = [
    { wch: 8 },
    { wch: 48 },
    { wch: 16 },
    { wch: 36 },
  ];
  return ws;
}

/**
 * Export a single NREGA certificate into an Excel (.xlsx) workbook.
 */
export function exportCertificateToExcel(input: CertificateExportInput): void {
  const wb = XLSX.utils.book_new();
  const ws = buildCertificateWorksheet(input);
  const sheetName = `Certificate-${input.certificate.certificateNumber}`;
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const filename = `Certificate-${input.certificate.certificateNumber}_${input.work.workId}.xlsx`;
  XLSX.writeFile(wb, filename);
}

/**
 * Export all certificates for a work into a multi-sheet Excel (.xlsx) workbook
 * (Summary sheet + one sheet per certificate).
 */
export function exportAllCertificatesToExcel(params: {
  work: NregaWork;
  certificates: NregaCertificate[];
  verifications: NregaCertificateVerification[];
  templates: NregaCertificateTemplate[];
}): void {
  const { work, certificates, verifications, templates } = params;
  const wb = XLSX.utils.book_new();

  const templateByNum = new Map<number, NregaCertificateTemplate>();
  for (const t of templates) {
    templateByNum.set(t.certificateNumber, t);
  }

  const verifsByNum = new Map<number, NregaCertificateVerification[]>();
  for (const v of verifications) {
    const list = verifsByNum.get(v.certificateNumber) ?? [];
    list.push(v);
    verifsByNum.set(v.certificateNumber, list);
  }

  // Summary Sheet
  const summaryRows = certificates.map((cert) => {
    const certVerifs = verifsByNum.get(cert.certificateNumber) ?? [];
    const verifiedCount = certVerifs.filter((v) => v.status !== "PENDING").length;
    return {
      "Cert No.": `Certificate-${cert.certificateNumber}`,
      "Certificate Name": cert.certificateName,
      Status: cert.status,
      "Verifications Done":
        certVerifs.length > 0 ? `${verifiedCount}/${certVerifs.length}` : "—",
      "Generated Date": cert.generatedAt ? formatDate(cert.generatedAt) : "—",
      "Printed Date": cert.printedAt ? formatDate(cert.printedAt) : "—",
      "Signatory Designation": cert.signatureDesignation || "—",
    };
  });

  const summaryAoa: (string | number)[][] = [
    [SCHEME_SUBTITLE],
    [`CERTIFICATES SUMMARY — ${work.workId}`],
    [`Work Name: ${work.workName}`],
    [
      `Financial Year: ${work.financialYear} | Gram Panchayat: ${work.gramPanchayat} | Block: ${work.block} | District: ${work.district}`,
    ],
    [],
  ];
  const summaryWs = XLSX.utils.aoa_to_sheet(summaryAoa);
  XLSX.utils.sheet_add_json(summaryWs, summaryRows, { origin: "A6" });
  summaryWs["!cols"] = [
    { wch: 15 },
    { wch: 40 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
    { wch: 16 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

  // Individual Certificate Sheets
  for (const cert of certificates) {
    const tpl = templateByNum.get(cert.certificateNumber);
    const certTitle =
      tpl?.title?.replace(/^CERTIFICATE-\d+:\s*/, "") || cert.certificateName;
    const certVerifs = verifsByNum.get(cert.certificateNumber) ?? [];
    const ws = buildCertificateWorksheet({
      work,
      certificate: cert,
      verifications: certVerifs,
      templateTitle: certTitle,
    });
    XLSX.utils.book_append_sheet(wb, ws, `Cert-${cert.certificateNumber}`);
  }

  XLSX.writeFile(wb, `Certificates_${work.workId}.xlsx`);
}

/**
 * Export NREGA works list rows to an Excel (.xlsx) workbook.
 */
export function exportWorksToExcel(
  rows: Record<string, string | number>[],
  filename = "nrega-works"
): void {
  if (!rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const headers = Object.keys(rows[0]);
  ws["!cols"] = headers.map((h) => {
    const maxLen = Math.max(
      h.length,
      ...rows.map((r) => String(r[h] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "NREGA Works");
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}
