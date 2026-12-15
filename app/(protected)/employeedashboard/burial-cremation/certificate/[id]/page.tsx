import React from "react";
import { notFound } from "next/navigation";
import { getCertificateById } from "@/action/burial-cremation";
import { CertificatePrintTemplate } from "@/components/burial-cremation/CertificatePrintTemplate";
import type { CertificatePDFInput } from "@/lib/burial-cremation-pdf";

export const metadata = {
  title: "Print Burial / Cremation Certificate",
};

interface CertificatePageProps {
  params: Promise<{ id: string }>;
}

export default async function StaffCertificatePrintPage({
  params,
}: CertificatePageProps) {
  const { id } = await params;
  const res = await getCertificateById(id);

  if (!res.success || !res.data) {
    notFound();
  }

  return (
    <div className="py-4 print:p-0">
      <CertificatePrintTemplate
        certificate={res.data as CertificatePDFInput}
        backHref="/employeedashboard/burial-cremation"
      />
    </div>
  );
}
