import VendorDetailsForm from "@/components/form/vendor-details-form";
import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MergeVendorDialog } from "../view/_components/merge-vendor-dialog";

export const metadata: Metadata = {
  title: "Add New Vendor",
  description: "Add a new vendor to the system",
};

export default function VendorAddPage() {
  return (
    <div className="container mx-auto py-10 space-y-6">
      <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild className="gap-2">
          <Link href="/admindashboard/manage-vendor/view">
            <ArrowLeft className="h-4 w-4" />
            Vendor Directory
          </Link>
        </Button>
        <MergeVendorDialog />
      </div>

      <VendorDetailsForm />
    </div>
  );
}
