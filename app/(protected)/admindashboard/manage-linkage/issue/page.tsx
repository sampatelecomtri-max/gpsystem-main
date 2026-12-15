import { listLinkageApplications } from "@/action/linkage-actions";
import { LinkageApplicationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { getActiveGpProfileId } from "@/lib/gp-context";
import LinkageIssueListClient from "@/components/LinkageIssueListClient";

export default async function IssuePage() {
  const [res, gpProfileId] = await Promise.all([
    listLinkageApplications({ status: LinkageApplicationStatus.OWNERSHIP_VERIFIED }),
    getActiveGpProfileId(),
  ]);
  const apps = (res.success && Array.isArray(res.data)) ? (res.data as any[]) : [];
  const gpInfo = gpProfileId
    ? await db.gPProfile.findUnique({ where: { id: gpProfileId } })
    : await db.gPProfile.findFirst();

  return (
    <div className="p-6">
      <LinkageIssueListClient initialItems={apps} gpInfo={gpInfo} />
    </div>
  );
}
