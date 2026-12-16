"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronsUpDown, MapPin, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { GPInfo } from "@/constants/gpinfor";

interface GPSelectorFieldProps {
  gpProfiles: GPInfo[];
  value?: string | null;
  onChange: (gpId: string) => void;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  className?: string;
  showCountBadge?: boolean;
}

function getGpInitials(gp: GPInfo): string {
  const source = (gp.gpnameinshort || gp.gpname || "GP").trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function GPBadgeAvatar({
  gp,
  size = "sm",
}: {
  gp: GPInfo;
  size?: "sm" | "md";
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [gp.logoUrl]);

  const sizeClass =
    size === "md" ? "h-10 w-10 rounded-lg text-xs" : "h-8 w-8 rounded-md text-[11px]";

  if (gp.logoUrl && !imgFailed) {
    return (
      <div
        className={cn(
          "flex-shrink-0 overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-0.5",
          sizeClass
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={gp.logoUrl}
          alt={gp.gpname}
          className="h-full w-full object-contain"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex-shrink-0 bg-orange-50 border border-orange-200/80 text-orange-700 font-semibold flex items-center justify-center tracking-tight",
        sizeClass
      )}
    >
      {getGpInitials(gp)}
    </div>
  );
}

export function GPSelectorField({
  gpProfiles,
  value,
  onChange,
  disabled = false,
  label = "Gram Panchayat",
  placeholder = "Select your Gram Panchayat",
  className,
  showCountBadge = true,
}: GPSelectorFieldProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedGp = useMemo(
    () => gpProfiles.find((gp) => gp.id && gp.id === value) ?? null,
    [gpProfiles, value]
  );

  const filteredGps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return gpProfiles;
    return gpProfiles.filter(
      (gp) =>
        gp.gpname.toLowerCase().includes(q) ||
        gp.gpcode.toLowerCase().includes(q) ||
        gp.blockname.toLowerCase().includes(q) ||
        (gp.district || "").toLowerCase().includes(q) ||
        (gp.lgdCode || "").toLowerCase().includes(q)
    );
  }, [gpProfiles, query]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  if (gpProfiles.length === 0) return null;

  const handleSelect = (gpId: string) => {
    if (!gpId) return;
    onChange(gpId);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredGps.length > 0 ? (prev + 1) % filteredGps.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredGps.length > 0
          ? (prev - 1 + filteredGps.length) % filteredGps.length
          : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredGps[highlightedIndex];
      if (target?.id) handleSelect(target.id);
    }
  };

  return (
    <div ref={containerRef} className={cn("relative space-y-1.5 text-left", className)}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5 text-orange-600" />
          {label}
        </label>
        {showCountBadge && gpProfiles.length > 1 && (
          <span className="inline-flex items-center rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-700 border border-orange-200/70">
            {gpProfiles.length} GPs available
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "w-full flex items-center justify-between gap-2.5 rounded-xl border bg-white px-3 py-2 text-left transition-all",
          "hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500",
          open ? "border-orange-500 ring-2 ring-orange-500/20" : "border-slate-200 shadow-sm",
          disabled && "opacity-60 cursor-not-allowed bg-slate-50"
        )}
      >
        {selectedGp ? (
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <GPBadgeAvatar gp={selectedGp} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-slate-900">
                  {selectedGp.gpname}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                <MapPin className="h-3 w-3 flex-shrink-0 text-slate-400" />
                <span className="truncate">
                  {selectedGp.blockname}
                  {selectedGp.district ? ` · ${selectedGp.district}` : ""}
                </span>
              </div>
            </div>
            <span className="hidden sm:inline-flex flex-shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 border border-slate-200">
              {selectedGp.gpcode}
            </span>
          </div>
        ) : (
          <span className="text-sm text-slate-400 py-1">{placeholder}</span>
        )}
        <ChevronsUpDown className="h-4 w-4 flex-shrink-0 text-slate-400" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100"
        >
          {gpProfiles.length > 2 && (
            <div className="p-2 border-b border-slate-100 bg-slate-50/70">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search by GP name, code, block or district..."
                  className="h-8 pl-8 pr-7 text-xs bg-white border-slate-200 focus-visible:ring-orange-500/30 focus-visible:border-orange-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto custom-scrollbar p-1.5 space-y-0.5">
            {filteredGps.length === 0 ? (
              <div className="py-6 px-3 text-center">
                <p className="text-xs font-medium text-slate-600">
                  No Gram Panchayat matching &ldquo;{query}&rdquo;
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Try searching by GP name, block, or GP code
                </p>
              </div>
            ) : (
              filteredGps.map((gp, index) => {
                const isSelected = gp.id === selectedGp?.id;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={gp.id || gp.gpcode}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => gp.id && handleSelect(gp.id)}
                    className={cn(
                      "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                      isSelected
                        ? "bg-orange-50/90 text-slate-900"
                        : isHighlighted
                        ? "bg-slate-50 text-slate-900"
                        : "text-slate-700 hover:bg-slate-50"
                    )}
                  >
                    <GPBadgeAvatar gp={gp} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "truncate text-xs sm:text-sm",
                            isSelected ? "font-semibold text-orange-950" : "font-medium"
                          )}
                        >
                          {gp.gpname}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {gp.blockname}
                        {gp.district ? ` · ${gp.district}` : ""}
                        {gp.lgdCode ? ` · LGD ${gp.lgdCode}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold border",
                          isSelected
                            ? "bg-white text-orange-700 border-orange-200"
                            : "bg-slate-100 text-slate-600 border-slate-200/80"
                        )}
                      >
                        {gp.gpcode}
                      </span>
                      {isSelected && (
                        <Check className="h-4 w-4 text-orange-600 flex-shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
