"use client";

import { useMemo, useState } from "react";
import { Building2, Search } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import type { GPInfo } from "@/constants/gpinfor";

interface GPSelectorFieldProps {
  gpProfiles: GPInfo[];
  value?: string | null;
  onChange: (gpId: string) => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
}

export function GPSelectorField({
  gpProfiles,
  value,
  onChange,
  disabled = false,
  label = "Gram Panchayat Name",
  placeholder = "Select your Gram Panchayat",
}: GPSelectorFieldProps) {
  const [query, setQuery] = useState("");

  const filteredGps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return gpProfiles;
    return gpProfiles.filter(
      (gp) =>
        gp.gpname.toLowerCase().includes(q) ||
        gp.gpcode.toLowerCase().includes(q) ||
        gp.blockname.toLowerCase().includes(q) ||
        (gp.district || "").toLowerCase().includes(q)
    );
  }, [gpProfiles, query]);

  if (gpProfiles.length === 0) return null;

  return (
    <div className="space-y-1.5 text-left">
      <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
        <Building2 className="h-4 w-4 text-orange-500" />
        {label}
      </label>
      <Select
        disabled={disabled}
        value={value || ""}
        onValueChange={onChange}
      >
        <SelectTrigger className="w-full border rounded-lg focus:ring-2 focus:ring-orange-500 bg-white">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {gpProfiles.length > 5 && (
            <div className="p-2 border-b sticky top-0 bg-white z-10">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Search GP name or code..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </div>
          )}
          {filteredGps.length === 0 ? (
            <div className="py-3 px-3 text-xs text-muted-foreground text-center">
              No Gram Panchayat matching &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredGps.map((gp) => (
              <SelectItem key={gp.id || gp.gpcode} value={gp.id || ""}>
                {gp.gpname} ({gp.blockname} · {gp.gpcode})
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
