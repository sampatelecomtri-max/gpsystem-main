import { getAllActiveGPProfiles, getActiveGpProfileId } from "@/lib/gp-context";
import { SwitchGPClient } from "./_components/switch-gp-client";

export const dynamic = "force-dynamic";

export default async function SwitchGPPage() {
  const [profiles, activeGpId] = await Promise.all([
    getAllActiveGPProfiles(),
    getActiveGpProfileId(),
  ]);

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Switch Active Gram Panchayat</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Select which Gram Panchayat context to view and manage across dashboards, tenders, certificates, and reports.
        </p>
      </div>
      <SwitchGPClient profiles={profiles} activeGpId={activeGpId} />
    </div>
  );
}
