import { db } from '@/lib/db'
import { getActiveGpProfileId, withGpScope } from '@/lib/gp-context'
import WarishGenerateListClient from '@/components/WarishGenerateListClient'

export default async function Page() {
  const gpProfileId = await getActiveGpProfileId()
  const applications = await db.warishApplication.findMany({
    where: withGpScope(
      {
        warishApplicationStatus: { in: ["approved", "renewed"] },
        WarishDocument: { none: { documentType: "WarishCertificate" } },
      },
      gpProfileId,
    ),
    include: { warishDetails: true },
    orderBy: { updatedAt: 'desc' },
  })

  return <WarishGenerateListClient applications={applications as any} />
}

