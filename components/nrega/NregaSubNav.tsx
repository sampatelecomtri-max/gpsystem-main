"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FolderOpen,
  PlusCircle,
  Database,
  Settings,
} from "lucide-react";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    href: "/employeedashboard/nrega",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    label: "All Works",
    href: "/employeedashboard/nrega/works",
    icon: FolderOpen,
    exact: false,
    excludePrefix: "/employeedashboard/nrega/works/new",
  },
  {
    label: "New Work",
    href: "/employeedashboard/nrega/works/new",
    icon: PlusCircle,
    exact: true,
  },
  {
    label: "Master Data",
    href: "/employeedashboard/nrega/master-data",
    icon: Database,
    exact: true,
  },
  {
    label: "Settings",
    href: "/employeedashboard/nrega/settings",
    icon: Settings,
    exact: true,
  },
];

export function NregaSubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="NREGA Navigation"
      className="print:hidden flex items-center gap-1 overflow-x-auto border-b pb-3 mb-6"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href) &&
            (!item.excludePrefix || !pathname.startsWith(item.excludePrefix));

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
