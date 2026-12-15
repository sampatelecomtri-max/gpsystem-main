"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  ACTIVE_GP_COOKIE,
  getActiveGpProfileId,
} from "@/lib/gp-context";
import {
  gpProfileSchema,
  gpCreateWithAdminSchema,
  gpProfileUpdateSchema,
  type GPProfileCreateInput,
  type GPProfileInput,
  type GPProfileUpdateInput,
} from "@/schema/gp-profile";

export async function getAllGPProfiles(includeInactive = false) {
  try {
    const profiles = await db.gPProfile.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { gpname: "asc" },
    });
    return { success: true, data: profiles };
  } catch (error) {
    console.error("Failed to list GP profiles:", error);
    return { success: false, data: [], message: "Failed to fetch GP profiles" };
  }
}

export async function getGPProfileById(gpProfileId?: string | null) {
  try {
    const resolvedId = await getActiveGpProfileId(gpProfileId);
    if (!resolvedId) return { success: true, data: null };
    const profile = await db.gPProfile.findUnique({
      where: { id: resolvedId },
    });
    return { success: true, data: profile };
  } catch (error) {
    console.error("Failed to fetch GP profile:", error);
    return { success: false, data: null, message: "Failed to fetch GP profile" };
  }
}

export async function createGPProfile(
  data: GPProfileCreateInput | GPProfileInput
) {
  try {
    const session = await auth();
    if (session?.user?.role !== UserRole.superadmin) {
      return { success: false, message: "Only superadmin can create Gram Panchayats" };
    }

    const parsed = gpCreateWithAdminSchema.parse({
      createAdminAccount: false,
      ...data,
    });

    const {
      createAdminAccount,
      adminName,
      adminEmail,
      adminPassword,
      adminMobileNumber,
      ...gpData
    } = parsed;

    const existingGpByCode = await db.gPProfile.findUnique({
      where: { gpcode: gpData.gpcode },
      select: { id: true },
    });
    if (existingGpByCode) {
      return {
        success: false,
        message: `A Gram Panchayat with GP code "${gpData.gpcode}" already exists.`,
      };
    }

    if (gpData.slug) {
      const existingGpBySlug = await db.gPProfile.findUnique({
        where: { slug: gpData.slug },
        select: { id: true },
      });
      if (existingGpBySlug) {
        return {
          success: false,
          message: `A Gram Panchayat with slug "${gpData.slug}" already exists.`,
        };
      }
    }

    const normalizedAdminEmail =
      createAdminAccount && adminEmail ? adminEmail.trim().toLowerCase() : null;
    const cleanedMobile =
      createAdminAccount && adminMobileNumber ? adminMobileNumber.trim() : null;

    if (createAdminAccount) {
      if (!normalizedAdminEmail || !adminPassword) {
        return {
          success: false,
          message: "Admin login email and password are required.",
        };
      }

      const existingEmail = await db.user.findUnique({
        where: { email: normalizedAdminEmail },
        select: { id: true },
      });
      if (existingEmail) {
        return {
          success: false,
          message: `An account with email "${normalizedAdminEmail}" already exists.`,
        };
      }

      if (cleanedMobile) {
        const existingMobile = await db.user.findUnique({
          where: { mobileNumber: cleanedMobile },
          select: { id: true },
        });
        if (existingMobile) {
          return {
            success: false,
            message: `An account with mobile number "${cleanedMobile}" already exists.`,
          };
        }
      }
    }

    const hashedAdminPassword =
      createAdminAccount && adminPassword
        ? await bcrypt.hash(adminPassword, 10)
        : null;

    const result = await db.$transaction(async (tx) => {
      const created = await tx.gPProfile.create({
        data: {
          ...gpData,
          slug: gpData.slug || null,
          email: gpData.email || null,
          website: gpData.website || null,
          pincode: gpData.pincode || null,
        },
      });

      let adminUser: { id: string; email: string | null; name: string | null } | null = null;
      if (createAdminAccount && normalizedAdminEmail && hashedAdminPassword) {
        adminUser = await tx.user.create({
          data: {
            name: adminName?.trim() || `${created.gpnameinshort} Admin`,
            email: normalizedAdminEmail,
            password: hashedAdminPassword,
            role: UserRole.admin,
            userStatus: "active",
            emailVerified: new Date(),
            gpProfileId: created.id,
            ...(cleanedMobile ? { mobileNumber: cleanedMobile } : {}),
          },
          select: { id: true, email: true, name: true },
        });
      }

      return { created, adminUser };
    });

    revalidatePath("/");
    revalidatePath("/superadmindashboard");
    revalidatePath("/superadmindashboard/gram-panchayats");
    return {
      success: true,
      data: result.created,
      adminUser: result.adminUser,
      message: result.adminUser
        ? `Gram Panchayat created with admin login (${result.adminUser.email})!`
        : "Gram Panchayat created successfully!",
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        message: error.errors[0]?.message || "Invalid input fields",
        errors: error.errors.map((err) => ({
          path: err.path.join("."),
          message: err.message,
        })),
      };
    }
    console.error("createGPProfile error:", error);
    return { success: false, message: "Database error: Failed to create GP Profile" };
  }
}

export async function updateGPProfile(data: GPProfileUpdateInput) {
  try {
    const session = await auth();
    const role = session?.user?.role;
    if (role !== UserRole.superadmin && role !== UserRole.admin) {
      return { success: false, message: "Unauthorized to update GP Profile" };
    }

    const validated = gpProfileUpdateSchema.parse(data);
    const { id, ...rest } = validated;

    if (
      role === UserRole.admin &&
      session?.user?.gpProfileId &&
      session.user.gpProfileId !== id
    ) {
      return { success: false, message: "You can only update your assigned Gram Panchayat" };
    }

    const updated = await db.gPProfile.update({
      where: { id },
      data: {
        ...rest,
        slug: rest.slug === "" ? null : rest.slug,
        email: rest.email === "" ? null : rest.email,
        website: rest.website === "" ? null : rest.website,
        pincode: rest.pincode === "" ? null : rest.pincode,
      },
    });

    revalidatePath("/");
    revalidatePath("/admindashboard/settings/gp-profile");
    revalidatePath("/superadmindashboard/gram-panchayats");
    return { success: true, data: updated, message: "GP Profile updated successfully!" };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        errors: error.errors.map((err) => ({
          path: err.path.join("."),
          message: err.message,
        })),
      };
    }
    return { success: false, message: "Database error: Failed to update GP Profile" };
  }
}

export async function switchActiveGPProfile(gpProfileId: string) {
  try {
    const session = await auth();
    if (
      session?.user &&
      session.user.role !== UserRole.superadmin &&
      session.user.gpProfileId &&
      session.user.gpProfileId !== gpProfileId
    ) {
      return { success: false, message: "Unauthorized to switch Gram Panchayat" };
    }

    const gp = await db.gPProfile.findUnique({ where: { id: gpProfileId } });
    if (!gp || !gp.isActive) {
      return { success: false, message: "Gram Panchayat not found or inactive" };
    }

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_GP_COOKIE, gp.id, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
    });

    revalidatePath("/");
    return { success: true, data: gp, message: `Switched to ${gp.gpname}` };
  } catch (error) {
    console.error("Failed to switch GP profile:", error);
    return { success: false, message: "Failed to switch Gram Panchayat" };
  }
}

// Backwards-compatible helper: updates the active/specified GP profile, or creates one if none exists
export async function saveGPProfile(
  data: z.infer<typeof gpProfileSchema>,
  gpProfileId?: string | null
) {
  try {
    const validatedData = gpProfileSchema.parse(data);
    const resolvedId = await getActiveGpProfileId(gpProfileId);

    const existingProfile = resolvedId
      ? await db.gPProfile.findUnique({ where: { id: resolvedId } })
      : await db.gPProfile.findFirst({ where: { gpcode: validatedData.gpcode } });

    if (existingProfile) {
      await db.gPProfile.update({
        where: { id: existingProfile.id },
        data: {
          ...validatedData,
          slug: validatedData.slug || null,
          email: validatedData.email || null,
          website: validatedData.website || null,
          pincode: validatedData.pincode || null,
        },
      });
    } else {
      await db.gPProfile.create({
        data: {
          ...validatedData,
          slug: validatedData.slug || null,
          email: validatedData.email || null,
          website: validatedData.website || null,
          pincode: validatedData.pincode || null,
        },
      });
    }

    revalidatePath("/");
    revalidatePath("/admindashboard/settings/gp-profile");
    return {
      success: true,
      message: "GP Profile saved successfully!",
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        errors: error.errors.map((err) => ({
          path: err.path.join("."),
          message: err.message,
        })),
      };
    }
    return {
      success: false,
      message: "Database error: Failed to save GP Profile",
    };
  }
}
