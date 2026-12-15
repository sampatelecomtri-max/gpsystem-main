"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  GitMerge,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  getOtherGpVendorsForMerge,
  mergeVendorsFromOtherGp,
  type MergeableVendorItem,
  type SourceGpOption,
  type VendorConflictMode,
} from "@/action/vendor-merge";
import { Badge } from "@/components/ui/badge";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

interface MergeVendorDialogProps {
  buttonVariant?: ButtonProps["variant"];
  buttonClassName?: string;
  buttonLabel?: string;
}

const ALL_GPS_VALUE = "__ALL__";
const UNASSIGNED_GP_VALUE = "__UNASSIGNED__";

export function MergeVendorDialog({
  buttonVariant = "outline",
  buttonClassName,
  buttonLabel = "Merge from Other GP",
}: MergeVendorDialogProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMerging, startMerging] = useTransition();

  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeGp, setActiveGp] = useState<{
    id: string;
    gpname: string;
    gpcode: string;
  } | null>(null);
  const [sourceGps, setSourceGps] = useState<SourceGpOption[]>([]);
  const [vendors, setVendors] = useState<MergeableVendorItem[]>([]);

  const [selectedGp, setSelectedGp] = useState<string>(ALL_GPS_VALUE);
  const [searchQuery, setSearchQuery] = useState("");
  const [conflictMode, setConflictMode] =
    useState<VendorConflictMode>("merge_missing");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const loadOtherGpVendors = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await getOtherGpVendorsForMerge();
      if (!res.success) {
        setLoadError(res.error || "Failed to load vendors from other GPs.");
        setSourceGps([]);
        setVendors([]);
        setActiveGp(res.activeGp ?? null);
      } else {
        setActiveGp(res.activeGp ?? null);
        setSourceGps(res.sourceGps);
        setVendors(res.vendors);
      }
    } catch {
      setLoadError("Unexpected error while loading vendors from other GPs.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setSelectedIds(new Set());
      setSelectedGp(ALL_GPS_VALUE);
      setSearchQuery("");
      loadOtherGpVendors();
    }
  }, [open]);

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return vendors.filter((vendor) => {
      if (selectedGp !== ALL_GPS_VALUE) {
        const vendorGpKey = vendor.sourceGpId ?? UNASSIGNED_GP_VALUE;
        if (vendorGpKey !== selectedGp) return false;
      }

      if (!q) return true;

      return [
        vendor.name,
        vendor.proprietorName,
        vendor.pan,
        vendor.gst,
        vendor.tin,
        vendor.mobileNumber,
        vendor.email,
        vendor.sourceGpName,
        vendor.sourceGpCode,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q));
    });
  }, [vendors, selectedGp, searchQuery]);

  const allFilteredSelected =
    filteredVendors.length > 0 &&
    filteredVendors.every((v) => selectedIds.has(v.id));

  const newCount = filteredVendors.filter((v) => !v.existingMatchId).length;
  const matchCount = filteredVendors.length - newCount;

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const vendor of filteredVendors) {
          next.delete(vendor.id);
        }
      } else {
        for (const vendor of filteredVendors) {
          next.add(vendor.id);
        }
      }
      return next;
    });
  };

  const toggleVendor = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleMerge = () => {
    if (selectedIds.size === 0) return;

    startMerging(async () => {
      const result = await mergeVendorsFromOtherGp({
        vendorIds: Array.from(selectedIds),
        conflictMode,
      });

      if (!result.success) {
        toast({
          title: "Merge Failed",
          description: result.error || "Could not merge selected vendors.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Vendors Merged",
        description: result.message || "Selected vendors merged successfully.",
      });
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={buttonVariant} className={`gap-2 rounded-lg ${buttonClassName ?? ""}`}>
          <GitMerge className="h-4 w-4" />
          {buttonLabel}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <GitMerge className="h-5 w-5 text-primary" />
            Merge Vendors from Other Gram Panchayat
          </DialogTitle>
          <DialogDescription>
            {activeGp
              ? `Select vendors registered in other Gram Panchayats to import or merge into ${activeGp.gpname} (${activeGp.gpcode}).`
              : "Import or merge registered vendors from another Gram Panchayat into the current GP."}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm">Loading vendors from other Gram Panchayats...</p>
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <p className="text-sm font-medium text-destructive">{loadError}</p>
            <Button variant="outline" size="sm" onClick={loadOtherGpVendors} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-4 min-h-0 flex-1">
            {/* Filters & Conflict Mode */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Source Gram Panchayat</Label>
                <Select value={selectedGp} onValueChange={setSelectedGp}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Other GPs" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_GPS_VALUE}>
                      All Other GPs ({vendors.length})
                    </SelectItem>
                    {sourceGps.map((gp) => (
                      <SelectItem key={gp.id} value={gp.id}>
                        {gp.gpname} ({gp.gpcode}) — {gp.vendorCount}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Search Vendors</Label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Name, PAN, GST, mobile, GP..."
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">If Vendor Already Exists</Label>
                <Select
                  value={conflictMode}
                  onValueChange={(v) => setConflictMode(v as VendorConflictMode)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="merge_missing">
                      Merge missing fields (Recommended)
                    </SelectItem>
                    <SelectItem value="overwrite">
                      Overwrite with source details
                    </SelectItem>
                    <SelectItem value="skip">
                      Skip existing vendors
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="select-all-other-gp-vendors"
                  checked={allFilteredSelected}
                  onCheckedChange={toggleSelectAllFiltered}
                  disabled={filteredVendors.length === 0}
                />
                <Label
                  htmlFor="select-all-other-gp-vendors"
                  className="cursor-pointer font-medium text-xs"
                >
                  Select all shown ({filteredVendors.length})
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">
                  {newCount} New
                </Badge>
                <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                  {matchCount} Existing Match
                </Badge>
              </div>
            </div>

            {/* Vendor List */}
            {filteredVendors.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center border rounded-lg">
                <Building2 className="h-9 w-9 text-muted-foreground mb-2" />
                <p className="text-sm font-medium">No vendors found from other Gram Panchayats</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Try clearing your search filter or choosing another source GP.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[340px] rounded-lg border">
                <div className="divide-y">
                  {filteredVendors.map((vendor) => {
                    const isSelected = selectedIds.has(vendor.id);
                    return (
                      <label
                        key={vendor.id}
                        className={`flex items-start gap-3 p-3 cursor-pointer transition-colors hover:bg-muted/50 ${
                          isSelected ? "bg-primary/5" : ""
                        }`}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleVendor(vendor.id)}
                          className="mt-1"
                        />

                        <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
                          <div className="md:col-span-5 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-sm truncate">
                                {vendor.name}
                              </span>
                              <Badge
                                variant="secondary"
                                className={`text-[10px] px-1.5 py-0 ${
                                  vendor.agencyType === "FARM"
                                    ? "bg-green-100 text-green-700"
                                    : "bg-orange-100 text-orange-700"
                                }`}
                              >
                                {vendor.agencyType === "FARM" ? "Farm" : "Individual"}
                              </Badge>
                            </div>
                            {vendor.agencyType === "FARM" && vendor.proprietorName && (
                              <p className="text-xs text-muted-foreground">
                                Proprietor: {vendor.proprietorName}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground truncate">
                              {vendor.contactDetails}
                            </p>
                          </div>

                          <div className="md:col-span-3 space-y-1 text-xs">
                            <Badge variant="outline" className="font-normal">
                              {vendor.sourceGpName}
                              {vendor.sourceGpCode ? ` (${vendor.sourceGpCode})` : ""}
                            </Badge>
                            <div className="text-muted-foreground">
                              {vendor.mobileNumber || vendor.email ? (
                                <>
                                  {vendor.mobileNumber && <div>{vendor.mobileNumber}</div>}
                                  {vendor.email && <div className="truncate">{vendor.email}</div>}
                                </>
                              ) : (
                                <span>No contact info</span>
                              )}
                            </div>
                          </div>

                          <div className="md:col-span-2 text-xs text-muted-foreground space-y-0.5">
                            <div>PAN: {vendor.pan || "N/A"}</div>
                            <div>GST: {vendor.gst || "N/A"}</div>
                            {vendor.tin && <div>TIN: {vendor.tin}</div>}
                          </div>

                          <div className="md:col-span-2 flex md:justify-end">
                            {vendor.existingMatchId ? (
                              <Badge
                                variant="secondary"
                                className="bg-amber-100 text-amber-800 text-[11px] gap-1"
                              >
                                Exists ({vendor.matchReason})
                              </Badge>
                            ) : (
                              <Badge
                                variant="secondary"
                                className="bg-emerald-100 text-emerald-700 text-[11px] gap-1"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                New
                              </Badge>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </div>
        )}

        <DialogFooter className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t">
          <span className="text-xs text-muted-foreground">
            {selectedIds.size} vendor{selectedIds.size === 1 ? "" : "s"} selected
          </span>
          <div className="flex items-center gap-2 justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={isMerging}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleMerge}
              disabled={isLoading || isMerging || selectedIds.size === 0}
              className="gap-2"
            >
              {isMerging ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Merging...
                </>
              ) : (
                <>
                  <GitMerge className="h-4 w-4" />
                  Merge Selected ({selectedIds.size})
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
