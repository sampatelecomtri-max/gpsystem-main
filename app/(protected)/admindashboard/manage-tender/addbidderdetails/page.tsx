import React from "react";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { NitDetailsClient } from "./NitDetailsClient";

const NitDetailsPage = async () => {
  const gpProfileId = await getActiveGpProfileId();
  const dateover = await db.nitDetails.findMany({
    where: withGpScope(
      {
        technicalBidOpeningDate: {
          lt: new Date(),
        },
      },
      gpProfileId,
    ),
    include: {
      WorksDetail: {
        where: {
          tenderStatus: {
            in: ["published", "TechnicalBidOpening"],
          },
        },
        include: {
          ApprovedActionPlanDetails: true,
        },
      },
    },
  });

  return <NitDetailsClient data={dateover} />;
};

export default NitDetailsPage;
