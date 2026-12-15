import { loadJSONTemplate } from "@/lib/loadJSONTemplate";
import type { GPInfo } from "@/constants/gpinfor";
import { generate } from "@pdfme/generator";
import {
  text,
  image,
  table,
  multiVariableText,
  line,
  rectangle,
} from "@pdfme/schemas";
import type { Font } from "@pdfme/common";

async function resolveActiveGPForPdf(
  gpProfile?: Partial<GPInfo> | null
): Promise<Partial<GPInfo> | null> {
  if (gpProfile) return gpProfile;
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch("/api/gp-profiles", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.activeGp ?? null;
  } catch {
    return null;
  }
}

export async function generatePDF(
  templatePath: string,
  inputs: any[],
  customFonts?: Font,
  gpProfile?: Partial<GPInfo> | null
) {
  try {
    if (!templatePath) {
      throw new Error("Template path is required");
    }

    const resolvedGp = await resolveActiveGPForPdf(gpProfile);
    const template = await loadJSONTemplate(templatePath, resolvedGp);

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
      },
      options: {
        font: customFonts,
      },
    });

    return pdf;
  } catch (error) {
    console.error("Error generating PDF:", error);
    throw new Error("Failed to generate PDF. Please try again later.");
  }
}
