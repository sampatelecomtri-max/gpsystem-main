"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { fetchAllCertificatesForExport } from "@/action/nrega/certificate-actions";
import { exportAllCertificatesToExcel } from "@/lib/utils/nrega-excel";

interface ExportAllCertificatesButtonProps {
  workDbId: string;
  label?: string;
  variant?: "default" | "outline" | "secondary";
  size?: "default" | "sm";
}

export function ExportAllCertificatesButton({
  workDbId,
  label = "Export Excel",
  variant = "outline",
  size = "sm",
}: ExportAllCertificatesButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const data = await fetchAllCertificatesForExport(workDbId);
      if (!data || data.certificates.length === 0) {
        toast.warning("No certificates available to export.");
        return;
      }
      exportAllCertificatesToExcel(data);
      toast.success(
        `Exported ${data.certificates.length} certificate(s) to Excel`
      );
    } catch {
      toast.error("Failed to export certificates to Excel");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleExport}
      disabled={isExporting}
      className="gap-2"
    >
      {isExporting ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <FileSpreadsheet className="h-4 w-4" />
      )}
      {label}
    </Button>
  );
}
