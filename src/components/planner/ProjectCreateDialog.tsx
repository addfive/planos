"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ProjectCreationPanel } from "@/components/planner/ProjectCreationPanel";

export function ProjectCreateDialog() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        新建项目
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/30 px-4 py-8 backdrop-blur-sm">
          <div className="max-h-[calc(100vh-64px)] w-full max-w-6xl overflow-auto rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">新建项目</h2>
                <p className="mt-1 text-xs text-slate-500">选择 AI 生成项目草案，或手动创建一个项目。</p>
              </div>
              <button
                type="button"
                aria-label="关闭新建项目"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-950"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5">
              <ProjectCreationPanel onCreated={() => setOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
