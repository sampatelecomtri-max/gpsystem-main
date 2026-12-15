import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import FinancialWorkDetailsTable from "./FinancialWorkDetailsTable";

export default async function FinancialWorkDetails() {
  const gpProfileId = await getActiveGpProfileId();
  const financialWorkDetails = await db.worksDetail.findMany({
    where: withGpScope(
      {
        tenderStatus: "FinancialEvaluation",
      },
      gpProfileId,
    ),
    include: {
      nitDetails: true,
      ApprovedActionPlanDetails: true,
    },
  });

  return (
    <FinancialWorkDetailsTable financialWorkDetails={financialWorkDetails} />
  );
}
