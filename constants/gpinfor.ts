export interface GPInfo {
  id?: string;
  gpname: string;
  gpaddress: string;
  nameinprodhan: string;
  gpcode: string;
  gpnameinshort: string;
  blockname: string;
  gpshortname: string;
  prodhanMessage?: string | null;
  slug?: string | null;
  lgdCode?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  postOffice?: string | null;
  policeStation?: string | null;
  subDivision?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logoUrl?: string | null;
}

// Configurable fallback defaults (used only when no GPProfile is passed or loaded from DB)
export const gpname =
  process.env.NEXT_PUBLIC_DEFAULT_GP_NAME || "NO 4 Kushmandi Gram Panchayat";
export const gpaddress =
  process.env.NEXT_PUBLIC_DEFAULT_GP_ADDRESS || "PO+PS:Kushmandi, Dist-Dakshin Dinajpur";
export const nameinprodhan =
  process.env.NEXT_PUBLIC_DEFAULT_GP_PRODHAN_TITLE || "No 4 Kushmandi Gram Panchayat";
export const gpcode =
  process.env.NEXT_PUBLIC_DEFAULT_GP_CODE || "KMGP";
export const gpnameinshort =
  process.env.NEXT_PUBLIC_DEFAULT_GP_SHORT_NAME || "Kushmandi";
export const blockname =
  process.env.NEXT_PUBLIC_DEFAULT_GP_BLOCK || "Kushmandi Dev.";
export const gpshortname =
  process.env.NEXT_PUBLIC_DEFAULT_GP_SHORT || "Kushmandi";
export const gpdistrict =
  process.env.NEXT_PUBLIC_DEFAULT_GP_DISTRICT || "Dakshin Dinajpur";
export const gpsubdivision =
  process.env.NEXT_PUBLIC_DEFAULT_GP_SUBDIVISION || "Gangarampur";

export const DEFAULT_GP_INFO: GPInfo = {
  gpname,
  gpaddress,
  nameinprodhan,
  gpcode,
  gpnameinshort,
  blockname,
  gpshortname,
  district: gpdistrict,
  subDivision: gpsubdivision,
  state: "West Bengal",
};

/**
 * Resolves a dynamic GPProfile record into a complete GPInfo object with safe fallbacks.
 */
export function resolveGPInfo(gp?: Partial<GPInfo> | null): GPInfo {
  return {
    ...DEFAULT_GP_INFO,
    ...(gp
      ? Object.fromEntries(
          Object.entries(gp).filter(([, v]) => v !== undefined && v !== null && v !== "")
        )
      : {}),
  };
}
