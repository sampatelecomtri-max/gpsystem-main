"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useActiveGP } from "@/lib/hooks/use-active-gp";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  AlertCircle,
  ExternalLink,
  FileText,
  Flame,
  Landmark,
  Loader2,
  Save,
  Trash2,
  UploadCloud,
  UserPlus,
} from "lucide-react";
import {
  DeceasedRegistrationSchema,
  type DeceasedRegistrationFormData,
  type SupportingDocumentItem,
} from "@/schema/burial-cremation";
import {
  createDeceasedRegistration,
  updateDeceasedRegistration,
} from "@/action/burial-cremation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DisposalPlaceRecord } from "./DisposalPlaceMasterManager";

export interface ExistingDeceasedRegistration {
  id: string;
  registrationNo: string;
  deceasedName: string;
  fatherOrHusbandName: string;
  motherName?: string | null;
  gender: "MALE" | "FEMALE" | "OTHER";
  ageAtDeath: number;
  ageUnit: string;
  dateOfDeath: Date | string;
  timeOfDeath?: string | null;
  permanentAddress: string;
  village: string;
  postOffice: string;
  policeStation: string;
  district: string;
  state: string;
  aadhaarNumber?: string | null;
  informantName: string;
  relationshipWithDeceased: string;
  applicantMobile: string;
  placeType: "CREMATION" | "BURIAL";
  disposalPlaceId: string;
  dateOfDisposal: Date | string;
  remarks?: string | null;
  supportingDocuments?: SupportingDocumentItem[] | unknown;
  status: string;
}

interface DeceasedRegistrationFormProps {
  activePlaces: DisposalPlaceRecord[];
  baseDashboardPath: string;
  existingRecord?: ExistingDeceasedRegistration | null;
}

function toInputDate(d?: Date | string | null): string {
  if (!d) return "";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "";
  return format(parsed, "yyyy-MM-dd");
}

export function DeceasedRegistrationForm({
  activePlaces,
  baseDashboardPath,
  existingRecord,
}: DeceasedRegistrationFormProps) {
  const router = useRouter();
  const { gpInfo } = useActiveGP();
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docLabel, setDocLabel] = useState("Doctor / Hospital / Panchayat Note");

  const initialDocs: SupportingDocumentItem[] = Array.isArray(
    existingRecord?.supportingDocuments
  )
    ? (existingRecord.supportingDocuments as SupportingDocumentItem[])
    : [];

  const [documents, setDocuments] =
    useState<SupportingDocumentItem[]>(initialDocs);

  const form = useForm<DeceasedRegistrationFormData>({
    resolver: zodResolver(DeceasedRegistrationSchema),
    defaultValues: existingRecord
      ? {
          deceasedName: existingRecord.deceasedName,
          fatherOrHusbandName: existingRecord.fatherOrHusbandName,
          motherName: existingRecord.motherName || "",
          gender: existingRecord.gender,
          ageAtDeath: existingRecord.ageAtDeath,
          ageUnit:
            (existingRecord.ageUnit as "YEARS" | "MONTHS" | "DAYS") || "YEARS",
          dateOfDeath: toInputDate(existingRecord.dateOfDeath) as unknown as Date,
          timeOfDeath: existingRecord.timeOfDeath || "",
          permanentAddress: existingRecord.permanentAddress,
          village: existingRecord.village,
          postOffice: existingRecord.postOffice || gpInfo.postOffice || "",
          policeStation: existingRecord.policeStation || gpInfo.policeStation || "",
          district: existingRecord.district || gpInfo.district || "",
          state: existingRecord.state || gpInfo.state || "West Bengal",
          aadhaarNumber: "",
          informantName: existingRecord.informantName,
          relationshipWithDeceased: existingRecord.relationshipWithDeceased,
          applicantMobile: existingRecord.applicantMobile,
          placeType: existingRecord.placeType,
          disposalPlaceId: existingRecord.disposalPlaceId,
          dateOfDisposal: toInputDate(
            existingRecord.dateOfDisposal
          ) as unknown as Date,
          remarks: existingRecord.remarks || "",
          supportingDocuments: initialDocs,
        }
      : {
          deceasedName: "",
          fatherOrHusbandName: "",
          motherName: "",
          gender: "MALE",
          ageAtDeath: 60,
          ageUnit: "YEARS",
          dateOfDeath: toInputDate(new Date()) as unknown as Date,
          timeOfDeath: "",
          permanentAddress: "",
          village: "",
          postOffice: gpInfo.postOffice || "",
          policeStation: gpInfo.policeStation || "",
          district: gpInfo.district || "",
          state: gpInfo.state || "West Bengal",
          aadhaarNumber: "",
          informantName: "",
          relationshipWithDeceased: "",
          applicantMobile: "",
          placeType: "CREMATION",
          disposalPlaceId: "",
          dateOfDisposal: toInputDate(new Date()) as unknown as Date,
          remarks: "",
          supportingDocuments: [],
        },
  });

  const selectedPlaceType = form.watch("placeType");

  useEffect(() => {
    if (!existingRecord) {
      if (!form.getValues("postOffice") && gpInfo.postOffice) {
        form.setValue("postOffice", gpInfo.postOffice);
      }
      if (!form.getValues("policeStation") && gpInfo.policeStation) {
        form.setValue("policeStation", gpInfo.policeStation);
      }
      if (!form.getValues("district") && gpInfo.district) {
        form.setValue("district", gpInfo.district);
      }
      if (!form.getValues("state") && gpInfo.state) {
        form.setValue("state", gpInfo.state);
      }
    }
  }, [existingRecord, gpInfo, form]);
  const expectedMasterType =
    selectedPlaceType === "CREMATION" ? "SAMSAN" : "KABARSTHAN";

  const filteredPlaces = useMemo(() => {
    return activePlaces.filter((p) => p.placeType === expectedMasterType);
  }, [activePlaces, expectedMasterType]);

  const handlePlaceTypeChange = (val: "CREMATION" | "BURIAL") => {
    form.setValue("placeType", val);
    // Clear selected disposal place if its type no longer matches
    const currentId = form.getValues("disposalPlaceId");
    const currentPlace = activePlaces.find((p) => p.id === currentId);
    const targetMaster = val === "CREMATION" ? "SAMSAN" : "KABARSTHAN";
    if (currentPlace && currentPlace.placeType !== targetMaster) {
      form.setValue("disposalPlaceId", "");
    }
  };

  const handleDisposalPlaceSelect = (placeId: string) => {
    form.setValue("disposalPlaceId", placeId, { shouldValidate: true });
    const place = activePlaces.find((p) => p.id === placeId);
    if (place) {
      form.setValue(
        "placeType",
        place.placeType === "SAMSAN" ? "CREMATION" : "BURIAL"
      );
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("documentName", docLabel.trim() || file.name);

      const res = await fetch("/api/burial-cremation/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json.message || "Failed to upload document");
        return;
      }

      const nextDocs = [...documents, json.data as SupportingDocumentItem];
      setDocuments(nextDocs);
      form.setValue("supportingDocuments", nextDocs);
      toast.success("Supporting document uploaded");
    } catch (err) {
      console.error(err);
      toast.error("Error uploading file");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeDocument = (idx: number) => {
    const nextDocs = documents.filter((_, i) => i !== idx);
    setDocuments(nextDocs);
    form.setValue("supportingDocuments", nextDocs);
  };

  const onSubmit = async (values: DeceasedRegistrationFormData) => {
    setSubmitting(true);
    try {
      const payload: DeceasedRegistrationFormData = {
        ...values,
        supportingDocuments: documents,
      };
      const res = existingRecord
        ? await updateDeceasedRegistration(existingRecord.id, payload)
        : await createDeceasedRegistration(payload);

      if (!res.success) {
        toast.error(res.message);
        return;
      }

      toast.success(res.message);
      router.push(baseDashboardPath);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      {/* Statutory Disclaimer */}
      <Alert className="border-amber-300 bg-amber-50/70">
        <AlertCircle className="h-4 w-4 text-amber-700" />
        <AlertTitle className="text-amber-900 font-semibold">
          Separate from Statutory Birth &amp; Death Registration
        </AlertTitle>
        <AlertDescription className="text-amber-800 text-xs sm:text-sm">
          This module records Samsan / Kabarsthan disposal and issues Burial or
          Cremation Certificates only. It does not replace official Death
          Registration under the RBD Act, 1969.
        </AlertDescription>
      </Alert>

      {/* Registration No Banner */}
      <Card className="border-l-4 border-l-orange-600">
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <UserPlus className="w-5 h-5 text-orange-600" />
            <div>
              <p className="text-xs uppercase font-semibold text-muted-foreground">
                Registration Number
              </p>
              <p className="font-mono font-bold text-base">
                {existingRecord?.registrationNo ||
                  "Auto-generated upon submission"}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-xs">
            Certificate Type Auto-Derived:{" "}
            {selectedPlaceType === "CREMATION"
              ? "CERTIFICATE OF CREMATION"
              : "CERTIFICATE OF BURIAL"}
          </Badge>
        </CardContent>
      </Card>

      {/* Section 1: Deceased Person Particulars */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">
            1. Deceased Person Particulars
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label>Deceased Person&apos;s Full Name *</Label>
            <Input
              {...form.register("deceasedName")}
              placeholder="Full name of deceased"
            />
            {form.formState.errors.deceasedName && (
              <p className="text-xs text-red-600">
                {form.formState.errors.deceasedName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Father&apos;s / Husband&apos;s Name *</Label>
            <Input
              {...form.register("fatherOrHusbandName")}
              placeholder="Father's or Husband's name"
            />
            {form.formState.errors.fatherOrHusbandName && (
              <p className="text-xs text-red-600">
                {form.formState.errors.fatherOrHusbandName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Mother&apos;s Name (Optional)</Label>
            <Input
              {...form.register("motherName")}
              placeholder="Mother's name"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Gender *</Label>
            <Select
              value={form.watch("gender")}
              onValueChange={(v) =>
                form.setValue("gender", v as "MALE" | "FEMALE" | "OTHER")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MALE">Male</SelectItem>
                <SelectItem value="FEMALE">Female</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Age at Death *</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                min={0}
                max={150}
                {...form.register("ageAtDeath")}
                className="w-24"
              />
              <Select
                value={form.watch("ageUnit")}
                onValueChange={(v) =>
                  form.setValue("ageUnit", v as "YEARS" | "MONTHS" | "DAYS")
                }
              >
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="YEARS">Years</SelectItem>
                  <SelectItem value="MONTHS">Months</SelectItem>
                  <SelectItem value="DAYS">Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.formState.errors.ageAtDeath && (
              <p className="text-xs text-red-600">
                {form.formState.errors.ageAtDeath.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Date of Death *</Label>
            <Input type="date" {...form.register("dateOfDeath")} />
            {form.formState.errors.dateOfDeath && (
              <p className="text-xs text-red-600">
                {form.formState.errors.dateOfDeath.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Time of Death (Optional)</Label>
            <Input
              type="time"
              {...form.register("timeOfDeath")}
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <Label>
              Aadhaar Number (Optional — Restricted Access, Masked in Lists &amp;
              Never Exposed Publicly)
            </Label>
            <Input
              maxLength={12}
              placeholder={
                existingRecord?.aadhaarNumber
                  ? `Stored (${existingRecord.aadhaarNumber}) — leave blank to keep`
                  : "12-digit Aadhaar number (optional)"
              }
              {...form.register("aadhaarNumber")}
            />
            {form.formState.errors.aadhaarNumber && (
              <p className="text-xs text-red-600">
                {form.formState.errors.aadhaarNumber.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section 2: Address Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">
            2. Permanent Address Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5 md:col-span-3">
            <Label>Permanent Address *</Label>
            <Textarea
              rows={2}
              {...form.register("permanentAddress")}
              placeholder="House / Para / Street / Locality"
            />
            {form.formState.errors.permanentAddress && (
              <p className="text-xs text-red-600">
                {form.formState.errors.permanentAddress.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Village *</Label>
            <Input {...form.register("village")} placeholder="Village name" />
            {form.formState.errors.village && (
              <p className="text-xs text-red-600">
                {form.formState.errors.village.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Post Office *</Label>
            <Input {...form.register("postOffice")} />
            {form.formState.errors.postOffice && (
              <p className="text-xs text-red-600">
                {form.formState.errors.postOffice.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Police Station *</Label>
            <Input {...form.register("policeStation")} />
            {form.formState.errors.policeStation && (
              <p className="text-xs text-red-600">
                {form.formState.errors.policeStation.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>District *</Label>
            <Input {...form.register("district")} />
            {form.formState.errors.district && (
              <p className="text-xs text-red-600">
                {form.formState.errors.district.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>State *</Label>
            <Input {...form.register("state")} />
            {form.formState.errors.state && (
              <p className="text-xs text-red-600">
                {form.formState.errors.state.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Section 3: Informant & Cremation / Burial Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">
            3. Informant &amp; Samsan / Kabarsthan Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label>Name of Informant / Applicant *</Label>
            <Input
              {...form.register("informantName")}
              placeholder="Informant full name"
            />
            {form.formState.errors.informantName && (
              <p className="text-xs text-red-600">
                {form.formState.errors.informantName.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Relationship with Deceased *</Label>
            <Input
              {...form.register("relationshipWithDeceased")}
              placeholder="e.g., Son, Daughter, Spouse"
            />
            {form.formState.errors.relationshipWithDeceased && (
              <p className="text-xs text-red-600">
                {form.formState.errors.relationshipWithDeceased.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Applicant Mobile Number *</Label>
            <Input
              maxLength={10}
              {...form.register("applicantMobile")}
              placeholder="10-digit mobile number"
            />
            {form.formState.errors.applicantMobile && (
              <p className="text-xs text-red-600">
                {form.formState.errors.applicantMobile.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Place Type (Determines Certificate Type) *</Label>
            <Select
              value={selectedPlaceType}
              onValueChange={(v) =>
                handlePlaceTypeChange(v as "CREMATION" | "BURIAL")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CREMATION">
                  Cremation — Samsan (শ্মশান)
                </SelectItem>
                <SelectItem value="BURIAL">
                  Burial — Kabarsthan (কবরস্থান)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>
              Active {selectedPlaceType === "CREMATION" ? "Samsan" : "Kabarsthan"}{" "}
              Name *
            </Label>
            <Select
              value={form.watch("disposalPlaceId")}
              onValueChange={handleDisposalPlaceSelect}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    filteredPlaces.length === 0
                      ? `No active ${selectedPlaceType === "CREMATION" ? "Samsan" : "Kabarsthan"} found`
                      : "Select active location"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {filteredPlaces.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <span className="flex items-center gap-1.5">
                      {p.placeType === "SAMSAN" ? (
                        <Flame className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Landmark className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      {p.placeName} ({p.villageOrMouza})
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.disposalPlaceId && (
              <p className="text-xs text-red-600">
                {form.formState.errors.disposalPlaceId.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>
              Date of{" "}
              {selectedPlaceType === "CREMATION" ? "Cremation" : "Burial"} *
            </Label>
            <Input type="date" {...form.register("dateOfDisposal")} />
            {form.formState.errors.dateOfDisposal && (
              <p className="text-xs text-red-600">
                {form.formState.errors.dateOfDisposal.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5 md:col-span-3">
            <Label>Remarks</Label>
            <Textarea
              rows={2}
              {...form.register("remarks")}
              placeholder="Optional remarks or verification notes"
            />
          </div>
        </CardContent>
      </Card>

      {/* Section 4: Supporting Documents */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-bold">
            4. Supporting Documents (PDF / Image up to 2 MB)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <Label>Document Label</Label>
              <Input
                value={docLabel}
                onChange={(e) => setDocLabel(e.target.value)}
                placeholder="e.g., Medical Certificate / ID Proof"
              />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <label className="flex-1 cursor-pointer">
                <div className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 hover:border-orange-500 rounded-lg px-4 py-2 text-sm text-muted-foreground hover:text-orange-700 transition-colors">
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Uploading document...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      Select PDF / JPG / PNG to upload
                    </>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileUpload}
                  disabled={uploading}
                />
              </label>
            </div>
          </div>

          {documents.length > 0 && (
            <div className="space-y-2">
              {documents.map((doc, idx) => (
                <div
                  key={`${doc.url}-${idx}`}
                  className="flex items-center justify-between border rounded-lg px-3 py-2 bg-muted/30"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <FileText className="w-4 h-4 text-orange-600" />
                    <span className="font-medium">{doc.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" asChild>
                      <a href={doc.url} target="_blank" rel="noreferrer">
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeDocument(idx)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Submit Bar */}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(baseDashboardPath)}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting || uploading}
          className="gap-2 bg-orange-600 hover:bg-orange-700 text-white"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {existingRecord
            ? "Update Registration"
            : "Submit Deceased Registration"}
        </Button>
      </div>
    </form>
  );
}
