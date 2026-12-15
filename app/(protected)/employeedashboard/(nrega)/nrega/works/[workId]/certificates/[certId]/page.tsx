import CertificatePageClient from "@/components/nrega/CertificatePageClient";
import {
  fetchCertificateDetail,
  fetchCertificateTemplateRange,
} from "@/action/nrega/certificate-actions";
import { fetchSignatureSettings } from "@/action/nrega/master-data-actions";
import { notFound } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

interface PageProps {
  params: Promise<{ workId: string; certId: string }>;
}

export default async function IndividualCertificatePage({ params }: PageProps) {
  const { workId, certId } = await params;

  // Strict integer parsing — reject hex (0x), floats, whitespace, non-numeric
  const certIdTrimmed = certId.trim();
  if (!/^\d+$/.test(certIdTrimmed)) {
    return notFound();
  }
  const certificateNumber = Number.parseInt(certIdTrimmed, 10);

  // Validate against the active template range instead of hardcoded 1-8
  const range = await fetchCertificateTemplateRange();
  if (
    Number.isNaN(certificateNumber) ||
    certificateNumber < range.min ||
    certificateNumber > range.max ||
    !range.numbers.includes(certificateNumber)
  ) {
    return notFound();
  }

  const [{ certificate, verifications, work, template }, signatureSettings] =
    await Promise.all([
      fetchCertificateDetail(workId, certificateNumber),
      fetchSignatureSettings(),
    ]);

  if (!certificate || !work) {
    return notFound();
  }

  return (
    <div className="space-y-4">
      <Breadcrumb className="print:hidden">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/employeedashboard/nrega/works">
              Works
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href={`/employeedashboard/nrega/works/${workId}`}>
              {work.workId}
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink
              href={`/employeedashboard/nrega/works/${workId}/certificates`}
            >
              Certificates
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>
              Certificate-{certificate.certificateNumber}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <CertificatePageClient
        work={work}
        certificate={certificate}
        verifications={verifications}
        template={template}
        signatureSettings={signatureSettings}
      />
    </div>
  );
}
