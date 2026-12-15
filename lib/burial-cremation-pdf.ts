"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { resolveGPInfo } from "@/constants/gpinfor";

export interface CertificatePDFInput {
  id: string;
  certificateNo: string;
  verificationCode: string;
  certificateType: "CREMATION" | "BURIAL" | string;
  registrationNo: string;
  deceasedName: string;
  fatherOrHusbandName: string;
  ageDisplay: string;
  gender: string;
  dateOfDeath: Date | string;
  dateOfDisposal: Date | string;
  disposalPlaceName: string;
  villageOrAddress: string;
  informantName: string;
  gpName: string;
  gpAddress: string;
  issueDate: Date | string;
  issuePlace: string;
  issuingAuthorityName: string;
  issuingAuthorityDesignation: string;
  status: string;
  cancellationReason?: string | null;
}

function fmtDate(val: Date | string | null | undefined): string {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd/MM/yyyy");
}

function fmtGender(g: string): string {
  if (g === "MALE") return "Male";
  if (g === "FEMALE") return "Female";
  if (g === "OTHER") return "Other";
  return g;
}

export async function generateBurialCremationCertificatePDF(
  cert: CertificatePDFInput,
  originUrl?: string
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const isCremation = cert.certificateType === "CREMATION";

  // Double government-style border
  doc.setDrawColor("#1e3a5f");
  doc.setLineWidth(2);
  doc.rect(24, 24, pageWidth - 48, pageHeight - 48);
  doc.setDrawColor("#b45309");
  doc.setLineWidth(0.75);
  doc.rect(30, 30, pageWidth - 60, pageHeight - 60);

  let y = 58;

  // Government / Gram Panchayat Letterhead
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.setTextColor("#475569");
  doc.text("GOVERNMENT OF WEST BENGAL", pageWidth / 2, y, { align: "center" });
  y += 16;

  doc.setFontSize(18);
  doc.setTextColor("#1e3a5f");
  doc.text(cert.gpName.toUpperCase(), pageWidth / 2, y, { align: "center" });
  y += 16;

  doc.setFont("times", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor("#334155");
  doc.text(cert.gpAddress, pageWidth / 2, y, { align: "center" });
  y += 14;

  doc.setDrawColor("#1e3a5f");
  doc.setLineWidth(1.2);
  doc.line(margin, y, pageWidth - margin, y);
  y += 3;
  doc.setDrawColor("#b45309");
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 24;

  // Certificate Title Banner
  doc.setFillColor("#f1f5f9");
  doc.setDrawColor("#1e3a5f");
  doc.setLineWidth(0.8);
  doc.rect(margin, y - 16, contentWidth, 30, "FD");

  const title = isCremation ? "CERTIFICATE OF CREMATION" : "CERTIFICATE OF BURIAL";
  doc.setFont("times", "bold");
  doc.setFontSize(15);
  doc.setTextColor("#0f172a");
  doc.text(title, pageWidth / 2, y + 4, { align: "center" });
  y += 30;

  // Certificate No & Registration No Row
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.setTextColor("#0f172a");
  doc.text(`Certificate No.: ${cert.certificateNo}`, margin, y);
  doc.text(`Registration No.: ${cert.registrationNo}`, pageWidth - margin, y, {
    align: "right",
  });
  y += 15;
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor("#475569");
  doc.text(`Verification ID: ${cert.verificationCode}`, margin, y);
  doc.text(`Issue Date: ${fmtDate(cert.issueDate)}`, pageWidth - margin, y, {
    align: "right",
  });
  y += 20;

  // Cancelled Watermark if applicable
  if (cert.status === "CANCELLED") {
    doc.setFont("times", "bold");
    doc.setFontSize(13);
    doc.setTextColor("#b91c1c");
    doc.text(
      `[ CANCELLED — ${cert.cancellationReason || "Cancelled by Authority"} ]`,
      pageWidth / 2,
      y,
      { align: "center" }
    );
    y += 18;
  }

  // Official Declaration Text
  doc.setFont("times", "normal");
  doc.setFontSize(11);
  doc.setTextColor("#0f172a");
  const placeCategory = isCremation ? "Samsan (Cremation Ground)" : "Kabarsthan (Burial Ground)";
  const actionVerb = isCremation ? "cremated" : "buried";
  const declaration = `This is to certify that based on the official record maintained at ${cert.gpName}, the mortal remains of the deceased person whose particulars are furnished below were ${actionVerb} at ${cert.disposalPlaceName} (${placeCategory}) on ${fmtDate(cert.dateOfDisposal)}.`;
  const declLines = doc.splitTextToSize(declaration, contentWidth);
  doc.text(declLines, margin, y, { align: "justify", lineHeightFactor: 1.45 });
  y += declLines.length * 16 + 12;

  // Particulars Table
  const rows: Array<[string, string]> = [
    ["Certificate Number", cert.certificateNo],
    ["Registration Number", cert.registrationNo],
    ["Name of Deceased Person", cert.deceasedName],
    ["Father's / Husband's Name", cert.fatherOrHusbandName],
    ["Age & Gender", `${cert.ageDisplay} / ${fmtGender(cert.gender)}`],
    ["Date of Death", fmtDate(cert.dateOfDeath)],
    [isCremation ? "Date of Cremation" : "Date of Burial", fmtDate(cert.dateOfDisposal)],
    [isCremation ? "Name of Samsan" : "Name of Kabarsthan", cert.disposalPlaceName],
    ["Village / Address", cert.villageOrAddress],
    ["Name of Applicant / Informant", cert.informantName],
    ["Issue Date & Place", `${fmtDate(cert.issueDate)} (${cert.issuePlace})`],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: {
      font: "times",
      fontSize: 10.5,
      cellPadding: 6,
      textColor: "#0f172a",
      lineColor: "#94a3b8",
      lineWidth: 0.6,
    },
    columnStyles: {
      0: { cellWidth: 185, fontStyle: "bold", fillColor: "#f8fafc" },
      1: { cellWidth: contentWidth - 185 },
    },
    body: rows,
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 250;
  y = Math.min(finalY + 26, pageHeight - 175);

  // QR Code & Signature Section
  const baseOrigin =
    originUrl ||
    (typeof window !== "undefined" ? window.location.origin : "https://Kushmandigp.in");
  const verifyUrl = `${baseOrigin}/verify-burial-cremation?code=${encodeURIComponent(
    cert.verificationCode
  )}`;

  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, { margin: 1, width: 120 });
    doc.setDrawColor("#cbd5e1");
    doc.rect(margin, y, 86, 98);
    doc.addImage(qrDataUrl, "PNG", margin + 5, y + 4, 76, 76);
    doc.setFont("times", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor("#1e3a5f");
    doc.text("SCAN TO VERIFY", margin + 43, y + 90, { align: "center" });
  } catch (err) {
    console.error("QR generation error:", err);
  }

  // Office Seal Box
  doc.setDrawColor("#94a3b8");
  doc.setLineDashPattern([3, 3], 0);
  doc.circle(pageWidth / 2 - 10, y + 46, 36);
  doc.setLineDashPattern([], 0);
  doc.setFont("times", "italic");
  doc.setFontSize(8.5);
  doc.setTextColor("#64748b");
  doc.text("OFFICE SEAL", pageWidth / 2 - 10, y + 49, { align: "center" });

  // Pradhan / Authorized Officer Signature Block
  const sigX = pageWidth - margin - 85;
  doc.setFont("times", "normal");
  doc.setFontSize(10);
  doc.setTextColor("#0f172a");
  doc.text(`Place: ${cert.issuePlace}`, sigX, y + 12, { align: "center" });
  doc.text(`Date: ${fmtDate(cert.issueDate)}`, sigX, y + 26, { align: "center" });

  doc.setDrawColor("#334155");
  doc.line(sigX - 75, y + 66, sigX + 75, y + 66);
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.text(cert.issuingAuthorityName, sigX, y + 80, { align: "center" });
  doc.setFont("times", "normal");
  doc.setFontSize(9);
  doc.text(cert.issuingAuthorityDesignation, sigX, y + 93, { align: "center" });
  doc.text(cert.gpName, sigX, y + 105, { align: "center" });

  // Statutory Disclaimer Footer
  const footerY = pageHeight - 54;
  doc.setDrawColor("#cbd5e1");
  doc.line(margin, footerY - 12, pageWidth - margin, footerY - 12);
  doc.setFont("times", "italic");
  doc.setFontSize(8.2);
  doc.setTextColor("#475569");
  const disclaimer =
    "Note: This Burial / Cremation Certificate is issued solely to confirm disposal of the mortal remains at the designated Samsan / Kabarsthan. It is NOT a statutory Death Registration Certificate under the Registration of Births and Deaths Act, 1969.";
  const discLines = doc.splitTextToSize(disclaimer, contentWidth);
  doc.text(discLines, pageWidth / 2, footerY, { align: "center" });

  doc.save(`${cert.certificateNo.replace(/\//g, "_")}.pdf`);
}

export function exportBurialCremationReportToExcel(
  rows: Array<Record<string, unknown>>,
  sheetName: string,
  fileName: string
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

export function exportBurialCremationReportToPDF(params: {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  fileName: string;
  gpName?: string;
}) {
  const gpName = (params.gpName || resolveGPInfo().gpname).toUpperCase();
  const doc = new jsPDF({
    orientation: params.headers.length > 6 ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont("times", "bold");
  doc.setFontSize(14);
  doc.text(gpName, pageWidth / 2, 34, { align: "center" });
  doc.setFontSize(11);
  doc.text(params.title, pageWidth / 2, 52, { align: "center" });

  if (params.subtitle) {
    doc.setFont("times", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor("#475569");
    doc.text(params.subtitle, pageWidth / 2, 67, { align: "center" });
  }

  autoTable(doc, {
    startY: params.subtitle ? 80 : 66,
    head: [params.headers],
    body: params.rows,
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255 },
  });

  doc.save(`${params.fileName}.pdf`);
}
