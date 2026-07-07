"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { getTodayDateString } from "@/lib/date";
import { usePlannerStore } from "@/store/usePlannerStore";

export function GeneratePlanButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { currentDate, setPlanStatus } = usePlannerStore();

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/daily-plan/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: currentDate || getTodayDateString() })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "生成今日待办失败");
      }

      setPlanStatus("DRAFT");
      router.push("/today");
      router.refresh();
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "生成今日待办失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={handleGenerate} disabled={loading} size={compact ? "sm" : "md"}>
        <Sparkles className="h-4 w-4" />
        {loading ? "生成中..." : "生成今日待办"}
      </Button>
      {error ? <div className="max-w-80 text-right text-xs font-medium text-red-600">{error}</div> : null}
    </div>
  );
}
