import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { TaxTable } from "./tax-table";

async function getData() {
  const gpProfileId = await getActiveGpProfileId();
  return await db.incomeTaxRegister.findMany({
    where: withGpScope({}, gpProfileId),
    orderBy: { createdAt: "desc" },
    include: {
      PaymentDetails: {
        include: {
          WorksDetail: {
            include: {
              ApprovedActionPlanDetails: true,
              nitDetails: true,
              AwardofContract: {
                include: {
                  workorderdetails: {
                    include: {
                      Bidagency: {
                        include: {
                          agencydetails: true
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  });
}

export default async function IncomeTaxPage() {
  const data = await getData();
  return (
    <div className="container mx-auto p-6">
      <TaxTable data={data} />
    </div>
  );
}
