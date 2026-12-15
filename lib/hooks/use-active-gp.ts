"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { DEFAULT_GP_INFO, resolveGPInfo, type GPInfo } from "@/constants/gpinfor";

interface GPProfilesResponse {
  activeGp?: Partial<GPInfo>;
  gpProfiles?: GPInfo[];
}

let cachedData: GPProfilesResponse | null = null;
let inflightPromise: Promise<GPProfilesResponse> | null = null;

async function fetchGPProfilesData(): Promise<GPProfilesResponse> {
  if (cachedData) return cachedData;
  if (!inflightPromise) {
    inflightPromise = fetch("/api/gp-profiles", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to fetch GP profiles");
        const data = (await res.json()) as GPProfilesResponse;
        cachedData = data;
        return data;
      })
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

export function invalidateActiveGPCache() {
  cachedData = null;
}

export function useActiveGP(initialGp?: Partial<GPInfo> | null) {
  const { data: session, update } = useSession();
  const [gpProfiles, setGpProfiles] = useState<GPInfo[]>(
    cachedData?.gpProfiles ?? []
  );
  const [gpInfo, setGpInfo] = useState<GPInfo>(() =>
    resolveGPInfo(initialGp ?? cachedData?.activeGp ?? DEFAULT_GP_INFO)
  );
  const [loading, setLoading] = useState<boolean>(!initialGp && !cachedData);

  useEffect(() => {
    let active = true;
    fetchGPProfilesData()
      .then((data) => {
        if (!active) return;
        const list = data.gpProfiles ?? [];
        setGpProfiles(list);

        const sessionGpId =
          session?.user?.activeGpProfileId || session?.user?.gpProfileId;
        const matchedFromSession = sessionGpId
          ? list.find((item) => item.id === sessionGpId)
          : undefined;

        setGpInfo(
          resolveGPInfo(
            matchedFromSession ?? initialGp ?? data.activeGp ?? DEFAULT_GP_INFO
          )
        );
      })
      .catch(() => {
        if (active && initialGp) {
          setGpInfo(resolveGPInfo(initialGp));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialGp, session?.user?.activeGpProfileId, session?.user?.gpProfileId]);

  const switchGp = useCallback(
    async (gpProfileId: string) => {
      const res = await fetch("/api/gp-profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gpProfileId }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to switch Gram Panchayat");
      }

      const data = await res.json();
      invalidateActiveGPCache();
      if (data.activeGp) {
        setGpInfo(resolveGPInfo(data.activeGp));
      }

      if (session?.user?.role === "superadmin") {
        await update({ activeGpProfileId: gpProfileId });
      }
      return data.activeGp as GPInfo;
    },
    [session?.user?.role, update]
  );

  return {
    gpInfo,
    gpProfiles,
    activeGpId: gpInfo.id ?? null,
    loading,
    switchGp,
  };
}
