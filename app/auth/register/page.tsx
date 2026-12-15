import React from "react";
import { getActiveGPProfile, getAllActiveGPProfiles } from "@/lib/gp-context";
import { RegisterPortalClient } from "./_components/RegisterPortalClient";

export const dynamic = "force-dynamic";

const RegisterPage = async () => {
  const [activeGp, gpProfiles] = await Promise.all([
    getActiveGPProfile(),
    getAllActiveGPProfiles(),
  ]);

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      {/* Left column - Form */}
      <div className="flex items-center justify-center p-6 lg:p-12 bg-gradient-to-br from-orange-50 to-white">
        <RegisterPortalClient initialGp={activeGp} gpProfiles={gpProfiles} />
      </div>

      {/* Right column - Visual */}
      <div className="hidden lg:block relative bg-gray-900">
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 to-gray-900/20" />
        <div className="absolute bottom-10 left-10 text-white">
          <blockquote className="space-y-2">
            <p className="text-lg">
              &ldquo;The best way to predict the future is to create it.&rdquo;
            </p>
            <footer className="text-sm">— Abraham Lincoln</footer>
          </blockquote>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
