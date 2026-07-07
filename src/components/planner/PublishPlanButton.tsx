"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { usePlannerStore } from "@/store/usePlannerStore";

export function PublishPlanButton({ date }: { date: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const setPlanStatus = usePlannerStore((state) => state.setPlanStatus);

  async function handlePublish() {
    setLoading(true);
    try {
      const response = await fetch("/api/daily-plan/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date })
      });
      if (!response.ok) throw new Error("Failed to publish plan");
      setPlanStatus("PUBLISHED");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button onClick={handlePublish} disabled={loading}>
      <Check className="h-4 w-4" />
      {loading ? "发布中..." : "确认并发布"}
    </Button>
  );
}
