"use client";

import React, { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Building2,
  Edit2,
  Flame,
  Landmark,
  MapPin,
  Plus,
  Power,
  Search,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  DisposalPlaceSchema,
  type DisposalPlaceFormData,
} from "@/schema/burial-cremation";
import {
  createDisposalPlace,
  toggleDisposalPlaceStatus,
  updateDisposalPlace,
} from "@/action/burial-cremation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Label } from "@/components/ui/label";

export interface DisposalPlaceRecord {
  id: string;
  placeName: string;
  placeType: "SAMSAN" | "KABARSTHAN";
  villageOrMouza: string;
  gramSansad: string;
  address: string;
  landmark?: string | null;
  isActive: boolean;
  remarks?: string | null;
  _count?: { registrations: number };
}

interface DisposalPlaceMasterManagerProps {
  initialPlaces: DisposalPlaceRecord[];
  canManage: boolean;
}

export function DisposalPlaceMasterManager({
  initialPlaces,
  canManage,
}: DisposalPlaceMasterManagerProps) {
  const [places, setPlaces] = useState<DisposalPlaceRecord[]>(initialPlaces);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [villageFilter, setVillageFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<DisposalPlaceRecord | null>(
    null
  );
  const [toggleTarget, setToggleTarget] = useState<DisposalPlaceRecord | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<DisposalPlaceFormData>({
    resolver: zodResolver(DisposalPlaceSchema),
    defaultValues: {
      placeName: "",
      placeType: "SAMSAN",
      villageOrMouza: "",
      gramSansad: "",
      address: "",
      landmark: "",
      isActive: true,
      remarks: "",
    },
  });

  const uniqueVillages = useMemo(() => {
    const set = new Set(places.map((p) => p.villageOrMouza).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [places]);

  const filteredPlaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return places.filter((p) => {
      if (typeFilter !== "ALL" && p.placeType !== typeFilter) return false;
      if (villageFilter !== "ALL" && p.villageOrMouza !== villageFilter)
        return false;
      if (statusFilter === "ACTIVE" && !p.isActive) return false;
      if (statusFilter === "INACTIVE" && p.isActive) return false;
      if (q) {
        const hay = `${p.placeName} ${p.villageOrMouza} ${p.gramSansad} ${p.address} ${p.landmark || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [places, search, typeFilter, villageFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredPlaces.length / pageSize));
  const paginatedPlaces = filteredPlaces.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const openCreateModal = () => {
    setEditingPlace(null);
    form.reset({
      placeName: "",
      placeType: "SAMSAN",
      villageOrMouza: "",
      gramSansad: "",
      address: "",
      landmark: "",
      isActive: true,
      remarks: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (place: DisposalPlaceRecord) => {
    setEditingPlace(place);
    form.reset({
      placeName: place.placeName,
      placeType: place.placeType,
      villageOrMouza: place.villageOrMouza,
      gramSansad: place.gramSansad,
      address: place.address,
      landmark: place.landmark || "",
      isActive: place.isActive,
      remarks: place.remarks || "",
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: DisposalPlaceFormData) => {
    setSubmitting(true);
    try {
      const res = editingPlace
        ? await updateDisposalPlace(editingPlace.id, values)
        : await createDisposalPlace(values);

      if (!res.success) {
        toast.error(res.message);
        return;
      }

      const saved = res.data as DisposalPlaceRecord;
      if (editingPlace) {
        setPlaces((prev) =>
          prev.map((p) =>
            p.id === saved.id ? { ...saved, _count: p._count } : p
          )
        );
      } else {
        setPlaces((prev) => [{ ...saved, _count: { registrations: 0 } }, ...prev]);
      }

      toast.success(res.message);
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    setSubmitting(true);
    try {
      const res = await toggleDisposalPlaceStatus(toggleTarget.id);
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      const updated = res.data as DisposalPlaceRecord;
      setPlaces((prev) =>
        prev.map((p) =>
          p.id === updated.id ? { ...updated, _count: p._count } : p
        )
      );
      toast.success(res.message);
      setToggleTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-orange-600" />
            Samsan &amp; Kabarsthan Master Directory
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage authorized cremation grounds (শ্মশান) and burial grounds
            (কবরস্থান). Only active locations appear in registration dropdowns.
          </p>
        </div>
        {canManage && (
          <Button
            onClick={openCreateModal}
            className="gap-2 bg-orange-600 hover:bg-orange-700 text-white"
          >
            <Plus className="w-4 h-4" />
            Add Samsan / Kabarsthan
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            Search &amp; Filter Locations ({filteredPlaces.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                placeholder="Search place, sansad, landmark..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <Select
              value={typeFilter}
              onValueChange={(v) => {
                setTypeFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Place Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Place Types</SelectItem>
                <SelectItem value="SAMSAN">Samsan / Cremation (শ্মশান)</SelectItem>
                <SelectItem value="KABARSTHAN">
                  Kabarsthan / Burial (কবরস্থান)
                </SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={villageFilter}
              onValueChange={(v) => {
                setVillageFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Village / Mouza" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Villages / Mouzas</SelectItem>
                {uniqueVillages.map((v) => (
                  <SelectItem key={v} value={v}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active Only</SelectItem>
                <SelectItem value="INACTIVE">Inactive Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Master Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Place Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Village / Mouza</TableHead>
                <TableHead>Gram Sansad</TableHead>
                <TableHead>Address &amp; Landmark</TableHead>
                <TableHead className="text-center">Records</TableHead>
                <TableHead>Status</TableHead>
                {canManage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedPlaces.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={canManage ? 8 : 7}
                    className="text-center py-12 text-muted-foreground"
                  >
                    No Samsan or Kabarsthan records match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedPlaces.map((place) => (
                  <TableRow key={place.id}>
                    <TableCell className="font-semibold">
                      {place.placeName}
                      {place.remarks && (
                        <p className="text-xs font-normal text-muted-foreground mt-0.5 line-clamp-1">
                          {place.remarks}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      {place.placeType === "SAMSAN" ? (
                        <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 gap-1">
                          <Flame className="w-3 h-3" /> Samsan (শ্মশান)
                        </Badge>
                      ) : (
                        <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 gap-1">
                          <Landmark className="w-3 h-3" /> Kabarsthan (কবরস্থান)
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{place.villageOrMouza}</TableCell>
                    <TableCell>{place.gramSansad}</TableCell>
                    <TableCell className="max-w-xs">
                      <p className="text-sm">{place.address}</p>
                      {place.landmark && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" />{" "}
                          {place.landmark}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-center font-mono text-sm">
                      {place._count?.registrations ?? 0}
                    </TableCell>
                    <TableCell>
                      {place.isActive ? (
                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100 gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1">
                          <XCircle className="w-3 h-3" /> Inactive
                        </Badge>
                      )}
                    </TableCell>
                    {canManage && (
                      <TableCell className="text-right space-x-1 whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(place)}
                          className="h-8 px-2.5"
                        >
                          <Edit2 className="w-3.5 h-3.5 mr-1" /> Edit
                        </Button>
                        <Button
                          variant={place.isActive ? "outline" : "default"}
                          size="sm"
                          onClick={() => setToggleTarget(place)}
                          className="h-8 px-2.5"
                        >
                          <Power className="w-3.5 h-3.5 mr-1" />
                          {place.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Pagination */}
          {filteredPlaces.length > pageSize && (
            <div className="flex items-center justify-between px-4 py-3 border-t text-sm text-muted-foreground">
              <span>
                Page {page} of {totalPages} ({filteredPlaces.length} locations)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPlace
                ? "Edit Samsan / Kabarsthan"
                : "Add New Samsan / Kabarsthan"}
            </DialogTitle>
            <DialogDescription>
              Maintain master details for cremation and burial grounds under the
              Gram Panchayat. Duplicate entries in the same village are blocked.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Place Type *</Label>
              <Select
                value={form.watch("placeType")}
                onValueChange={(v) =>
                  form.setValue("placeType", v as "SAMSAN" | "KABARSTHAN")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SAMSAN">
                    Samsan / Cremation Ground (শ্মশান)
                  </SelectItem>
                  <SelectItem value="KABARSTHAN">
                    Kabarsthan / Burial Ground (কবরস্থান)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Place Name *</Label>
              <Input
                {...form.register("placeName")}
                placeholder="e.g., Public Samsan / Crematorium"
              />
              {form.formState.errors.placeName && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.placeName.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Village / Mouza *</Label>
                <Input
                  {...form.register("villageOrMouza")}
                  placeholder="e.g., Village / Mouza name"
                />
                {form.formState.errors.villageOrMouza && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.villageOrMouza.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Gram Sansad *</Label>
                <Input
                  {...form.register("gramSansad")}
                  placeholder="e.g., Sansad IV"
                />
                {form.formState.errors.gramSansad && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.gramSansad.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Address *</Label>
              <Textarea
                {...form.register("address")}
                rows={2}
                placeholder="Full location address"
              />
              {form.formState.errors.address && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.address.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Identification / Landmark</Label>
              <Input
                {...form.register("landmark")}
                placeholder="e.g., Near Jamuna River Ghat"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Remarks</Label>
              <Textarea
                {...form.register("remarks")}
                rows={2}
                placeholder="Optional administrative notes"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : editingPlace
                    ? "Update Location"
                    : "Save Location"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Activate / Deactivate Confirmation */}
      <AlertDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && setToggleTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggleTarget?.isActive
                ? "Deactivate Location?"
                : "Activate Location?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggleTarget?.isActive
                ? `Deactivating "${toggleTarget.placeName}" removes it from new deceased registration dropdowns. All historical registrations and issued certificates will remain intact.`
                : `Activating "${toggleTarget?.placeName}" makes it selectable for new deceased registrations.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmToggle} disabled={submitting}>
              {toggleTarget?.isActive ? "Deactivate" : "Activate"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
