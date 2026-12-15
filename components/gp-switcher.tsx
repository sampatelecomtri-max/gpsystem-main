"use client";

import { Building2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useActiveGP } from "@/lib/hooks/use-active-gp";
import { cn } from "@/lib/utils";

interface GPSwitcherProps {
  className?: string;
  compact?: boolean;
}

export function GPSwitcher({ className, compact = false }: GPSwitcherProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const { gpInfo, gpProfiles, switchGp, loading } = useActiveGP();

  const role = session?.user?.role;
  const isBoundToSingleGp =
    Boolean(session?.user) &&
    role !== "superadmin" &&
    Boolean(session?.user?.gpProfileId);

  if (loading && gpProfiles.length === 0) {
    return null;
  }

  // GP-bound staff/admin/user/citizen see a read-only GP badge
  if (isBoundToSingleGp || gpProfiles.length <= 1) {
    return (
      <Badge
        variant="outline"
        className={cn(
          "flex items-center gap-1.5 font-medium text-xs py-1 px-2.5",
          className
        )}
      >
        <Building2 className="h-3.5 w-3.5 text-primary" />
        <span className="truncate max-w-[200px]">
          {compact ? gpInfo.gpnameinshort : gpInfo.gpname}
        </span>
      </Badge>
    );
  }

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <Building2 className="h-4 w-4 text-primary shrink-0" />
      <Select
        value={gpInfo.id || ""}
        onValueChange={async (val) => {
          try {
            await switchGp(val);
            router.refresh();
          } catch (err) {
            console.error("GP switch failed:", err);
          }
        }}
      >
        <SelectTrigger
          className={cn(
            "h-8 text-xs bg-background",
            compact ? "w-[150px]" : "w-[210px]"
          )}
          aria-label="Select Gram Panchayat"
        >
          <SelectValue placeholder="Select Gram Panchayat" />
        </SelectTrigger>
        <SelectContent>
          {gpProfiles.map((gp) => (
            <SelectItem key={gp.id || gp.gpcode} value={gp.id || ""}>
              {compact ? gp.gpnameinshort : gp.gpname}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
