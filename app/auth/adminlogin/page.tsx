import LoginFormadmin from "@/components/auth/LoginFormadmin";
import { getActiveGPProfile, getAllActiveGPProfiles } from "@/lib/gp-context";
import React from "react";

export const dynamic = "force-dynamic";

const LoginPage = async () => {
  const [activeGp, gpProfiles] = await Promise.all([
    getActiveGPProfile(),
    getAllActiveGPProfiles(),
  ]);
  const initialGp = gpProfiles.length > 0 && activeGp.id ? activeGp : null;
  return <LoginFormadmin initialGp={initialGp} gpProfiles={gpProfiles} />;
};

export default LoginPage;
