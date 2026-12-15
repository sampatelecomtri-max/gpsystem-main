"use server";

import { cookies } from "next/headers";
import * as z from "zod";
import { RegisterSchema } from "@/schema";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { getUserEmail } from "@/data/user";
import { generateVerificationToken } from "@/lib/token";
import { sendVerificationEmail } from "@/lib/mail";
import { ACTIVE_GP_COOKIE, getActiveGPProfile, getActiveGpProfileId } from "@/lib/gp-context";

type RegisterInput = z.infer<typeof RegisterSchema>;
type RegisterResult = { error?: string; success?: string };

function buildGpCodeFromName(gpName: string, requestedCode?: string): string {
  const explicit = requestedCode?.trim().replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  if (explicit && explicit.length >= 2) {
    return explicit.slice(0, 12);
  }
  const letters = gpName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  const base = letters.length >= 2 ? letters.slice(0, 6) : "GP";
  return `${base}${Math.floor(100 + Math.random() * 900)}`;
}

function buildSlugFromName(gpName: string): string {
  const base = gpName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "gp"}-${Date.now().toString(36).slice(-4)}`;
}

export const register = async (values: RegisterInput): Promise<RegisterResult> => {
  const parseResult = RegisterSchema.safeParse(values) as z.SafeParseReturnType<RegisterInput, RegisterInput>;

  if (!parseResult.success) {
    return { error: parseResult.error.errors[0]?.message || "Invalid fields!" };
  }

  const {
    email,
    password,
    name,
    mobileNumber,
    gpProfileId,
    gpName,
    gpCode,
    blockName,
    district,
  } = parseResult.data;

  try {
    const normalizedEmail = email.toLowerCase();
    const existingUser = await getUserEmail(normalizedEmail);

    if (existingUser) {
      return { error: "Email is already in use!" };
    }

    let resolvedGpId: string | null = null;

    if (gpProfileId?.trim()) {
      const selectedGp = await db.gPProfile.findUnique({
        where: { id: gpProfileId.trim() },
        select: { id: true, isActive: true },
      });
      if (!selectedGp || !selectedGp.isActive) {
        return { error: "Selected Gram Panchayat is unavailable." };
      }
      resolvedGpId = selectedGp.id;
    } else if (gpName?.trim()) {
      const cleanGpName = gpName.trim();
      const cleanGpCode = gpCode?.trim().toUpperCase();

      const matchedGp = await db.gPProfile.findFirst({
        where: {
          OR: [
            { gpname: { equals: cleanGpName, mode: "insensitive" } },
            ...(cleanGpCode ? [{ gpcode: cleanGpCode }] : []),
          ],
        },
        select: { id: true },
      });

      if (matchedGp) {
        resolvedGpId = matchedGp.id;
      } else {
        const shortName = cleanGpName.replace(/gram\s*panchayat/i, "").trim() || cleanGpName;
        const generatedCode = buildGpCodeFromName(cleanGpName, cleanGpCode);
        const createdGp = await db.gPProfile.create({
          data: {
            gpname: cleanGpName,
            gpcode: generatedCode,
            slug: buildSlugFromName(cleanGpName),
            gpnameinshort: shortName,
            gpshortname: shortName.split(/\s+/)[0] || shortName,
            blockname: blockName?.trim() || "Block Office",
            district: district?.trim() || "Dakshin Dinajpur",
            gpaddress: [blockName?.trim(), district?.trim(), "West Bengal"]
              .filter(Boolean)
              .join(", "),
            nameinprodhan: `Prodhan, ${cleanGpName}`,
            isActive: true,
          },
          select: { id: true },
        });
        resolvedGpId = createdGp.id;
      }
    } else {
      resolvedGpId = await getActiveGpProfileId();
    }

    const gpInfo = await getActiveGPProfile(resolvedGpId);
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await db.user.create({
      data: {
        name,
        mobileNumber,
        email: normalizedEmail,
        password: hashedPassword,
        ...(resolvedGpId ? { gpProfileId: resolvedGpId } : {}),
      },
      select: {
        id: true,
        email: true,
      },
    });

    if (!user.email) {
      return { error: "Registration failed - email not set" };
    }

    if (resolvedGpId) {
      try {
        const cookieStore = await cookies();
        cookieStore.set(ACTIVE_GP_COOKIE, resolvedGpId, {
          path: "/",
          sameSite: "lax",
          maxAge: 60 * 60 * 24 * 30,
        });
      } catch {
        // Ignore outside mutable cookie context
      }
    }

    const verificationToken = await generateVerificationToken(user.email);
    await sendVerificationEmail(
      verificationToken.email,
      verificationToken.token,
      gpInfo.gpnameinshort
    );

    return { success: "Confirmation email sent" };

  } catch (error) {
    console.error("Registration error:", error);
    return { error: "An unexpected error occurred. Please try again." };
  }
};
