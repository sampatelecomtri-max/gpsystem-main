import { UserRole } from "@prisma/client";
import { auth } from "@/auth";
import { getActiveGPProfile, getAllActiveGPProfiles } from "@/lib/gp-context";
import { resolveGPInfo, type GPInfo } from "@/constants/gpinfor";
import { getUploadStats } from "@/action/uploadwork";
import UploadActionPlanClient from "./UploadActionPlanClient";

export const metadata = {
  title: "Upload GP-Wise Action Plan",
  description:
    "Download a blank GP-wise Excel template and bulk upload approved action plans",
};

export default async function UploadActionPlanPage() {
  const session = await auth();
  const isSuperAdmin = session?.user?.role === UserRole.superadmin;

  const activeGp = await getActiveGPProfile();
  const allGps = isSuperAdmin ? await getAllActiveGPProfiles() : [];

  const gpProfiles: GPInfo[] =
    isSuperAdmin && allGps.length > 0
      ? allGps.map((g) => resolveGPInfo(g))
      : [activeGp];

  const stats = await getUploadStats(activeGp.id);
  const initialStats = stats
    ? {
        total: stats.total,
        recent: stats.recent.map((r) => ({
          ...r,
          createdAt: r.createdAt ? r.createdAt.toISOString() : null,
        })),
      }
    : null;

  return (
    <UploadActionPlanClient
      initialGp={activeGp}
      gpProfiles={gpProfiles}
      isSuperAdmin={isSuperAdmin}
      initialStats={initialStats}
    />
  );
}
