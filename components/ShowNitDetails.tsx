
import React from "react";
import { Badge } from "./ui/badge";
import { formatDate } from "@/utils/utils";
import { resolveGPInfo, type GPInfo } from "@/constants/gpinfor";

interface ShowNitDetailsProps {
  nitdetails: number | string;
  memoDate: Date;
  workslno: number | string;
  gpProfile?: Partial<GPInfo> | null;
}

export const ShowNitDetails = ({
  nitdetails,
  memoDate,
  workslno,
  gpProfile,
}: ShowNitDetailsProps) => {
  const gpInfo = resolveGPInfo(gpProfile);
  return (
    <div className="flex items-center gap-1">
      <div>
        <p className="font-semibold text-primary">
          {`${nitdetails}/${gpInfo.gpcode}/${new Date(memoDate).getFullYear()}`}
        </p>
        <p>Date: {formatDate(new Date(memoDate))}</p>
      </div>

      <Badge variant="outline" className="mt-1">
        Work No {workslno}
      </Badge>
    </div>
  );
};

export const ShowWorkOrder = () => {
  return <div>Work Order</div>;
};
