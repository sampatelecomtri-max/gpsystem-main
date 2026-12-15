import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import WorkOrderClient from "./WorkOrderClient";

export default async function WorkOrdersPage() {
  const gpProfileId = await getActiveGpProfileId();
  const complaints = await db.streetLightComplaint.findMany({
    where: withGpScope({ status: "ENQUIRY_COMPLETED" }, gpProfileId),
    include: {
      streetLight: {
        select: {
          lightId: true,
          landmark: true,
          mouza: { select: { mouzaName: true } },
        },
      },
      assignedStaff: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const agencies = await db.agencyDetails.findMany({
    where: withGpScope({ agencyCategory: "ELECTRIC" }, gpProfileId),
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  // Convert complaints to plain objects if they contain Dates to pass them to Client Component
  const formattedComplaints = complaints.map(c => ({
    id: c.id,
    complaintNo: c.complaintNo,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    assignedStaff: c.assignedStaff,
    streetLight: {
      lightId: c.streetLight.lightId,
      landmark: c.streetLight.landmark,
      mouza: c.streetLight.mouza,
    }
  }));

  return (
    <WorkOrderClient 
      initialComplaints={formattedComplaints}
      agencies={agencies}
    />
  );
}
