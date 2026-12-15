"use client";

import { generate } from "@pdfme/generator";
import { loadJSONTemplate } from "@/lib/loadJSONTemplate";
import type { GPInfo } from "@/constants/gpinfor";
import {
  text,
  image,
  table,
  multiVariableText,
  line,
  rectangle,
  barcodes,
} from "@pdfme/schemas";

// Client-side PDF generation
export async function generateworkorderPDFAll(
  inputs: any[],
  gpProfile?: Partial<GPInfo> | null
) {
  try {
    let resolvedGp = gpProfile ?? null;
    if (!resolvedGp && typeof window !== "undefined") {
      try {
        const res = await fetch("/api/gp-profiles", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          resolvedGp = data?.activeGp ?? null;
        }
      } catch {
        // fallback to defaults in loadJSONTemplate
      }
    }

    const template = await loadJSONTemplate(
      "/templates/workordercertificate.json",
      resolvedGp
    );

    // Generate PDF
    const pdf = await generate({
      template,
      inputs,
      plugins: {
        text,
        image,
        table,
        line,
        multiVariableText,
        rectangle,
        ...barcodes,
      },
    });

    // Create a download link
    const blob = new Blob([pdf], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);

    // Create and click a download link
    const link = document.createElement("a");
    link.href = url;
    link.download = `work-order-certificates-${Date.now()}.pdf`;
    document.body.appendChild(link);
    link.click();

    // Clean up
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return true;
  } catch (error) {
    console.error("PDF Generation Error:", error);
    throw error;
  }
}
