"use client";

import React, { useState, useRef, useTransition, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useReactToPrint } from "react-to-print";
import { saveVerifications } from "@/action/nrega/verification-actions";
import { updateCertificateStatus } from "@/action/nrega/certificate-actions";
import CertificatePreview from "./certificates/CertificatePreview";
import VerificationTable, { type VerificationRow } from "./certificates/VerificationTable";
import type {
  NregaWork,
  NregaCertificate,
  NregaCertificateVerification,
  NregaCertificateTemplate,
  NregaSignatureSetting,
} from "@prisma/client";
import { CERTIFICATE_STATUS_CONFIG } from "@/lib/utils/nrega-ui";
import { exportCertificateToExcel } from "@/lib/utils/nrega-excel";
import { cn } from "@/lib/utils";
import {
  Printer,
  Save,
  Eye,
  Edit,
  Loader2,
  ArrowLeft,
  CheckCircle,
  Download,
  FileSpreadsheet,
} from "lucide-react";

interface CertificatePageProps {
  work: NregaWork;
  certificate: NregaCertificate;
  verifications: NregaCertificateVerification[];
  template: NregaCertificateTemplate | null;
  signatureSettings?: NregaSignatureSetting[];
}

export default function CertificatePageClient({
  work,
  certificate,
  verifications: initialVerifications,
  template,
  signatureSettings = [],
}: CertificatePageProps) {
  const defaultSetting = signatureSettings.find((s) => s.isDefault);

  const [mode, setMode] = useState<"edit" | "preview">(
    certificate.status === "DRAFT" ? "edit" : "preview"
  );
  const [verifications, setVerifications] = useState<VerificationRow[]>(
    initialVerifications.map((v) => ({
      parameterKey: v.parameterKey,
      parameter: v.parameter,
      status: v.status,
      remarks: v.remarks || "",
    }))
  );
  const [certText, setCertText] = useState(
    certificate.certificationText || template?.certificationText || ""
  );
  const [signatureDesignation, setSignatureDesignation] = useState(
    certificate.signatureDesignation ||
      defaultSetting?.designation ||
      template?.signatureDesignation ||
      "Block Development Officer"
  );
  const [signatureBlock, setSignatureBlock] = useState(
    certificate.signatureBlock || defaultSetting?.block || work.block
  );
  const [signatureDate, setSignatureDate] = useState(
    certificate.signatureDate
      ? new Date(certificate.signatureDate).toISOString().slice(0, 10)
      : ""
  );
  const [isPending, startTransition] = useTransition();
  const printRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const documentTitle = `Certificate-${certificate.certificateNumber}_${work.workId}`;

  const handlePrint = useReactToPrint({
    contentRef: printRef as any,
    documentTitle,
    onAfterPrint: () => {},
  });

  // Download as PDF — uses react-to-print which opens the print dialog;
  // browsers let users choose "Save as PDF" from the destination menu.
  const handleDownloadPdf = useReactToPrint({
    contentRef: printRef as any,
    documentTitle,
    onAfterPrint: () => toast.success("PDF print dialog opened. Choose 'Save as PDF' to download."),
  });

  const handleSave = () => {
    startTransition(async () => {
      try {
        const [verifResult, certResult] = await Promise.all([
          saveVerifications(work.id, certificate.certificateNumber, verifications),
          updateCertificateStatus(
            work.id,
            certificate.certificateNumber,
            certificate.status as "DRAFT" | "COMPLETED" | "PRINTED" | "NOT_APPLICABLE",
            certText,
            signatureDesignation,
            signatureBlock,
            signatureDate || null
          ),
        ]);

        if (verifResult.success && certResult.success) {
          toast.success("Verification data and certificate saved");
          router.refresh();
        } else {
          toast.error(
            !verifResult.success ? verifResult.message : certResult.message
          );
        }
      } catch {
        toast.error("An error occurred");
      }
    });
  };

  const handleMarkComplete = () => {
    const hasPending = verifications.some((v) => v.status === "PENDING");
    if (hasPending) {
      toast.warning("Please verify all applicable parameters before completing.");
      return;
    }

    startTransition(async () => {
      try {
        const verifResult = await saveVerifications(
          work.id,
          certificate.certificateNumber,
          verifications
        );
        if (!verifResult.success) {
          toast.error(verifResult.message);
          return;
        }
        const certResult = await updateCertificateStatus(
          work.id,
          certificate.certificateNumber,
          "COMPLETED",
          certText,
          signatureDesignation,
          signatureBlock,
          signatureDate || undefined
        );
        if (!certResult.success) {
          toast.error(certResult.message);
          return;
        }
        toast.success("Certificate marked as completed");
        router.refresh();
        setMode("preview");
      } catch {
        toast.error("An error occurred");
      }
    });
  };

  const handleMarkPrinted = () => {
    startTransition(async () => {
      try {
        const certResult = await updateCertificateStatus(
          work.id,
          certificate.certificateNumber,
          "PRINTED",
          certText,
          signatureDesignation,
          signatureBlock,
          signatureDate || undefined
        );
        if (!certResult.success) {
          toast.error(certResult.message);
          return;
        }
        toast.success("Certificate marked as printed");
        handlePrint();
        router.refresh();
      } catch {
        toast.error("An error occurred");
      }
    });
  };

  const certTitle = template?.title?.replace(/^CERTIFICATE-\d+:\s*/, "") || certificate.certificateName;

  // Build a lookup for *edited* verifications by parameterKey so preview stays in sync
  // even if the server-returned array order differs from client state order.
  const editedVerificationsByKey = useMemo(() => {
    const map = new Map<string, { status: string; remarks: string }>();
    for (const v of verifications) {
      map.set(v.parameterKey, { status: v.status, remarks: v.remarks });
    }
    return map;
  }, [verifications]);

  // Merged preview verifications: match by parameterKey (NOT array index)
  const previewVerifications = useMemo(() => {
    return initialVerifications.map((v) => {
      const edited = editedVerificationsByKey.get(v.parameterKey);
      return {
        ...v,
        status: (edited?.status as NregaCertificateVerification["status"]) ?? v.status,
        remarks: edited?.remarks ?? v.remarks ?? null,
      };
    });
  }, [initialVerifications, editedVerificationsByKey]);

  const effectiveCertificate: NregaCertificate = {
    ...certificate,
    certificationText: certText,
    signatureDesignation,
    signatureBlock,
    signatureDate: signatureDate ? new Date(signatureDate) : certificate.signatureDate,
  };

  const handleExportExcel = () => {
    try {
      exportCertificateToExcel({
        work,
        certificate: effectiveCertificate,
        verifications: previewVerifications,
        templateTitle: certTitle,
      });
      toast.success(`Certificate-${certificate.certificateNumber} exported to Excel`);
    } catch {
      toast.error("Failed to export certificate to Excel");
    }
  };

  const statusConfig =
    CERTIFICATE_STATUS_CONFIG[certificate.status] || CERTIFICATE_STATUS_CONFIG.DRAFT;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <Link
            href={`/employeedashboard/nrega/works/${work.id}/certificates`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Certificates
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold">
              Certificate-{certificate.certificateNumber}
            </h2>
            <Badge
              variant="outline"
              className={cn("text-xs gap-1", statusConfig.color)}
            >
              {statusConfig.icon}
              {statusConfig.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {certificate.certificateName} — {work.workId}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={handleExportExcel}
            disabled={isPending}
            className="gap-2"
            size="sm"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            Export Excel
          </Button>
          {mode === "edit" ? (
            <>
              <Button variant="outline" onClick={() => setMode("preview")} className="gap-2" size="sm">
                <Eye className="h-4 w-4" />
                Preview
              </Button>
              <Button onClick={handleSave} disabled={isPending} className="gap-2" size="sm">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save
              </Button>
              <Button onClick={handleMarkComplete} disabled={isPending} variant="default" className="gap-2" size="sm">
                <CheckCircle className="h-4 w-4" />
                Mark Complete
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setMode("edit")} className="gap-2" size="sm">
                <Edit className="h-4 w-4" />
                Edit
              </Button>
              <Button variant="outline" onClick={() => handleDownloadPdf()} disabled={isPending} className="gap-2" size="sm">
                <Download className="h-4 w-4" />
                Download PDF
              </Button>
              <Button onClick={handleMarkPrinted} disabled={isPending} className="gap-2" size="sm">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
                Print
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Edit Mode */}
      {mode === "edit" && (
        <div className="space-y-6 print:hidden">
          {/* Verification Form */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verification Parameters</CardTitle>
            </CardHeader>
            <CardContent>
              <VerificationTable
                verifications={verifications}
                onChange={setVerifications}
                readOnly={false}
              />
            </CardContent>
          </Card>

          {/* Certification Text */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Certification & Signatory</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Certification Paragraph (Editable)</Label>
                <Textarea
                  value={certText}
                  onChange={(e) => setCertText(e.target.value)}
                  rows={4}
                  className="mt-1"
                />
              </div>

              {signatureSettings.length > 0 && (
                <div>
                  <Label>Load Saved Signatory Preset</Label>
                  <Select
                    onValueChange={(id) => {
                      const chosen = signatureSettings.find((s) => s.id === id);
                      if (chosen) {
                        setSignatureDesignation(chosen.designation);
                        if (chosen.block) setSignatureBlock(chosen.block);
                      }
                    }}
                  >
                    <SelectTrigger className="mt-1 max-w-sm">
                      <SelectValue placeholder="Choose from Signature Settings..." />
                    </SelectTrigger>
                    <SelectContent>
                      {signatureSettings.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.designation}
                          {s.name ? ` (${s.name})` : ""}
                          {s.isDefault ? " ★" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>Signature Designation</Label>
                  <Input
                    value={signatureDesignation}
                    onChange={(e) => setSignatureDesignation(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Block</Label>
                  <Input
                    value={signatureBlock}
                    onChange={(e) => setSignatureBlock(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Signature Date (Optional)</Label>
                  <Input
                    type="date"
                    value={signatureDate}
                    onChange={(e) => setSignatureDate(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Preview / Print */}
      <div ref={printRef}>
        <CertificatePreview
          work={work}
          certificate={effectiveCertificate}
          verifications={previewVerifications}
          templateTitle={certTitle}
        />
      </div>
    </div>
  );
}
