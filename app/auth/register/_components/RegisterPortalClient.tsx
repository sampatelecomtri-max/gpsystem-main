"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import RegisterForm from "@/components/auth/RegisterForm";
import type { GPInfo } from "@/constants/gpinfor";

interface RegisterPortalClientProps {
  initialGp: GPInfo;
  gpProfiles: GPInfo[];
}

export function RegisterPortalClient({
  initialGp,
  gpProfiles,
}: RegisterPortalClientProps) {
  const [selectedGp, setSelectedGp] = useState<GPInfo | null>(initialGp);
  const displayGp = selectedGp || initialGp;

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 text-center">
        <Link href="/" className="inline-block">
          <Image
            src={selectedGp?.id && selectedGp.logoUrl ? selectedGp.logoUrl : "/logo.svg"}
            alt={selectedGp?.id ? `${selectedGp.gpname} Logo` : "Gram Panchayat Portal Logo"}
            width={120}
            height={40}
            className="mx-auto"
          />
        </Link>
        <h1 className="mt-6 text-3xl font-bold text-gray-900">
          Create your account
        </h1>
        <p className="mt-2 text-sm font-medium text-orange-700">
          {selectedGp?.id ? selectedGp.gpname : "Register Gram Panchayat Portal"}
        </p>
        <p className="mt-1 text-gray-600">
          Select your Gram Panchayat name or enter a new GP to register &amp; sign in
        </p>
      </div>
      <RegisterForm
        gpProfiles={gpProfiles}
        defaultGpId={initialGp.id}
        onGpSelected={setSelectedGp}
      />
    </div>
  );
}
