import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  ACTIVE_GP_COOKIE,
  getActiveGPProfile,
  getAllActiveGPProfiles,
} from "@/lib/gp-context";

export async function GET() {
  try {
    const [activeGp, gpProfiles] = await Promise.all([
      getActiveGPProfile(),
      getAllActiveGPProfiles(),
    ]);

    return NextResponse.json({
      activeGp,
      gpProfiles,
    });
  } catch (error) {
    console.error("Failed to load GP profiles:", error);
    return NextResponse.json(
      { error: "Failed to load Gram Panchayat profiles" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const gpProfileId = typeof body?.gpProfileId === "string" ? body.gpProfileId.trim() : "";

    if (!gpProfileId) {
      return NextResponse.json(
        { error: "gpProfileId is required" },
        { status: 400 }
      );
    }

    const session = await auth();
    if (
      session?.user &&
      session.user.role !== UserRole.superadmin &&
      session.user.gpProfileId &&
      session.user.gpProfileId !== gpProfileId
    ) {
      return NextResponse.json(
        { error: "You cannot switch outside your assigned Gram Panchayat" },
        { status: 403 }
      );
    }

    const gp = await db.gPProfile.findUnique({
      where: { id: gpProfileId },
    });

    if (!gp || !gp.isActive) {
      return NextResponse.json(
        { error: "Gram Panchayat not found or inactive" },
        { status: 404 }
      );
    }

    const response = NextResponse.json({
      success: true,
      activeGp: gp,
    });

    response.cookies.set(ACTIVE_GP_COOKIE, gp.id, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("Failed to switch GP profile:", error);
    return NextResponse.json(
      { error: "Failed to switch Gram Panchayat" },
      { status: 500 }
    );
  }
}
