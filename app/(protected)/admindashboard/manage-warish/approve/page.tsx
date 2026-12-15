import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/data-table";
import { warishcolref } from "@/components/table-col-ref/Warishapplication";
import { WarishApplicationProps } from "@/types";
async function getWarishApplications(): Promise<WarishApplicationProps[]> {
  const gpProfileId = await getActiveGpProfileId();
  const applications = await db.warishApplication.findMany({
    where: withGpScope(
      {
        warishApplicationStatus: "pending",
      },
      gpProfileId,
    ),
    include: {
      warishDetails: true,
    },
    orderBy: {
      reportingDate: "desc",
    },
  });

  return applications.map((application) => ({
    ...application,
    warishDetails: application.warishDetails.map((detail) => ({
      ...detail,
      children: [],
    })),
  }));
}

export default async function PendingWarishApplications() {
  const applications = await getWarishApplications();

  return (
    <div className="container mx-auto py-10">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">
            Pending Warish Applications
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <DataTable columns={warishcolref} data={applications} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
