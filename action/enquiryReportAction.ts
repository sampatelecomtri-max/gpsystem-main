"use server";


import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";

export async function saveEnquiryReport(data: {
  warishApplicationId?: string;
  personName?: string;
  fatherName?: string;
  villageName?: string;
  postOffice?: string;
  reportType?: string;
  memoNo: string;
  memoDate: Date;
  refMemoNo: string;
  refMemoDate: Date;
  bdoTitle: string;
  blockName: string;
  district: string;
  policeStation: string;
  gramPanchayat: string;
  docsDetails: any;
}) {
  const user = await currentUser();
  if (!user || !user.id) {
    throw new Error("Unauthorized");
  }

  if (data.warishApplicationId) {
    const warishApp = await db.warishApplication.findUnique({
      where: { id: data.warishApplicationId },
      select: { gpProfileId: true },
    });
    const gpProfileId =
      warishApp?.gpProfileId || (await getActiveGpProfileId(user.gpProfileId));
    // Upsert linked to WarishApplication
    return await db.enquiryReport.upsert({
      where: {
        warishApplicationId: data.warishApplicationId,
      },
      update: {
        personName: data.personName,
        fatherName: data.fatherName,
        villageName: data.villageName,
        postOffice: data.postOffice,
        reportType: data.reportType || "combined",
        memoNo: data.memoNo,
        memoDate: data.memoDate,
        refMemoNo: data.refMemoNo,
        refMemoDate: data.refMemoDate,
        bdoTitle: data.bdoTitle,
        blockName: data.blockName,
        district: data.district,
        policeStation: data.policeStation,
        gramPanchayat: data.gramPanchayat,
        docsDetails: data.docsDetails,
      },
      create: {
        warishApplicationId: data.warishApplicationId,
        personName: data.personName,
        fatherName: data.fatherName,
        villageName: data.villageName,
        postOffice: data.postOffice,
        reportType: data.reportType || "combined",
        memoNo: data.memoNo,
        memoDate: data.memoDate,
        refMemoNo: data.refMemoNo,
        refMemoDate: data.refMemoDate,
        bdoTitle: data.bdoTitle,
        blockName: data.blockName,
        district: data.district,
        policeStation: data.policeStation,
        gramPanchayat: data.gramPanchayat,
        docsDetails: data.docsDetails,
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    });
  } else {
    const gpProfileId = await getActiveGpProfileId(user.gpProfileId);
    // Create new standalone report
    return await db.enquiryReport.create({
      data: {
        personName: data.personName,
        fatherName: data.fatherName,
        villageName: data.villageName,
        postOffice: data.postOffice,
        reportType: data.reportType || "residence",
        memoNo: data.memoNo,
        memoDate: data.memoDate,
        refMemoNo: data.refMemoNo,
        refMemoDate: data.refMemoDate,
        bdoTitle: data.bdoTitle,
        blockName: data.blockName,
        district: data.district,
        policeStation: data.policeStation,
        gramPanchayat: data.gramPanchayat,
        docsDetails: data.docsDetails,
        ...(gpProfileId ? { gpProfileId } : {}),
      }
    });
  }
}

export async function getEnquiryReport(warishApplicationId: string) {
  const user = await currentUser();
  if (!user || !user.id) {
    throw new Error("Unauthorized");
  }

  const report = await db.enquiryReport.findUnique({
    where: {
      warishApplicationId,
    },
  });

  return report;
}

export async function getEnquiryReportById(id: string) {
  const user = await currentUser();
  if (!user || !user.id) {
    throw new Error("Unauthorized");
  }

  const report = await db.enquiryReport.findUnique({
    where: { id },
  });

  return report;
}

export async function getAllSavedEnquiryReports(gpProfileId?: string) {
  const user = await currentUser();
  if (!user || !user.id) {
    throw new Error("Unauthorized");
  }

  const activeGpId = await getActiveGpProfileId(gpProfileId || user.gpProfileId);

  const reports = await db.enquiryReport.findMany({
    where: withGpScope({}, activeGpId),
    include: {
      warishApplication: {
        select: {
          acknowlegment: true,
          applicantName: true,
          nameOfDeceased: true,
          warishRefNo: true,
        },
      },
    },
    orderBy: {
      updatedAt: 'desc',
    },
  });

  return reports;
}
