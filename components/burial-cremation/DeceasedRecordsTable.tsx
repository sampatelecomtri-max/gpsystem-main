"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Award,
  Ban,
  CheckCircle2,
  Edit2,
  Eye,
  FileCheck,
  FileText,
  Flame,
  Landmark,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  XCircle,
  Lock,
  ExternalLink,
} from "lucide-react";
import type { BurialCremationPermissions } from "@/lib/burial-cremation-auth";
import {
  cancelBurialCremationCertificate,
  editIssuedCertificate,
  getDeceasedRegistrations,
  issueBurialCremationCertificate,
  processRegistrationApproval,
  reissueBurialCremationCertificate,
  revealDeceasedAadhaar,
} from "@/action/burial-cremation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface CertificateSummary {
  id: string;
  certificateNo: string;
  verificationCode: string;
  certificateType: "CREMATION" | "BURIAL";
  deceasedName: string;
  fatherOrHusbandName: string;
  ageDisplay: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  dateOfDeath: Date | string;
  dateOfDisposal: Date | string;
  disposalPlaceName: string;
  villageOrAddress: string;
  informantName: string;
  issueDate: Date | string;
  issuePlace: string;
  status: "ISSUED" | "REISSUED" | "CANCELLED";
  cancellationReason?: string | null;
  reprintCount?: number;
}

export interface DeceasedRecordItem {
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
  hasAadhaar?: boolean;
  informantName: string;
  relationshipWithDeceased: string;
  applicantMobile: string;
  placeType: "CREMATION" | "BURIAL";
  disposalPlaceId: string;
  disposalPlaceNameSnapshot: string;
  dateOfDisposal: Date | string;
  remarks?: string | null;
  supportingDocuments?: Array<{ name: string; url: string }> | unknown;
  status: "PENDING" | "APPROVED" | "REJECTED" | "ISSUED" | "CANCELLED";
  approvedByName?: string | null;
  approvedAt?: Date | string | null;
  rejectionReason?: string | null;
  createdAt: Date | string;
  certificates: CertificateSummary[];
}

interface DeceasedRecordsTableProps {
  initialRecords: DeceasedRecordItem[];
  initialTotal: number;
  initialTotalPages: number;
  permissions: BurialCremationPermissions;
  baseDashboardPath: string;
  defaultAuthorityName?: string;
}

function fmtDate(val?: Date | string | null) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd/MM/yyyy");
}

function statusBadge(status: string) {
  switch (status) {
    case "PENDING":
      return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Pending Approval</Badge>;
    case "APPROVED":
      return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">Approved</Badge>;
    case "ISSUED":
      return <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">Issued</Badge>;
    case "REJECTED":
      return <Badge variant="destructive">Rejected</Badge>;
    case "CANCELLED":
      return <Badge className="bg-slate-200 text-slate-700 hover:bg-slate-200">Cancelled</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export function DeceasedRecordsTable({
  initialRecords,
  initialTotal,
  initialTotalPages,
  permissions,
  baseDashboardPath,
  defaultAuthorityName = "Pradhan",
}: DeceasedRecordsTableProps) {
  const [records, setRecords] = useState<DeceasedRecordItem[]>(initialRecords);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [placeTypeFilter, setPlaceTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortAsc, setSortAsc] = useState(false);

  // Dialog states
  const [viewRecord, setViewRecord] = useState<DeceasedRecordItem | null>(null);
  const [revealedAadhaar, setRevealedAadhaar] = useState<string | null>(null);
  const [approvalModal, setApprovalModal] = useState<{
    record: DeceasedRecordItem;
    action: "APPROVE" | "REJECT";
  } | null>(null);
  const [approvalRemarks, setApprovalRemarks] = useState("");

  const [issueModal, setIssueModal] = useState<DeceasedRecordItem | null>(null);
  const [issuePlace, setIssuePlace] = useState("");
  const [authorityName, setAuthorityName] = useState(defaultAuthorityName);
  const [authorityDesignation, setAuthorityDesignation] = useState(
    "Pradhan / Authorized Officer"
  );

  const [cancelModal, setCancelModal] = useState<CertificateSummary | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [reissueModal, setReissueModal] = useState<DeceasedRecordItem | null>(null);
  const [reissueReason, setReissueReason] = useState("");

  const [editIssuedModal, setEditIssuedModal] = useState<CertificateSummary | null>(null);
  const [editIssuedForm, setEditIssuedForm] = useState({
    deceasedName: "",
    fatherOrHusbandName: "",
    ageDisplay: "",
    gender: "MALE" as "MALE" | "FEMALE" | "OTHER",
    dateOfDeath: "",
    dateOfDisposal: "",
    disposalPlaceName: "",
    villageOrAddress: "",
    informantName: "",
    editReason: "",
  });

  const [busy, setBusy] = useState(false);

  const fetchRecords = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await getDeceasedRegistrations({
        search: search.trim() || undefined,
        placeType:
          placeTypeFilter === "ALL"
            ? "ALL"
            : (placeTypeFilter as "CREMATION" | "BURIAL"),
        status:
          statusFilter === "ALL"
            ? "ALL"
            : (statusFilter as DeceasedRecordItem["status"]),
        page: targetPage,
        limit: 15,
      });

      if (res.success && res.data) {
        const data = res.data as {
          records: DeceasedRecordItem[];
          total: number;
          page: number;
          totalPages: number;
        };
        setRecords(data.records);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchRecords(1);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, placeTypeFilter, statusFilter]);

  const sortedRecords = [...records].sort((a, b) => {
    const ta = new Date(a.dateOfDeath).getTime();
    const tb = new Date(b.dateOfDeath).getTime();
    return sortAsc ? ta - tb : tb - ta;
  });

  const handleRevealAadhaar = async (regId: string) => {
    const res = await revealDeceasedAadhaar(regId);
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    setRevealedAadhaar(res.data?.aadhaarNumber || "Not provided");
  };

  const handleApprovalSubmit = async () => {
    if (!approvalModal) return;
    setBusy(true);
    try {
      const res = await processRegistrationApproval({
        registrationId: approvalModal.record.id,
        action: approvalModal.action,
        remarks: approvalRemarks,
      });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setApprovalModal(null);
      setApprovalRemarks("");
      await fetchRecords(page);
    } finally {
      setBusy(false);
    }
  };

  const handleIssueCertificate = async () => {
    if (!issueModal) return;
    setBusy(true);
    try {
      const res = await issueBurialCremationCertificate({
        registrationId: issueModal.id,
        issuePlace,
        issuingAuthorityName: authorityName,
        issuingAuthorityDesignation: authorityDesignation,
      });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setIssueModal(null);
      await fetchRecords(page);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelCertificate = async () => {
    if (!cancelModal) return;
    setBusy(true);
    try {
      const res = await cancelBurialCremationCertificate({
        certificateId: cancelModal.id,
        cancellationReason: cancelReason,
      });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setCancelModal(null);
      setCancelReason("");
      await fetchRecords(page);
    } finally {
      setBusy(false);
    }
  };

  const handleReissueCertificate = async () => {
    if (!reissueModal) return;
    setBusy(true);
    try {
      const res = await reissueBurialCremationCertificate({
        registrationId: reissueModal.id,
        reissueReason,
        issuePlace,
        issuingAuthorityName: authorityName,
        issuingAuthorityDesignation: authorityDesignation,
      });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setReissueModal(null);
      setReissueReason("");
      await fetchRecords(page);
    } finally {
      setBusy(false);
    }
  };

  const openEditIssuedModal = (cert: CertificateSummary) => {
    setEditIssuedModal(cert);
    setEditIssuedForm({
      deceasedName: cert.deceasedName,
      fatherOrHusbandName: cert.fatherOrHusbandName,
      ageDisplay: cert.ageDisplay,
      gender: cert.gender,
      dateOfDeath: format(new Date(cert.dateOfDeath), "yyyy-MM-dd"),
      dateOfDisposal: format(new Date(cert.dateOfDisposal), "yyyy-MM-dd"),
      disposalPlaceName: cert.disposalPlaceName,
      villageOrAddress: cert.villageOrAddress,
      informantName: cert.informantName,
      editReason: "",
    });
  };

  const handleEditIssuedSubmit = async () => {
    if (!editIssuedModal) return;
    setBusy(true);
    try {
      const res = await editIssuedCertificate({
        certificateId: editIssuedModal.id,
        ...editIssuedForm,
      });
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setEditIssuedModal(null);
      await fetchRecords(page);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base font-bold">
              Deceased Records &amp; Certificate Issuance ({total})
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSortAsc((s) => !s)}
              className="text-xs"
            >
              Sort Date of Death: {sortAsc ? "Oldest First" : "Newest First"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input
                placeholder="Search name, reg no, certificate no, village..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={placeTypeFilter} onValueChange={setPlaceTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Certificate / Place Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types (Burial &amp; Cremation)</SelectItem>
                <SelectItem value="CREMATION">Cremation (Samsan)</SelectItem>
                <SelectItem value="BURIAL">Burial (Kabarsthan)</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="PENDING">Pending Approval</SelectItem>
                <SelectItem value="APPROVED">Approved (Ready to Issue)</SelectItem>
                <SelectItem value="ISSUED">Issued</SelectItem>
                <SelectItem value="REJECTED">Rejected</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Reg. No / Date</TableHead>
                <TableHead>Deceased Person</TableHead>
                <TableHead>Type &amp; Location</TableHead>
                <TableHead>Death / Disposal</TableHead>
                <TableHead>Informant</TableHead>
                <TableHead>Status &amp; Certificate</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                    Loading records...
                  </TableCell>
                </TableRow>
              ) : sortedRecords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    No deceased person records found.
                  </TableCell>
                </TableRow>
              ) : (
                sortedRecords.map((rec) => {
                  const activeCert = rec.certificates.find(
                    (c) => c.status === "ISSUED" || c.status === "REISSUED"
                  );
                  const latestCert = activeCert || rec.certificates[0];

                  return (
                    <TableRow key={rec.id}>
                      <TableCell className="whitespace-nowrap">
                        <div className="font-mono font-bold text-xs text-slate-900">
                          {rec.registrationNo}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Reg: {fmtDate(rec.createdAt)}
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="font-semibold text-slate-900">
                          {rec.deceasedName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          C/o: {rec.fatherOrHusbandName} &bull; {rec.ageAtDeath}{" "}
                          {rec.ageUnit.toLowerCase()} / {rec.gender}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Vill: {rec.village}
                        </div>
                      </TableCell>

                      <TableCell>
                        {rec.placeType === "CREMATION" ? (
                          <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 gap-1 mb-1">
                            <Flame className="w-3 h-3" /> Cremation
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 gap-1 mb-1">
                            <Landmark className="w-3 h-3" /> Burial
                          </Badge>
                        )}
                        <div className="text-xs font-medium text-slate-700">
                          {rec.disposalPlaceNameSnapshot}
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-xs">
                        <div>Death: {fmtDate(rec.dateOfDeath)}</div>
                        <div className="text-muted-foreground">
                          {rec.placeType === "CREMATION" ? "Crem." : "Burial"}:{" "}
                          {fmtDate(rec.dateOfDisposal)}
                        </div>
                      </TableCell>

                      <TableCell className="text-xs">
                        <div className="font-medium">{rec.informantName}</div>
                        <div className="text-muted-foreground">
                          {rec.relationshipWithDeceased} &bull; {rec.applicantMobile}
                        </div>
                      </TableCell>

                      <TableCell>
                        {statusBadge(rec.status)}
                        {latestCert && (
                          <div className="text-xs font-mono mt-1 text-slate-700">
                            {latestCert.certificateNo}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 px-2"
                            title="View Details"
                            onClick={() => {
                              setRevealedAadhaar(null);
                              setViewRecord(rec);
                            }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>

                          {permissions.canEditPending &&
                            rec.status !== "ISSUED" &&
                            rec.status !== "CANCELLED" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 px-2"
                                asChild
                                title="Edit Registration"
                              >
                                <Link href={`${baseDashboardPath}/register?edit=${rec.id}`}>
                                  <Edit2 className="w-3.5 h-3.5" />
                                </Link>
                              </Button>
                            )}

                          {permissions.canApprove && rec.status === "PENDING" && (
                            <>
                              <Button
                                size="sm"
                                className="h-8 px-2 bg-blue-600 hover:bg-blue-700 text-white"
                                onClick={() =>
                                  setApprovalModal({ record: rec, action: "APPROVE" })
                                }
                                title="Approve Application"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                className="h-8 px-2"
                                onClick={() =>
                                  setApprovalModal({ record: rec, action: "REJECT" })
                                }
                                title="Reject Application"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}

                          {permissions.canIssue && rec.status === "APPROVED" && (
                            <Button
                              size="sm"
                              className="h-8 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => setIssueModal(rec)}
                            >
                              <Award className="w-3.5 h-3.5 mr-1" /> Issue Cert
                            </Button>
                          )}

                          {activeCert && permissions.canPrint && (
                            <Button
                              size="sm"
                              className="h-8 px-2.5 bg-slate-900 hover:bg-slate-800 text-white"
                              asChild
                            >
                              <Link
                                href={`${baseDashboardPath}/certificate/${activeCert.id}`}
                              >
                                <Printer className="w-3.5 h-3.5 mr-1" /> Print
                              </Link>
                            </Button>
                          )}

                          {activeCert && permissions.canEditIssued && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 px-2"
                              title="Restricted Edit Issued Certificate"
                              onClick={() => openEditIssuedModal(activeCert)}
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </Button>
                          )}

                          {activeCert && permissions.canCancel && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 px-2 text-red-600 hover:text-red-700"
                              title="Cancel Certificate"
                              onClick={() => setCancelModal(activeCert)}
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </Button>
                          )}

                          {permissions.canReissue &&
                            (rec.status === "ISSUED" || rec.status === "CANCELLED") &&
                            rec.certificates.length > 0 && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 px-2"
                                title="Authorized Reissue"
                                onClick={() => setReissueModal(rec)}
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </Button>
                            )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t text-sm text-muted-foreground">
              <span>
                Page {page} of {totalPages} ({total} records)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || loading}
                  onClick={() => fetchRecords(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || loading}
                  onClick={() => fetchRecords(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Details Dialog */}
      <Dialog
        open={Boolean(viewRecord)}
        onOpenChange={(open) => !open && setViewRecord(null)}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-orange-600" />
              Registration {viewRecord?.registrationNo}
            </DialogTitle>
            <DialogDescription>
              Deceased record, supporting documents, and issued certificate
              history.
            </DialogDescription>
          </DialogHeader>

          {viewRecord && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/30 p-3 rounded-lg border">
                <div>
                  <span className="text-xs text-muted-foreground">Deceased Name</span>
                  <p className="font-semibold">{viewRecord.deceasedName}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Father / Husband</span>
                  <p className="font-semibold">{viewRecord.fatherOrHusbandName}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Age &amp; Gender</span>
                  <p>
                    {viewRecord.ageAtDeath} {viewRecord.ageUnit} / {viewRecord.gender}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Date &amp; Time of Death</span>
                  <p>
                    {fmtDate(viewRecord.dateOfDeath)}{" "}
                    {viewRecord.timeOfDeath ? `at ${viewRecord.timeOfDeath}` : ""}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs text-muted-foreground">Permanent Address</span>
                  <p>
                    {viewRecord.permanentAddress}, Vill: {viewRecord.village}, P.O.{" "}
                    {viewRecord.postOffice}, P.S. {viewRecord.policeStation}, Dist.{" "}
                    {viewRecord.district}, {viewRecord.state}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Informant</span>
                  <p>
                    {viewRecord.informantName} ({viewRecord.relationshipWithDeceased})
                  </p>
                  <p className="text-xs text-muted-foreground">{viewRecord.applicantMobile}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">
                    {viewRecord.placeType === "CREMATION" ? "Samsan" : "Kabarsthan"} &amp; Date
                  </span>
                  <p className="font-medium">{viewRecord.disposalPlaceNameSnapshot}</p>
                  <p className="text-xs text-muted-foreground">
                    {fmtDate(viewRecord.dateOfDisposal)}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" /> Aadhaar Number (Restricted)
                  </span>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="font-mono">
                      {revealedAadhaar
                        ? revealedAadhaar
                        : viewRecord.aadhaarNumber || "Not Provided"}
                    </span>
                    {permissions.canViewAadhaar &&
                      viewRecord.hasAadhaar &&
                      !revealedAadhaar && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => handleRevealAadhaar(viewRecord.id)}
                        >
                          Reveal Aadhaar (Audited)
                        </Button>
                      )}
                  </div>
                </div>
              </div>

              {/* Supporting Documents */}
              {Array.isArray(viewRecord.supportingDocuments) &&
                viewRecord.supportingDocuments.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Supporting Documents</h4>
                    <div className="space-y-1.5">
                      {(
                        viewRecord.supportingDocuments as Array<{
                          name: string;
                          url: string;
                        }>
                      ).map((doc, i) => (
                        <a
                          key={i}
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between border rounded-md px-3 py-2 hover:bg-muted/40"
                        >
                          <span className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-orange-600" />
                            {doc.name}
                          </span>
                          <ExternalLink className="w-4 h-4 text-muted-foreground" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

              {/* Certificates History */}
              {viewRecord.certificates.length > 0 && (
                <div>
                  <h4 className="font-semibold mb-2">Certificate History</h4>
                  <div className="space-y-2">
                    {viewRecord.certificates.map((c) => (
                      <div
                        key={c.id}
                        className="border rounded-lg p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold">
                              {c.certificateNo}
                            </span>
                            <Badge
                              variant={
                                c.status === "CANCELLED" ? "destructive" : "default"
                              }
                            >
                              {c.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Verification ID: {c.verificationCode} &bull; Issued:{" "}
                            {fmtDate(c.issueDate)}
                          </p>
                          {c.cancellationReason && (
                            <p className="text-xs text-red-600 mt-1">
                              Cancellation Reason: {c.cancellationReason}
                            </p>
                          )}
                        </div>
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`${baseDashboardPath}/certificate/${c.id}`}>
                            <Printer className="w-3.5 h-3.5 mr-1" /> View / Print
                          </Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Approve / Reject Dialog */}
      <Dialog
        open={Boolean(approvalModal)}
        onOpenChange={(open) => !open && setApprovalModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {approvalModal?.action === "APPROVE"
                ? "Approve Application"
                : "Reject Application"}
            </DialogTitle>
            <DialogDescription>
              Registration: {approvalModal?.record.registrationNo} (
              {approvalModal?.record.deceasedName})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>
              {approvalModal?.action === "REJECT"
                ? "Rejection Reason *"
                : "Approval Remarks (Optional)"}
            </Label>
            <Textarea
              rows={3}
              value={approvalRemarks}
              onChange={(e) => setApprovalRemarks(e.target.value)}
              placeholder={
                approvalModal?.action === "REJECT"
                  ? "State reason for rejection..."
                  : "Optional verification notes..."
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApprovalModal(null)}>
              Cancel
            </Button>
            <Button
              variant={
                approvalModal?.action === "REJECT" ? "destructive" : "default"
              }
              disabled={busy}
              onClick={handleApprovalSubmit}
            >
              {busy
                ? "Processing..."
                : approvalModal?.action === "APPROVE"
                  ? "Confirm Approval"
                  : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Issue Certificate Dialog */}
      <Dialog
        open={Boolean(issueModal)}
        onOpenChange={(open) => !open && setIssueModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue Official Certificate</DialogTitle>
            <DialogDescription>
              {issueModal?.placeType === "CREMATION"
                ? "Certificate Type: CERTIFICATE OF CREMATION"
                : "Certificate Type: CERTIFICATE OF BURIAL"}{" "}
              for {issueModal?.deceasedName} ({issueModal?.registrationNo})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Place of Issue</Label>
              <Input
                value={issuePlace}
                onChange={(e) => setIssuePlace(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Issuing Authority Name</Label>
              <Input
                value={authorityName}
                onChange={(e) => setAuthorityName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Issuing Authority Designation</Label>
              <Input
                value={authorityDesignation}
                onChange={(e) => setAuthorityDesignation(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIssueModal(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleIssueCertificate}>
              {busy ? "Issuing..." : "Generate & Issue Certificate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Certificate Dialog */}
      <Dialog
        open={Boolean(cancelModal)}
        onOpenChange={(open) => !open && setCancelModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Certificate {cancelModal?.certificateNo}</DialogTitle>
            <DialogDescription>
              Cancelled certificates remain preserved in the database and register
              with the cancellation reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Cancellation Reason *</Label>
            <Textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Provide mandatory reason for cancelling this certificate..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelModal(null)}>
              Keep Active
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={handleCancelCertificate}
            >
              {busy ? "Cancelling..." : "Confirm Cancellation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Authorized Reissue Dialog */}
      <Dialog
        open={Boolean(reissueModal)}
        onOpenChange={(open) => !open && setReissueModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Authorized Certificate Reissue</DialogTitle>
            <DialogDescription>
              Reissuing generates a new unique certificate number for{" "}
              {reissueModal?.registrationNo} and records the prior certificate as
              superseded in the audit log.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Reason for Reissue *</Label>
            <Textarea
              rows={3}
              value={reissueReason}
              onChange={(e) => setReissueReason(e.target.value)}
              placeholder="e.g., Clerical correction / Lost original certificate..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReissueModal(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleReissueCertificate}>
              {busy ? "Reissuing..." : "Confirm Authorized Reissue"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restricted Edit Issued Certificate Dialog */}
      <Dialog
        open={Boolean(editIssuedModal)}
        onOpenChange={(open) => !open && setEditIssuedModal(null)}
      >
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Restricted Edit: {editIssuedModal?.certificateNo}
            </DialogTitle>
            <DialogDescription>
              Editing an issued certificate is restricted to Administrators and
              permanently recorded in the audit log.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="space-y-1">
              <Label>Deceased Name</Label>
              <Input
                value={editIssuedForm.deceasedName}
                onChange={(e) =>
                  setEditIssuedForm((f) => ({ ...f, deceasedName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Father&apos;s / Husband&apos;s Name</Label>
              <Input
                value={editIssuedForm.fatherOrHusbandName}
                onChange={(e) =>
                  setEditIssuedForm((f) => ({
                    ...f,
                    fatherOrHusbandName: e.target.value,
                  }))
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Age Display</Label>
                <Input
                  value={editIssuedForm.ageDisplay}
                  onChange={(e) =>
                    setEditIssuedForm((f) => ({ ...f, ageDisplay: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Informant Name</Label>
                <Input
                  value={editIssuedForm.informantName}
                  onChange={(e) =>
                    setEditIssuedForm((f) => ({
                      ...f,
                      informantName: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Samsan / Kabarsthan Name</Label>
              <Input
                value={editIssuedForm.disposalPlaceName}
                onChange={(e) =>
                  setEditIssuedForm((f) => ({
                    ...f,
                    disposalPlaceName: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Village / Address</Label>
              <Textarea
                rows={2}
                value={editIssuedForm.villageOrAddress}
                onChange={(e) =>
                  setEditIssuedForm((f) => ({
                    ...f,
                    villageOrAddress: e.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Mandatory Audit Reason for Edit *</Label>
              <Textarea
                rows={2}
                value={editIssuedForm.editReason}
                onChange={(e) =>
                  setEditIssuedForm((f) => ({ ...f, editReason: e.target.value }))
                }
                placeholder="Explain why this issued certificate is being modified..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditIssuedModal(null)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleEditIssuedSubmit}>
              {busy ? "Saving..." : "Save Audited Correction"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
