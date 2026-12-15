"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2 } from "lucide-react";
import { switchActiveGPProfile } from "@/action/gp-profile";
import { invalidateActiveGPCache } from "@/lib/hooks/use-active-gp";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/use-toast";

interface GPItem {
  id: string;
  gpname: string;
  gpcode: string;
  gpaddress: string;
  blockname: string;
  district?: string | null;
}

export function SwitchGPClient({
  profiles,
  activeGpId: initialActiveId,
}: {
  profiles: GPItem[];
  activeGpId: string | null;
}) {
  const router = useRouter();
  const [activeGpId, setActiveGpId] = useState(initialActiveId);
  const [isPending, startTransition] = useTransition();

  const onSelectGp = (gpId: string) => {
    startTransition(async () => {
      const res = await switchActiveGPProfile(gpId);
      if (res.success) {
        setActiveGpId(gpId);
        invalidateActiveGPCache();
        toast({ title: "Context Switched", description: res.message });
        router.refresh();
      } else {
        toast({
          title: "Switch Failed",
          description: res.message || "Unable to switch GP",
          variant: "destructive",
        });
      }
    });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {profiles.map((gp) => {
        const isCurrent = gp.id === activeGpId;
        return (
          <Card
            key={gp.id}
            className={isCurrent ? "border-primary ring-1 ring-primary/30 shadow-sm" : ""}
          >
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-primary" />
                  {gp.gpname}
                </CardTitle>
                {isCurrent && <Badge>Active</Badge>}
              </div>
              <CardDescription className="text-xs">
                Code: <span className="font-mono font-semibold">{gp.gpcode}</span> &bull;{" "}
                {gp.blockname}
                {gp.district ? `, ${gp.district}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">{gp.gpaddress}</p>
              <Button
                className="w-full gap-2"
                variant={isCurrent ? "secondary" : "default"}
                disabled={isCurrent || isPending}
                onClick={() => onSelectGp(gp.id)}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isCurrent ? "Currently Selected" : "Switch to this GP"}
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
