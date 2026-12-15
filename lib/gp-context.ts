import { cookies } from "next/headers";
import { UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { resolveGPInfo, type GPInfo } from "@/constants/gpinfor";

export const ACTIVE_GP_COOKIE = "active_gp_id";

/**
 * Reads the active GP Profile ID for the current request:
 * 1. If explicitGpId is passed, returns it.
 * 2. For authenticated non-superadmin users, enforces their assigned gpProfileId.
 * 3. For superadmin or public visitors, checks session activeGpProfileId, then cookie, then first active GP in DB.
 */
export async function getActiveGpProfileId(
  explicitGpId?: string | null
): Promise<string | null> {
  if (explicitGpId) return explicitGpId;

  const session = await auth();
  const user = session?.user;

  if (user && user.role !== UserRole.superadmin && user.gpProfileId) {
    return user.gpProfileId;
  }

  if (user?.role === UserRole.superadmin && user.activeGpProfileId) {
    return user.activeGpProfileId;
  }

  try {
    const cookieStore = await cookies();
    const cookieGpId = cookieStore.get(ACTIVE_GP_COOKIE)?.value;
    if (cookieGpId) return cookieGpId;
  } catch {
    // Outside request context (e.g., build/scripts)
  }

  if (user?.gpProfileId) {
    return user.gpProfileId;
  }

  const defaultGp = await db.gPProfile.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  return defaultGp?.id ?? null;
}

/**
 * Returns the active GP Profile ID or throws if no GP tenant can be resolved.
 */
export async function requireActiveGpProfileId(
  explicitGpId?: string | null
): Promise<string> {
  const gpId = await getActiveGpProfileId(explicitGpId);
  if (!gpId) {
    throw new Error("Active Gram Panchayat context is required");
  }
  return gpId;
}

/**
 * Loads the full resolved GPInfo for the active or specified Gram Panchayat.
 */
export async function getActiveGPProfile(
  explicitGpId?: string | null
): Promise<GPInfo> {
  const gpId = await getActiveGpProfileId(explicitGpId);
  if (!gpId) {
    return resolveGPInfo(null);
  }

  const profile = await db.gPProfile.findUnique({
    where: { id: gpId },
  });

  return resolveGPInfo(profile);
}

/**
 * Lists all active Gram Panchayats for public portals and superadmin GP switchers.
 */
export async function getAllActiveGPProfiles() {
  return await db.gPProfile.findMany({
    where: { isActive: true },
    orderBy: { gpname: "asc" },
  });
}

type IsAny<T> = 0 extends 1 & T ? true : false;

type MutableWhere<T, Depth extends unknown[] = []> = IsAny<T> extends true
  ? T
  : Depth["length"] extends 5
  ? T
  : T extends readonly (infer U)[]
  ? MutableWhere<U, [...Depth, 1]>[]
  : T extends Date | RegExp | Uint8Array | ((...args: never[]) => unknown)
  ? T
  : T extends Record<string, unknown>
  ? "AND" extends keyof T
    ? "OR" extends keyof T
      ? "NOT" extends keyof T
        ? T
        : { -readonly [K in keyof T]: MutableWhere<T[K], [...Depth, 1]> }
      : { -readonly [K in keyof T]: MutableWhere<T[K], [...Depth, 1]> }
    : { -readonly [K in keyof T]: MutableWhere<T[K], [...Depth, 1]> }
  : T;

/**
 * Helper to scope Prisma `where` clauses to the active GP.
 * If gpProfileId is null/undefined, returns `where` unmodified (useful for superadmin "All GPs" views).
 */
export function withGpScope<const T extends Record<string, unknown> = {}>(
  where: T = {} as T,
  gpProfileId?: string | null
): MutableWhere<T> & { gpProfileId?: string } {
  if (!gpProfileId) return where as MutableWhere<T> & { gpProfileId?: string };
  return { ...where, gpProfileId } as MutableWhere<T> & { gpProfileId?: string };
}

/**
 * Formats GP-prefixed reference/certificate numbers to avoid cross-GP collisions
 * while keeping document numbers globally unique and verifiable.
 */
export function formatGpReferenceNo(
  prefix: string,
  sequence: number | string,
  year: string | number,
  gpCode: string
): string {
  const cleanCode = (gpCode || "GP").trim().toUpperCase();
  return `${prefix}/${cleanCode}/${year}/${sequence}`;
}

/**
 * Validates that a credential login matches the selected Gram Panchayat (for non-superadmin users)
 * and persists the active GP cookie cleanly.
 */
export async function verifyAndSyncLoginGp(
  user: { role: UserRole; gpProfileId?: string | null },
  selectedGpProfileId?: string | null
): Promise<{ ok: true; gpProfileId: string | null } | { ok: false; error: string }> {
  const targetGpId = selectedGpProfileId?.trim() || null;

  if (targetGpId) {
    const selectedGp = await db.gPProfile.findUnique({
      where: { id: targetGpId },
      select: { id: true, gpname: true, isActive: true },
    });

    if (!selectedGp || !selectedGp.isActive) {
      return {
        ok: false,
        error: "Selected Gram Panchayat was not found or is inactive.",
      };
    }

    if (
      user.role !== UserRole.superadmin &&
      user.gpProfileId &&
      user.gpProfileId !== targetGpId
    ) {
      const assignedGp = await db.gPProfile.findUnique({
        where: { id: user.gpProfileId },
        select: { gpname: true },
      });
      return {
        ok: false,
        error: `This account is registered under ${assignedGp?.gpname || "another Gram Panchayat"}. Please select the matching Gram Panchayat.`,
      };
    }
  }

  const cookieGpId =
    user.role === UserRole.superadmin
      ? targetGpId || user.gpProfileId || null
      : user.gpProfileId || targetGpId || null;

  if (cookieGpId) {
    try {
      const cookieStore = await cookies();
      cookieStore.set(ACTIVE_GP_COOKIE, cookieGpId, {
        path: "/",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 30,
      });
    } catch {
      // Outside mutable request cookie context
    }
  }

  return { ok: true, gpProfileId: cookieGpId };
}
