"use client";

import React, { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Download,
  Languages,
  Printer,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  generateBurialCremationCertificatePDF,
  type CertificatePDFInput,
} from "@/lib/burial-cremation-pdf";
import { recordCertificateReprint } from "@/action/burial-cremation";

function printCertificateNode(elementId: string, title: string) {
  if (typeof window === "undefined") return;
  const element = document.getElementById(elementId);
  if (!element) {
    window.print();
    return;
  }

  const existing = document.getElementById("bc-print-iframe");
  if (existing) document.body.removeChild(existing);

  const iframe = document.createElement("iframe");
  iframe.id = "bc-print-iframe";
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    window.print();
    return;
  }

  const headStyles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((node) => node.outerHTML)
    .join("\n");

  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${title}</title>
        ${headStyles}
        <style>
          @page { size: A4 portrait; margin: 8mm; }
          body { background: #fff !important; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        </style>
      </head>
      <body>${element.outerHTML}</body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) {
        document.body.removeChild(iframe);
      }
    }, 2000);
  }, 400);
}

interface CertificatePrintTemplateProps {
  certificate: CertificatePDFInput & {
    reprintCount?: number;
    isReissue?: boolean;
    previousCertificateNo?: string | null;
    reissueReason?: string | null;
    cancelledAt?: Date | string | null;
  };
  backHref: string;
}

const TRANSLATIONS = {
  en: {
    govHeader: "Government of West Bengal",
    cremationTitle: "CERTIFICATE OF CREMATION",
    burialTitle: "CERTIFICATE OF BURIAL",
    certNo: "Certificate No.",
    regNo: "Registration No.",
    verifyCode: "Verification ID",
    issueDate: "Date of Issue",
    cremationDeclaration: (gpName: string, place: string, dateStr: string) =>
      `This is to certify that as per the records maintained by ${gpName}, the mortal remains of the deceased person detailed below were duly cremated at ${place} (Samsan / Cremation Ground) on ${dateStr}.`,
    burialDeclaration: (gpName: string, place: string, dateStr: string) =>
      `This is to certify that as per the records maintained by ${gpName}, the mortal remains of the deceased person detailed below were duly buried at ${place} (Kabarsthan / Burial Ground) on ${dateStr}.`,
    labels: {
      deceasedName: "Name of Deceased Person",
      fatherOrHusband: "Father's / Husband's Name",
      ageGender: "Age & Gender",
      dateOfDeath: "Date of Death",
      dateOfCremation: "Date of Cremation",
      dateOfBurial: "Date of Burial",
      samsanName: "Name of Samsan",
      kabarsthanName: "Name of Kabarsthan",
      villageAddress: "Village / Address",
      informantName: "Name of Applicant / Informant",
      issueDatePlace: "Date & Place of Issue",
    },
    scanToVerify: "SCAN TO VERIFY",
    officeSeal: "OFFICE SEAL",
    place: "Place",
    date: "Date",
    disclaimer:
      "Note: This Burial / Cremation Certificate only confirms the disposal of the body at the designated Samsan / Kabarsthan. It is separate from and shall not be treated as a statutory Death Registration Certificate under the Registration of Births and Deaths Act, 1969.",
  },
  bn: {
    govHeader: "পশ্চিমবঙ্গ সরকার",
    cremationTitle: "দাহকার্য শংসাপত্র (CERTIFICATE OF CREMATION)",
    burialTitle: "সমাধি শংসাপত্র (CERTIFICATE OF BURIAL)",
    certNo: "শংসাপত্র নং",
    regNo: "নিবন্ধন নং",
    verifyCode: "যাচাইকরণ কোড",
    issueDate: "প্রদানের তারিখ",
    cremationDeclaration: (gpName: string, place: string, dateStr: string) =>
      `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, ${gpName}-এর সরকারি নথি অনুযায়ী নিম্নবর্ণিত মৃত ব্যক্তির দেহাবশেষ গত ${dateStr} তারিখে ${place} শ্মশানে যথাযথভাবে দাহ করা হইয়াছে।`,
    burialDeclaration: (gpName: string, place: string, dateStr: string) =>
      `এই মর্মে প্রত্যয়ন করা যাইতেছে যে, ${gpName}-এর সরকারি নথি অনুযায়ী নিম্নবর্ণিত মৃত ব্যক্তির দেহাবশেষ গত ${dateStr} তারিখে ${place} কবরস্থানে যথাযথভাবে সমাধিস্থ করা হইয়াছে।`,
    labels: {
      deceasedName: "মৃত ব্যক্তির নাম",
      fatherOrHusband: "পিতা / স্বামীর নাম",
      ageGender: "বয়স ও লিঙ্গ",
      dateOfDeath: "মৃত্যুর তারিখ",
      dateOfCremation: "দাহকার্যের তারিখ",
      dateOfBurial: "সমাধিস্থ করার তারিখ",
      samsanName: "শ্মশানের নাম",
      kabarsthanName: "কবরস্থানের নাম",
      villageAddress: "গ্রাম / ঠিকানা",
      informantName: "আবেদনকারী / সংবাদদাতার নাম",
      issueDatePlace: "প্রদানের তারিখ ও স্থান",
    },
    scanToVerify: "যাচাই করতে স্ক্যান করুন",
    officeSeal: "দাপ্তরিক সীলমোহর",
    place: "স্থান",
    date: "তারিখ",
    disclaimer:
      "দ্রষ্টব্য: এই সমাধি / দাহকার্য শংসাপত্রটি শুধুমাত্র নির্ধারিত শ্মশান বা কবরস্থানে মৃতদেহ সৎকারের প্রমাণপত্র। এটি জন্ম ও মৃত্যু নিবন্ধীকরণ আইন, ১৯৬৯ অনুযায়ী প্রদত্ত বিধিবদ্ধ মৃত্যু শংসাপত্রের বিকল্প নহে।",
  },
} as const;

function fmtDate(val: Date | string | null | undefined) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd/MM/yyyy");
}

function fmtGender(g: string, lang: "en" | "bn") {
  if (lang === "bn") {
    if (g === "MALE") return "পুরুষ (Male)";
    if (g === "FEMALE") return "মহিলা (Female)";
    return "অন্যান্য (Other)";
  }
  if (g === "MALE") return "Male";
  if (g === "FEMALE") return "Female";
  return "Other";
}

export function CertificatePrintTemplate({
  certificate,
  backHref,
}: CertificatePrintTemplateProps) {
  const [lang, setLang] = useState<"en" | "bn">("en");
  const [downloading, setDownloading] = useState(false);
  const [reprintCount, setReprintCount] = useState(certificate.reprintCount || 0);

  const isCremation = certificate.certificateType === "CREMATION";
  const t = TRANSLATIONS[lang];

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_PORTAL_URL || "";
  const verifyUrl = `${origin}/verify-burial-cremation?code=${encodeURIComponent(
    certificate.verificationCode
  )}`;

  const handlePrint = async () => {
    printCertificateNode(
      "burial-cremation-certificate-sheet",
      `${isCremation ? "Cremation" : "Burial"}_Certificate_${certificate.certificateNo}`
    );
    const res = await recordCertificateReprint(certificate.id);
    if (res.success && res.data) {
      setReprintCount((res.data as { reprintCount: number }).reprintCount);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await generateBurialCremationCertificatePDF(certificate, origin);
      const res = await recordCertificateReprint(certificate.id);
      if (res.success && res.data) {
        setReprintCount((res.data as { reprintCount: number }).reprintCount);
      }
      toast.success("A4 Certificate PDF downloaded");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF");
    } finally {
      setDownloading(false);
    }
  };

  const rows: Array<{ label: string; value: string }> = [
    { label: t.labels.deceasedName, value: certificate.deceasedName },
    { label: t.labels.fatherOrHusband, value: certificate.fatherOrHusbandName },
    {
      label: t.labels.ageGender,
      value: `${certificate.ageDisplay} / ${fmtGender(certificate.gender, lang)}`,
    },
    { label: t.labels.dateOfDeath, value: fmtDate(certificate.dateOfDeath) },
    {
      label: isCremation ? t.labels.dateOfCremation : t.labels.dateOfBurial,
      value: fmtDate(certificate.dateOfDisposal),
    },
    {
      label: isCremation ? t.labels.samsanName : t.labels.kabarsthanName,
      value: certificate.disposalPlaceName,
    },
    { label: t.labels.villageAddress, value: certificate.villageOrAddress },
    { label: t.labels.informantName, value: certificate.informantName },
    {
      label: t.labels.issueDatePlace,
      value: `${fmtDate(certificate.issueDate)} — ${certificate.issuePlace}`,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar (hidden in print) */}
      <div className="max-w-[210mm] mx-auto bg-card border rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3 flex-wrap">
          <Button variant="outline" size="sm" asChild>
            <Link href={backHref}>
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-sm">
                {certificate.certificateNo}
              </span>
              <Badge
                variant={
                  certificate.status === "CANCELLED" ? "destructive" : "default"
                }
              >
                {certificate.status}
              </Badge>
              {certificate.isReissue && (
                <Badge variant="secondary">Reissued</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Prints/Downloads logged: {reprintCount}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={lang === "en" ? "default" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setLang("en")}
            >
              <Languages className="w-3.5 h-3.5 mr-1" /> English
            </Button>
            <Button
              type="button"
              size="sm"
              variant={lang === "bn" ? "default" : "ghost"}
              className="h-7 px-2.5 text-xs"
              onClick={() => setLang("bn")}
            >
              বাংলা
            </Button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="gap-1.5"
          >
            <Download className="w-4 h-4" />
            {downloading ? "Generating..." : "Download A4 PDF"}
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handlePrint}
            className="gap-1.5 bg-slate-900 hover:bg-slate-800 text-white"
          >
            <Printer className="w-4 h-4" />
            Print Certificate ({lang === "en" ? "EN" : "BN"})
          </Button>
        </div>
      </div>

      {/* A4 Certificate Sheet */}
      <div
        id="burial-cremation-certificate-sheet"
        className="w-full max-w-[210mm] min-h-[290mm] mx-auto bg-white text-slate-900 p-8 sm:p-10 shadow-lg border-2 border-slate-800 relative print:shadow-none print:m-0"
        style={{ fontFamily: "'Times New Roman', 'Noto Sans Bengali', serif" }}
      >
        {/* Inner decorative border */}
        <div className="border border-amber-700/70 p-6 min-h-[268mm] flex flex-col justify-between relative">
          {/* Cancelled Stamp */}
          {certificate.status === "CANCELLED" && (
            <div className="mb-4 bg-red-50 border-2 border-red-600 rounded-md p-3 text-center">
              <div className="flex items-center justify-center gap-2 text-red-700 font-bold text-sm uppercase">
                <AlertTriangle className="w-4 h-4" />
                Certificate Cancelled
              </div>
              <p className="text-xs text-red-700 mt-0.5">
                Reason: {certificate.cancellationReason || "Cancelled by issuing authority"}
              </p>
            </div>
          )}

          <div>
            {/* Letterhead */}
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-600">
                {t.govHeader}
              </p>
              <h1 className="text-2xl font-extrabold uppercase tracking-wide text-slate-900 mt-1">
                {certificate.gpName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-700 mt-0.5 font-medium">
                {certificate.gpAddress}
              </p>
            </div>

            {/* Title Banner */}
            <div className="bg-slate-100 border border-slate-800 py-2.5 px-4 text-center mb-5">
              <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-wider text-slate-900">
                {isCremation ? t.cremationTitle : t.burialTitle}
              </h2>
            </div>

            {/* Reference Header */}
            <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm mb-5 border-b border-dashed border-slate-400 pb-3">
              <div>
                <p>
                  <span className="font-bold">{t.certNo}:</span>{" "}
                  <span className="font-mono font-bold">
                    {certificate.certificateNo}
                  </span>
                </p>
                <p className="mt-1">
                  <span className="font-bold">{t.verifyCode}:</span>{" "}
                  <span className="font-mono">{certificate.verificationCode}</span>
                </p>
              </div>
              <div className="text-right">
                <p>
                  <span className="font-bold">{t.regNo}:</span>{" "}
                  <span className="font-mono font-bold">
                    {certificate.registrationNo}
                  </span>
                </p>
                <p className="mt-1">
                  <span className="font-bold">{t.issueDate}:</span>{" "}
                  {fmtDate(certificate.issueDate)}
                </p>
              </div>
            </div>

            {certificate.isReissue && certificate.previousCertificateNo && (
              <p className="text-xs italic text-slate-600 mb-3">
                Reissued in supersession of Certificate No.{" "}
                <span className="font-mono font-semibold">
                  {certificate.previousCertificateNo}
                </span>
                .
              </p>
            )}

            {/* Official Declaration */}
            <p className="text-sm leading-relaxed text-justify mb-5">
              {isCremation
                ? t.cremationDeclaration(
                  certificate.gpName,
                  certificate.disposalPlaceName,
                  fmtDate(certificate.dateOfDisposal)
                )
                : t.burialDeclaration(
                  certificate.gpName,
                  certificate.disposalPlaceName,
                  fmtDate(certificate.dateOfDisposal)
                )}
            </p>

            {/* Particulars Table */}
            <table className="w-full border-collapse border border-slate-800 text-sm mb-6">
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="border border-slate-700 bg-slate-50 px-3 py-2 font-bold w-2/5 text-slate-800">
                      {row.label}
                    </td>
                    <td className="border border-slate-700 px-3 py-2 text-slate-900">
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer: QR, Seal & Signature */}
          <div className="pt-4">
            <div className="grid grid-cols-3 items-end gap-4 mb-6">
              {/* QR Code */}
              <div className="flex flex-col items-start">
                <div className="border border-slate-300 p-2 inline-flex flex-col items-center bg-white">
                  <QRCodeSVG value={verifyUrl} size={84} level="M" />
                  <span className="text-[9px] font-bold tracking-wider uppercase mt-1 text-slate-700 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> {t.scanToVerify}
                  </span>
                </div>
              </div>

              {/* Office Seal */}
              <div className="flex flex-col items-center justify-center pb-2">
                <div className="w-24 h-24 rounded-full border-2 border-dashed border-slate-400 flex items-center justify-center text-center p-2">
                  <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                    {t.officeSeal}
                  </span>
                </div>
              </div>

              {/* Signature */}
              <div className="text-center">
                <p className="text-xs text-slate-700 mb-10">
                  {t.place}: {certificate.issuePlace} | {t.date}:{" "}
                  {fmtDate(certificate.issueDate)}
                </p>
                <div className="border-t border-slate-800 pt-1.5">
                  <p className="font-bold text-sm text-slate-900">
                    {certificate.issuingAuthorityName}
                  </p>
                  <p className="text-xs text-slate-700">
                    {certificate.issuingAuthorityDesignation}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {certificate.gpName}
                  </p>
                </div>
              </div>
            </div>

            {/* Statutory Disclaimer */}
            <div className="border-t border-slate-300 pt-2.5 text-[11px] italic text-slate-600 text-center leading-snug">
              {t.disclaimer}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
