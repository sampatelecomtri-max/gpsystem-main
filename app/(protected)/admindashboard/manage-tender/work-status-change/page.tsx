import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import ClientPage from "./ClientPage";

const WorkStatusChangePage = async () => {
  const gpProfileId = await getActiveGpProfileId();
  const workList = await db.worksDetail.findMany({
    where: withGpScope(
      {
        tenderStatus: {
          not: "Cancelled",
        },
      },
      gpProfileId,
    ),
    include: {
      nitDetails: true,
      ApprovedActionPlanDetails: true,
    },
  });

  return <ClientPage workList={workList} />;
};

export default WorkStatusChangePage;
