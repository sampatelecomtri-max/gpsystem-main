import Link from "next/link";
import { Building2, Users, FileText, Hammer, ArrowLeftRight } from "lucide-react";
import { db } from "@/lib/db";
import { getActiveGPProfile, getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function SuperAdminDashboardPage() {
  const activeGpId = await getActiveGpProfileId();
  const [activeGp, totalGps, totalUsers, activeGpWarish, activeGpWorks] =
    await Promise.all([
      getActiveGPProfile(activeGpId),
      db.gPProfile.count({ where: { isActive: true } }),
      db.user.count({ where: withGpScope({}, activeGpId) }),
      db.warishApplication.count({ where: withGpScope({}, activeGpId) }),
      db.worksDetail.count({ where: withGpScope({}, activeGpId) }),
    ]);

  const stats = [
    {
      title: "Active Gram Panchayats",
      value: totalGps.toString(),
      icon: Building2,
    },
    {
      title: "Scoped Users",
      value: totalUsers.toString(),
      icon: Users,
    },
    {
      title: "Warish Applications",
      value: activeGpWarish.toString(),
      icon: FileText,
    },
    {
      title: "Tender / Works",
      value: activeGpWorks.toString(),
      icon: Hammer,
    },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Super Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Multi-Gram-Panchayat administration and tenant overview
          </p>
        </div>
        <Badge variant="outline" className="w-fit text-sm py-1.5 px-3 gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <span>
            Active GP: {activeGp.gpname} ({activeGp.gpcode})
          </span>
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((item, index) => (
          <Card key={index} className="shadow-sm hover:shadow-md transition">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium">{item.title}</CardTitle>
              <item.icon className="w-5 h-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          href="/superadmindashboard/gram-panchayats"
          className="block p-6 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition"
        >
          <div className="flex items-center space-x-3 text-emerald-700">
            <Building2 className="w-6 h-6" />
            <h3 className="font-semibold text-lg">Manage Gram Panchayats</h3>
          </div>
          <p className="mt-2 text-sm text-emerald-700/80">
            Create, edit, or activate Gram Panchayat profiles across blocks.
          </p>
        </Link>

        <Link
          href="/superadmindashboard/switch-gp"
          className="block p-6 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition"
        >
          <div className="flex items-center space-x-3 text-indigo-700">
            <ArrowLeftRight className="w-6 h-6" />
            <h3 className="font-semibold text-lg">Switch Active GP</h3>
          </div>
          <p className="mt-2 text-sm text-indigo-700/80">
            Switch working Gram Panchayat context across all modules.
          </p>
        </Link>

        <Link
          href="/vouchers"
          className="block p-6 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition"
        >
          <div className="flex items-center space-x-3 text-blue-700">
            <FileText className="w-6 h-6" />
            <h3 className="font-semibold text-lg">Manage Vouchers</h3>
          </div>
          <p className="mt-2 text-sm text-blue-600">
            Create, view, and print credit/debit vouchers for the active GP.
          </p>
        </Link>
      </div>
    </div>
  );
}
