import ErrorWrapper from "@/components/auth/ErrorWrapper";
import { getActiveGPProfile } from "@/lib/gp-context";
import React from "react";

export const dynamic = "force-dynamic";

const ErrorPage = async () => {
  const activeGp = await getActiveGPProfile();
  return (
    <div>
      <ErrorWrapper gpShortName={activeGp.gpnameinshort} />
    </div>
  );
};

export default ErrorPage;
