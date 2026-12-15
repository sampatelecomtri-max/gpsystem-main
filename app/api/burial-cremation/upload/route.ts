import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { uploadToCloudinary } from "@/app/lib/cloudinary";
import { getBurialCremationPermissions } from "@/lib/burial-cremation-auth";

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Please sign in" },
        { status: 401 }
      );
    }

    const permissions = getBurialCremationPermissions(session.user);
    if (!permissions.canRegister && !permissions.canEditPending) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Insufficient permissions" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const documentName =
      ((formData.get("documentName") as string) || "").trim() ||
      file?.name ||
      "Supporting Document";

    if (!file) {
      return NextResponse.json(
        { success: false, message: "No file provided" },
        { status: 400 }
      );
    }

    const isPdfByExt = file.name.toLowerCase().endsWith(".pdf");
    if (!ALLOWED_MIME_TYPES.has(file.type) && !isPdfByExt) {
      return NextResponse.json(
        {
          success: false,
          message: "Only PDF, JPG, PNG, or WEBP files are allowed",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      return NextResponse.json(
        {
          success: false,
          message: `File size (${sizeMb} MB) exceeds the 2 MB limit`,
        },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const mimeType = file.type || (isPdfByExt ? "application/pdf" : "application/octet-stream");
    const base64File = `data:${mimeType};base64,${buffer.toString("base64")}`;

    const year = new Date().getFullYear();
    const folder = `burial_cremation_documents/${year}`;
    const uploaded = await uploadToCloudinary(base64File, folder);

    return NextResponse.json({
      success: true,
      data: {
        name: documentName,
        url: uploaded.url,
        publicId: uploaded.public_id,
        fileType: mimeType,
        fileSize: file.size,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Burial/Cremation supporting document upload error:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to upload supporting document",
      },
      { status: 500 }
    );
  }
}
