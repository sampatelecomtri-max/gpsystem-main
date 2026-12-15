import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { CancelWorkOrderClient } from "./client";



async function getWorkOrders() {
  const gpProfileId = await getActiveGpProfileId();
  const workOrders = await db.workorderdetails.findMany({
    where: withGpScope(
      {
        Bidagency: {
          WorksDetail: {
            workStatus: {
              in: ["workorder", "yettostart"],
            },
            tenderStatus: {
              in: ["AOC"],
            },
          },
        },
      },
      gpProfileId,
    ),
    include: {
      awardofcontractdetails: true,
      Bidagency: {
        include: {
          WorksDetail: {
            include: {
              AwardofContract: {
                include: {
                  workorderdetails: {
                    include: {
                      Bidagency: true,
                    },
                  },
                },
              },
            },
          },
          agencydetails: true,
        },
      },
    },
  });

  return workOrders;
}

export default async function CancelWorkOrderPage() {
  const workOrders = await getWorkOrders();

  return <CancelWorkOrderClient initialWorkOrders={workOrders} />;
}
