"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, CheckCircle2, Edit2, Eye, EyeOff, Plus, Power, Search, Shield } from "lucide-react";
import {
  gpCreateWithAdminSchema,
  type GPProfileCreateInput,
} from "@/schema/gp-profile";
import {
  createGPProfile,
  switchActiveGPProfile,
  updateGPProfile,
} from "@/action/gp-profile";
import { invalidateActiveGPCache } from "@/lib/hooks/use-active-gp";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/use-toast";

export interface GPAdminSummary {
  id: string;
  name: string | null;
  email: string | null;
}

export interface GPProfileRow {
  id: string;
  gpname: string;
  gpaddress: string;
  nameinprodhan: string;
  gpcode: string;
  gpnameinshort: string;
  blockname: string;
  gpshortname: string;
  prodhanMessage?: string | null;
  slug?: string | null;
  lgdCode?: string | null;
  district?: string | null;
  state?: string | null;
  pincode?: string | null;
  postOffice?: string | null;
  policeStation?: string | null;
  subDivision?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  isActive: boolean;
  adminUsers?: GPAdminSummary[];
}

interface GPManagerClientProps {
  initialProfiles: GPProfileRow[];
  activeGpId: string | null;
}

const emptyDefaults: GPProfileCreateInput = {
  gpname: "",
  gpaddress: "",
  nameinprodhan: "",
  gpcode: "",
  gpnameinshort: "",
  blockname: "",
  gpshortname: "",
  prodhanMessage: "",
  slug: "",
  lgdCode: "",
  district: "",
  state: "West Bengal",
  pincode: "",
  postOffice: "",
  policeStation: "",
  subDivision: "",
  phone: "",
  email: "",
  website: "",
  logoUrl: "",
  logoKey: "",
  isActive: true,
  createAdminAccount: true,
  adminName: "",
  adminEmail: "",
  adminPassword: "",
  adminMobileNumber: "",
};

export function GPManagerClient({
  initialProfiles,
  activeGpId: initialActiveGpId,
}: GPManagerClientProps) {
  const router = useRouter();
  const [profiles, setProfiles] = useState<GPProfileRow[]>(initialProfiles);
  const [activeGpId, setActiveGpId] = useState<string | null>(initialActiveGpId);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<GPProfileRow | null>(null);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<GPProfileCreateInput>({
    resolver: zodResolver(gpCreateWithAdminSchema),
    defaultValues: emptyDefaults,
  });

  const createAdminEnabled = form.watch("createAdminAccount");

  const openCreateDialog = () => {
    setEditingProfile(null);
    setShowAdminPassword(false);
    form.reset(emptyDefaults);
    setDialogOpen(true);
  };

  const openEditDialog = (profile: GPProfileRow) => {
    setEditingProfile(profile);
    setShowAdminPassword(false);
    form.reset({
      gpname: profile.gpname,
      gpaddress: profile.gpaddress,
      nameinprodhan: profile.nameinprodhan,
      gpcode: profile.gpcode,
      gpnameinshort: profile.gpnameinshort,
      blockname: profile.blockname,
      gpshortname: profile.gpshortname,
      prodhanMessage: profile.prodhanMessage || "",
      slug: profile.slug || "",
      lgdCode: profile.lgdCode || "",
      district: profile.district || "",
      state: profile.state || "West Bengal",
      pincode: profile.pincode || "",
      postOffice: profile.postOffice || "",
      policeStation: profile.policeStation || "",
      subDivision: profile.subDivision || "",
      phone: profile.phone || "",
      email: profile.email || "",
      website: profile.website || "",
      logoUrl: "",
      logoKey: "",
      isActive: profile.isActive,
      createAdminAccount: false,
      adminName: "",
      adminEmail: "",
      adminPassword: "",
      adminMobileNumber: "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = (values: GPProfileCreateInput) => {
    startTransition(async () => {
      if (editingProfile) {
        const {
          createAdminAccount: _ca,
          adminName: _an,
          adminEmail: _ae,
          adminPassword: _ap,
          adminMobileNumber: _am,
          ...gpUpdateValues
        } = values;
        const res = await updateGPProfile({
          id: editingProfile.id,
          ...gpUpdateValues,
        });
        if (res.success && res.data) {
          setProfiles((prev) =>
            prev.map((p) =>
              p.id === editingProfile.id
                ? { ...(res.data as GPProfileRow), adminUsers: p.adminUsers }
                : p
            )
          );
          invalidateActiveGPCache();
          toast({ title: "Updated", description: res.message || "Gram Panchayat updated." });
          setDialogOpen(false);
          router.refresh();
        } else {
          toast({
            title: "Error",
            description: res.message || "Failed to update Gram Panchayat",
            variant: "destructive",
          });
        }
      } else {
        const res = await createGPProfile(values);
        if (res.success && res.data) {
          const createdRow: GPProfileRow = {
            ...(res.data as GPProfileRow),
            adminUsers: res.adminUser ? [res.adminUser] : [],
          };
          setProfiles((prev) => [...prev, createdRow]);
          invalidateActiveGPCache();
          toast({
            title: "Created",
            description:
              res.message ||
              "Gram Panchayat created. Admin can sign in at /auth/adminlogin.",
          });
          setDialogOpen(false);
          router.refresh();
        } else {
          toast({
            title: "Error",
            description: res.message || "Failed to create Gram Panchayat",
            variant: "destructive",
          });
        }
      }
    });
  };

  const handleSwitch = (gpId: string) => {
    startTransition(async () => {
      const res = await switchActiveGPProfile(gpId);
      if (res.success) {
        setActiveGpId(gpId);
        invalidateActiveGPCache();
        toast({ title: "Switched Active GP", description: res.message });
        router.refresh();
      } else {
        toast({
          title: "Switch Failed",
          description: res.message || "Could not switch Gram Panchayat",
          variant: "destructive",
        });
      }
    });
  };

  const handleToggleActive = (profile: GPProfileRow) => {
    startTransition(async () => {
      const res = await updateGPProfile({
        id: profile.id,
        isActive: !profile.isActive,
      });
      if (res.success && res.data) {
        setProfiles((prev) =>
          prev.map((p) => (p.id === profile.id ? (res.data as GPProfileRow) : p))
        );
        invalidateActiveGPCache();
        toast({
          title: profile.isActive ? "GP Deactivated" : "GP Activated",
          description: `${profile.gpname} is now ${!profile.isActive ? "active" : "inactive"}.`,
        });
        router.refresh();
      } else {
        toast({
          title: "Error",
          description: res.message || "Failed to update status",
          variant: "destructive",
        });
      }
    });
  };

  const filtered = profiles.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.gpname.toLowerCase().includes(q) ||
      p.gpcode.toLowerCase().includes(q) ||
      p.blockname.toLowerCase().includes(q) ||
      (p.district || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            Manage Gram Panchayats
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create, configure, and switch between multi-tenant Gram Panchayat profiles.
          </p>
        </div>

        <Button onClick={openCreateDialog} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Gram Panchayat
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by GP name, code, block, or district..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((gp) => {
          const isCurrent = gp.id === activeGpId;
          return (
            <Card
              key={gp.id}
              className={
                isCurrent ? "border-primary ring-1 ring-primary/30 shadow-sm" : ""
              }
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{gp.gpname}</CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      Code: <span className="font-mono font-semibold">{gp.gpcode}</span>{" "}
                      &bull; {gp.blockname}
                      {gp.district ? `, ${gp.district}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {isCurrent && (
                      <Badge className="text-[10px]">Active Context</Badge>
                    )}
                    <Badge
                      variant={gp.isActive ? "secondary" : "destructive"}
                      className="text-[10px]"
                    >
                      {gp.isActive ? "Enabled" : "Inactive"}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-muted-foreground">
                <p className="line-clamp-2">{gp.gpaddress}</p>
                <div className="grid grid-cols-2 gap-1 text-[11px]">
                  <span>Prodhan/Office: {gp.nameinprodhan}</span>
                  <span>Short: {gp.gpshortname}</span>
                  {gp.postOffice && <span>PO: {gp.postOffice}</span>}
                  {gp.policeStation && <span>PS: {gp.policeStation}</span>}
                </div>
                {gp.adminUsers && gp.adminUsers.length > 0 && (
                  <div className="rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-foreground">
                    <span className="font-semibold">GP Admin: </span>
                    {gp.adminUsers.map((u) => u.email || u.name).join(", ")}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2 border-t">
                  {gp.isActive && !isCurrent && (
                    <Button
                      size="sm"
                      variant="default"
                      className="flex-1 h-8 text-xs gap-1"
                      disabled={isPending}
                      onClick={() => handleSwitch(gp.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Switch Context
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1"
                    disabled={isPending}
                    onClick={() => openEditDialog(gp)}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs gap-1"
                    disabled={isPending}
                    onClick={() => handleToggleActive(gp)}
                    title={gp.isActive ? "Deactivate GP" : "Activate GP"}
                  >
                    <Power className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <Card className="p-8 text-center text-muted-foreground text-sm">
          No Gram Panchayat profiles found matching your search.
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProfile ? "Edit Gram Panchayat" : "Add Gram Panchayat"}
            </DialogTitle>
            <DialogDescription>
              Configure official Gram Panchayat metadata used across certificates, NITs, work orders, and reports.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="gpname"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>GP Full Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. No. 3 Kushmandi Gram Panchayat" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gpcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>GP Code *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. KGP" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gpnameinshort"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Short Display Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Kushmandi GP" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gpshortname"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Short Prefix / Code *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. KGP" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nameinprodhan"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prodhan / Office Title *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Prodhan, Kushmandi GP" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="blockname"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Block / Panchayat Samity *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Kushmandi Block" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="district"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>District</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. Dakshin Dinajpur"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State</FormLabel>
                      <FormControl>
                        <Input placeholder="West Bengal" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="postOffice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Post Office</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Post Office name"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="policeStation"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Police Station</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Police Station name"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="pincode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>PIN Code</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="6-digit PIN"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lgdCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>LGD Code</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="LGD Code"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Official Email</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="gp@example.gov.in"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Office contact number"
                          value={field.value || ""}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="gpaddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Address *</FormLabel>
                    <FormControl>
                      <Input placeholder="Village, PO, Block, District, PIN" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="prodhanMessage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prodhan Welcome Message</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Welcome message shown on public landing page"
                        value={field.value || ""}
                        onChange={field.onChange}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <FormLabel>Active Gram Panchayat</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Allow logins and switching into this Gram Panchayat tenant.
                      </p>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />

              {!editingProfile && (
                <div className="rounded-lg border border-orange-200 bg-orange-50/40 p-4 space-y-4">
                  <FormField
                    control={form.control}
                    name="createAdminAccount"
                    render={({ field }) => (
                      <FormItem className="flex items-center justify-between">
                        <div>
                          <FormLabel className="flex items-center gap-1.5 text-orange-900">
                            <Shield className="h-4 w-4 text-orange-600" />
                            Create GP Admin Login
                          </FormLabel>
                          <p className="text-xs text-muted-foreground">
                            Automatically create a verified Admin account so this GP can log into /admindashboard immediately.
                          </p>
                        </div>
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {createAdminEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-orange-200/70">
                      <FormField
                        control={form.control}
                        name="adminEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Login Email *</FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                placeholder="e.g. admin.dgp@grampanchayat.in"
                                className="bg-white"
                                value={field.value || ""}
                                onChange={field.onChange}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Password *</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input
                                  type={showAdminPassword ? "text" : "password"}
                                  placeholder="Minimum 6 characters"
                                  className="bg-white pr-10"
                                  value={field.value || ""}
                                  onChange={field.onChange}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowAdminPassword((v) => !v)}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                  aria-label={showAdminPassword ? "Hide password" : "Show password"}
                                >
                                  {showAdminPassword ? (
                                    <EyeOff className="h-4 w-4" />
                                  ) : (
                                    <Eye className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Name</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Defaults to <GP Short Name> Admin"
                                className="bg-white"
                                value={field.value || ""}
                                onChange={field.onChange}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminMobileNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Mobile *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="10-digit mobile number"
                                className="bg-white"
                                value={field.value || ""}
                                onChange={field.onChange}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending
                    ? "Saving..."
                    : editingProfile
                      ? "Update Gram Panchayat"
                      : "Create Gram Panchayat"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
