import { getAllGPProfiles } from "@/action/gp-profile";
import { db } from "@/lib/db";
import { getActiveGpProfileId } from "@/lib/gp-context";
import { GPManagerClient } from "./_components/gp-manager-client";

export const dynamic = "force-dynamic";

export default async function GramPanchayatsPage() {
  const [res, activeGpId, adminUsers] = await Promise.all([
    getAllGPProfiles(true),
    getActiveGpProfileId(),
    db.user.findMany({
      where: {
        role: "admin",
        gpProfileId: { not: null },
      },
      select: {
        id: true,
        name: true,
        email: true,
        gpProfileId: true,
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const adminMap = new Map<string, { id: string; name: string | null; email: string | null }[]>();
  for (const admin of adminUsers) {
    if (!admin.gpProfileId) continue;
    const list = adminMap.get(admin.gpProfileId) || [];
    list.push({ id: admin.id, name: admin.name, email: admin.email });
    adminMap.set(admin.gpProfileId, list);
  }

  const profilesWithAdmins = (res.data || []).map((gp) => ({
    ...gp,
    adminUsers: adminMap.get(gp.id) || [],
  }));

  return (
    <div className="p-4 md:p-6">
      <GPManagerClient
        initialProfiles={profilesWithAdmins}
        activeGpId={activeGpId}
      />
    </div>
  );
}
