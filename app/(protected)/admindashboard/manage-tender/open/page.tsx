import { db } from "@/lib/db";
import { formatDateTime } from "@/utils/utils";
import { getActiveGPProfile, getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export const dynamic = "force-dynamic";

const page = async () => {
  const today = new Date();
  const activeGpId = await getActiveGpProfileId();
  const gpInfo = await getActiveGPProfile(activeGpId);

  const maturetender = await db.nitDetails.findMany({
    where: withGpScope(
      {
        technicalBidOpeningDate: {
          lt: today, // Filter records where technicalBidOpeningDate is before today
        },
        WorksDetail: {
          some: {
            tenderStatus: "published", // Only show nitDetails if there is a related WorksDetail with tenderStatus "published"
          },
        },
      },
      activeGpId
    ),
    include: {
      WorksDetail: true, // Include the related WorksDetail records
    },
  });

  return (
    <div>
      <pre>{JSON.stringify(maturetender, null, 2)}</pre>

      <div>
        {maturetender.map((item) => (
          <div key={item.id}>
            <div>
              {item.memoNumber}/{gpInfo.gpcode}/{item.memoDate.getFullYear()}
            </div>
            <div>{formatDateTime(item.memoDate).dateOnly}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default page;
