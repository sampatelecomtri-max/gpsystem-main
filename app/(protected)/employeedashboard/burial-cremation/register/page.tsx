import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getActiveDisposalPlaces,
  getCurrentBurialCremationContext,
  getDeceasedRegistrationById,
} from "@/action/burial-cremation";
import {
  DeceasedRegistrationForm,
  type ExistingDeceasedRegistration,
} from "@/components/burial-cremation/DeceasedRegistrationForm";
import type { DisposalPlaceRecord } from "@/components/burial-cremation/DisposalPlaceMasterManager";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Deceased Person Registration | Staff Portal",
};

interface RegisterPageProps {
  searchParams: Promise<{ edit?: string }>;
}

export default async function StaffDeceasedRegisterPage({
  searchParams,
}: RegisterPageProps) {
  const { edit } = await searchParams;
  const [ctxRes, activePlacesRes, editRes] = await Promise.all([
    getCurrentBurialCremationContext(),
    getActiveDisposalPlaces(),
    edit ? getDeceasedRegistrationById(edit) : Promise.resolve(null),
  ]);

  if (!ctxRes.success || !ctxRes.data || !ctxRes.data.permissions.canRegister) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Your staff role is read-only (Viewer) and cannot create or edit
        registrations.
      </div>
    );
  }

  const activePlaces = (activePlacesRes.data || []) as DisposalPlaceRecord[];
  const existingRecord =
    editRes && editRes.success
      ? (editRes.data as ExistingDeceasedRegistration)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {existingRecord
              ? `Edit Registration (${existingRecord.registrationNo})`
              : "Deceased Person Registration"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Record deceased particulars and link to an active Samsan or
            Kabarsthan.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/employeedashboard/burial-cremation">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Dashboard
          </Link>
        </Button>
      </div>

      <DeceasedRegistrationForm
        activePlaces={activePlaces}
        baseDashboardPath="/employeedashboard/burial-cremation"
        existingRecord={existingRecord}
      />
    </div>
  );
}
