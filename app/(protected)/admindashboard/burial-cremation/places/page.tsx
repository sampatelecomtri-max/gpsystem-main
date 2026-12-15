import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getCurrentBurialCremationContext,
  getDisposalPlaces,
} from "@/action/burial-cremation";
import {
  DisposalPlaceMasterManager,
  type DisposalPlaceRecord,
} from "@/components/burial-cremation/DisposalPlaceMasterManager";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Samsan & Kabarsthan Master | Burial & Cremation Management",
};

export default async function AdminDisposalPlacesPage() {
  const [ctxRes, placesRes] = await Promise.all([
    getCurrentBurialCremationContext(),
    getDisposalPlaces(),
  ]);

  if (!ctxRes.success || !ctxRes.data) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Unauthorized access.
      </div>
    );
  }

  const places = (placesRes.data || []) as DisposalPlaceRecord[];

  return (
    <div className="space-y-4">
      <Button variant="outline" size="sm" asChild>
        <Link href="/admindashboard/burial-cremation">
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Burial &amp; Cremation
          Dashboard
        </Link>
      </Button>

      <DisposalPlaceMasterManager
        initialPlaces={places}
        canManage={ctxRes.data.permissions.canManageMasters}
      />
    </div>
  );
}
