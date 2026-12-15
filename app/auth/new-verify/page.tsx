import VerifyForm from "@/components/auth/VerifyForm";
import { getActiveGPProfile } from "@/lib/gp-context";
import React from "react";

export const dynamic = "force-dynamic";

const NewVeriyfPage = async () => {
  const activeGp = await getActiveGPProfile();
  return (
    <div>
      <VerifyForm gpShortName={activeGp.gpnameinshort} />
    </div>
  );
};

export default NewVeriyfPage;
