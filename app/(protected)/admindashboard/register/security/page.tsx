import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { SecurityDepositsPage } from "./SecurityDepositsPage";

export default async function Page() {
  const gpProfileId = await getActiveGpProfileId();
  const deposits = await db.secrutityDeposit.findMany({
    where: withGpScope(
      {
        securityDepositAmt: { gt: 0 },
      },
      gpProfileId,
    ),
    include: {
      PaymentDetails: {
        include: {
          WorksDetail: {
            include: {
              ApprovedActionPlanDetails:true,
              nitDetails: true,
              AwardofContract: {
                include: {
                  workorderdetails: {
                    include: {
                      Bidagency: {
                        include: {
                          agencydetails: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return <SecurityDepositsPage deposits={deposits} />;
}
