import { fetchNregaWorkById } from "@/action/nrega/work-actions";
import { getCertificateSummary } from "@/action/nrega/certificate-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Edit, FileText, MapPin, DollarSign, User, Layers } from "lucide-react";
import { ExportAllCertificatesButton } from "@/components/nrega/ExportAllCertificatesButton";
import { formatDate } from "@/lib/date";
import { cn, formatCurrency } from "@/lib/utils";
import {
  WORK_STATUS_COLORS,
  WORK_STATUS_ICONS,
  calculateCertificateProgress,
} from "@/lib/utils/nrega";

interface PageProps {
  params: Promise<{ workId: string }>;
}

export default async function WorkDetailPage({ params }: PageProps) {
  const { workId } = await params;
  const work = await fetchNregaWorkById(workId);

  if (!work) return notFound();

  const certificateSummary = await getCertificateSummary(workId);
  const certProgress = calculateCertificateProgress(certificateSummary);

  return (
    <div className="space-y-6">
      {/* Header */}
      <Breadcrumb className="mb-2">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/employeedashboard/nrega/works">Works</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{work.workId}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{work.workName}</h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm text-muted-foreground font-mono">{work.workId}</span>
            <Badge
              variant="secondary"
              className={cn("text-xs font-medium px-2.5", WORK_STATUS_COLORS[work.workStatus])}
            >
              <span className="flex items-center gap-1">
                {(() => { const Icon = WORK_STATUS_ICONS[work.workStatus]; return Icon ? <Icon className="h-3 w-3" /> : null; })()}
                {work.workStatus.charAt(0) + work.workStatus.slice(1).toLowerCase()}
              </span>
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/employeedashboard/nrega/works/${workId}/edit`}>
            <Button variant="outline" className="gap-2" size="sm">
              <Edit className="h-4 w-4" />
              Edit Work
            </Button>
          </Link>
          {certificateSummary.length > 0 && (
            <ExportAllCertificatesButton
              workDbId={work.id}
              label="Export Certs (Excel)"
            />
          )}
          <Link href={`/employeedashboard/nrega/works/${workId}/certificates`}>
            <Button className="gap-2" size="sm">
              <FileText className="h-4 w-4" />
              Certificates
            </Button>
          </Link>
        </div>
      </div>

      {/* Work Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Basic Information */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <InfoRow label="Financial Year" value={work.financialYear} />
            <InfoRow label="Scheme" value={work.scheme} />
            <InfoRow label="Nature of Work" value={work.natureOfWork} />
            <InfoRow label="Master Category" value={work.masterCategory} />
            <InfoRow label="Sub Category" value={work.subCategory} />
            <InfoRow label="Permissible Work Sl. No." value={work.permissibleWorkSlNo} />
            <InfoRow label="Permissible Work Description" value={work.permissibleWorkDesc} />
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Location
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <InfoRow label="Gram Panchayat" value={work.gramPanchayat} />
            <InfoRow label="Gram Sansad" value={work.gramSansadName ? `${work.gramSansadName} (No. ${work.gramSansadNumber || ""})` : null} />
            <InfoRow label="Block" value={work.block} />
            <InfoRow label="District" value={work.district} />
            <InfoRow label="Mouza" value={work.mouza} />
            <InfoRow label="JL / Plot" value={work.jlNumber ? `${work.jlNumber} / ${work.plotNumber || ""}` : null} />
            <InfoRow label="Coordinates" value={work.latitude ? `${work.latitude}, ${work.longitude}` : null} />
            <InfoRow label="Worksite Type" value={work.worksiteType} />
            <InfoRow label="Land Area" value={work.landArea} />
          </CardContent>
        </Card>

        {/* Financial */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Financial Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <InfoRow label="Estimated Cost" value={formatCurrency(work.estimatedCost)} />
            <InfoRow label="Wage Component" value={formatCurrency(work.wageComponent)} />
            <InfoRow label="Material Component" value={formatCurrency(work.materialComponent)} />
            <InfoRow label="Wage-Material Ratio" value={work.wageMaterialRatio} />
            <InfoRow label="VB-GRAMG Share" value={work.vbGramgShare ? formatCurrency(work.vbGramgShare) : null} />
            <InfoRow label="Convergence Dept. Share" value={work.convergenceDeptShare ? formatCurrency(work.convergenceDeptShare) : null} />
            <InfoRow label="Total Estimated Cost" value={formatCurrency(work.totalEstimatedCost)} highlight />
          </CardContent>
        </Card>

        {/* Beneficiary */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4" />
              Beneficiary & Administrative
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <InfoRow label="Beneficiary Type" value={work.beneficiaryType} />
            <InfoRow label="Beneficiary Name" value={work.beneficiaryName} />
            <InfoRow label="Job Card Number" value={work.jobCardNumber} />
            <InfoRow label="Beneficiary Category" value={work.beneficiaryCategory} />
            <div className="border-t pt-2 mt-2" />
            <InfoRow label="Gram Sabha Approval" value={work.gramSabhaApprovalDate ? formatDate(work.gramSabhaApprovalDate) : null} />
            <InfoRow label="Admin Approval" value={work.adminApprovalNumber} />
            <InfoRow label="Admin Approval Date" value={work.adminApprovalDate ? formatDate(work.adminApprovalDate) : null} />
            <InfoRow label="Technical Sanction" value={work.technicalSanctionNumber} />
            <InfoRow label="Technical Sanction Date" value={work.technicalSanctionDate ? formatDate(work.technicalSanctionDate) : null} />
            <InfoRow label="DPR Number" value={work.dprNumber} />
            <InfoRow label="DPR Date" value={work.dprDate ? formatDate(work.dprDate) : null} />
          </CardContent>
        </Card>
      </div>

      {/* Convergence & Remarks */}
      {(work.convergingDepartment || work.remarks) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Convergence & Remarks
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-sm">
            <InfoRow label="Converging Department" value={work.convergingDepartment} />
            <InfoRow label="Converging Scheme" value={work.convergingScheme} />
            <InfoRow label="Convergence Category" value={work.convergenceCategory} />
            <InfoRow label="Tech Knowledge Provided" value={work.technicalKnowledgeProvided} />
            <InfoRow label="NOC Received" value={work.nocReceived} />
            <InfoRow label="NOC / Memo Number" value={work.nocMemoNumber} />
            <InfoRow label="NOC Date" value={work.nocDate ? formatDate(work.nocDate) : null} />
            <InfoRow label="Remarks" value={work.remarks} />
          </CardContent>
        </Card>
      )}

      {/* Certificate Summary */}
      {certificateSummary.length > 0 && (
        <Card>
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Certificate Status</CardTitle>
            <Badge
              variant={certProgress.progress === 100 ? "default" : "secondary"}
              className={cn(
                "text-xs font-semibold",
                certProgress.progress === 100 && "bg-green-600"
              )}
            >
              {certProgress.completed} of {certProgress.applicable} done · {certProgress.progress}%
            </Badge>
          </CardHeader>
          <CardContent>
            {/* Progress bar */}
            <div className="mb-4 w-full bg-muted rounded-full h-2">
              <div
                className={cn(
                  "h-2 rounded-full transition-all",
                  certProgress.progress === 100
                    ? "bg-green-500"
                    : certProgress.progress > 50
                      ? "bg-blue-500"
                      : "bg-amber-500"
                )}
                style={{ width: `${certProgress.progress}%` }}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {certificateSummary.map((cert) => {
                const isPrinted = cert.status === "PRINTED";
                const isCompleted = cert.status === "COMPLETED";
                const isDone = isCompleted || isPrinted;
                const isNA = cert.status === "NOT_APPLICABLE";

                const cardInner = (
                  <div
                    className={cn(
                      "p-3 rounded-lg border text-center transition-all h-full",
                      isPrinted
                        ? "bg-blue-50/70 border-blue-200 hover:border-blue-300"
                        : isCompleted
                          ? "bg-green-50 border-green-200 hover:border-green-300"
                          : isNA
                            ? "bg-orange-50 border-orange-200 opacity-75"
                            : "bg-muted/30 border-muted hover:border-primary/40"
                    )}
                  >
                    <p className="text-xs font-bold text-muted-foreground">
                      Cert-{cert.certificateNumber}
                    </p>
                    <p className="text-[11px] mt-0.5 truncate font-medium">
                      {cert.certificateName}
                    </p>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] mt-1.5 font-medium",
                        isPrinted
                          ? "text-blue-700 border-blue-200 bg-blue-100"
                          : isDone
                            ? "text-green-700 border-green-200 bg-green-100"
                            : isNA
                              ? "text-orange-600 border-orange-200 bg-orange-100"
                              : "text-gray-600"
                      )}
                    >
                      {isNA ? "N/A" : isPrinted ? "Printed" : isCompleted ? "Done" : "Pending"}
                    </Badge>
                  </div>
                );

                return isNA ? (
                  <div key={cert.certificateNumber}>{cardInner}</div>
                ) : (
                  <Link
                    key={cert.certificateNumber}
                    href={`/employeedashboard/nrega/works/${workId}/certificates/${cert.certificateNumber}`}
                    className="block"
                  >
                    {cardInner}
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function InfoRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string | null | undefined;
  highlight?: boolean;
}) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-muted-foreground">{label}</span>
      <span className={`text-right max-w-[60%] ${highlight ? "font-bold text-primary" : "font-medium"}`}>
        {value || "N/A"}
      </span>
    </div>
  );
}
