import { UserRole, Designation } from "@prisma/client";

export type BurialCremationRoleLabel =
  | "Administrator"
  | "Pradhan / Issuing Authority"
  | "Executive Assistant / Authorized Staff"
  | "Viewer";

export interface BurialCremationPermissions {
  roleLabel: BurialCremationRoleLabel;
  canView: boolean;
  canManageMasters: boolean;
  canRegister: boolean;
  canEditPending: boolean;
  canEditIssued: boolean;
  canApprove: boolean;
  canIssue: boolean;
  canReissue: boolean;
  canCancel: boolean;
  canPrint: boolean;
  canExportReports: boolean;
  canViewAadhaar: boolean;
  canViewAuditLogs: boolean;
}

export interface SessionActor {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  role?: UserRole | string | null;
  designation?: Designation | string | null;
  gpProfileId?: string | null;
}

const AUTHORIZED_STAFF_DESIGNATIONS = new Set<string>([
  "Executive_Assistant",
  "Secretary",
  "Nirman_Sahayak",
  "Sahayak",
]);

/**
 * Derives module permissions from existing UserRole and Designation
 * without modifying the core authentication schema.
 */
export function getBurialCremationPermissions(
  actor?: SessionActor | null
): BurialCremationPermissions {
  const role = actor?.role;
  const designation = actor?.designation;

  if (role === "admin" || role === "superadmin") {
    return {
      roleLabel: "Administrator",
      canView: true,
      canManageMasters: true,
      canRegister: true,
      canEditPending: true,
      canEditIssued: true,
      canApprove: true,
      canIssue: true,
      canReissue: true,
      canCancel: true,
      canPrint: true,
      canExportReports: true,
      canViewAadhaar: true,
      canViewAuditLogs: true,
    };
  }

  if (role === "staff") {
    const isAuthorizedStaff =
      !designation || AUTHORIZED_STAFF_DESIGNATIONS.has(designation);

    if (isAuthorizedStaff) {
      return {
        roleLabel: "Executive Assistant / Authorized Staff",
        canView: true,
        canManageMasters: false,
        canRegister: true,
        canEditPending: true,
        canEditIssued: false,
        canApprove: false,
        canIssue: false,
        canReissue: false,
        canCancel: false,
        canPrint: true,
        canExportReports: true,
        canViewAadhaar: false,
        canViewAuditLogs: false,
      };
    }

    // GPKarmee / Casual staff operate as Viewer
    return {
      roleLabel: "Viewer",
      canView: true,
      canManageMasters: false,
      canRegister: false,
      canEditPending: false,
      canEditIssued: false,
      canApprove: false,
      canIssue: false,
      canReissue: false,
      canCancel: false,
      canPrint: true,
      canExportReports: false,
      canViewAadhaar: false,
      canViewAuditLogs: false,
    };
  }

  return {
    roleLabel: "Viewer",
    canView: false,
    canManageMasters: false,
    canRegister: false,
    canEditPending: false,
    canEditIssued: false,
    canApprove: false,
    canIssue: false,
    canReissue: false,
    canCancel: false,
    canPrint: false,
    canExportReports: false,
    canViewAadhaar: false,
    canViewAuditLogs: false,
  };
}

export function maskAadhaarNumber(aadhaar?: string | null): string | null {
  if (!aadhaar) return null;
  const digits = aadhaar.replace(/\D/g, "");
  if (digits.length < 4) return "XXXX-XXXX-XXXX";
  return `XXXX-XXXX-${digits.slice(-4)}`;
}
