"use client";

import { create } from "zustand";
import { getTodayDateString } from "@/lib/date";

type PlannerState = {
  currentDate: string;
  selectedProjectId?: string;
  planStatus?: "DRAFT" | "PUBLISHED" | "REVIEWED";
  setCurrentDate: (date: string) => void;
  setSelectedProjectId: (id?: string) => void;
  setPlanStatus: (status?: "DRAFT" | "PUBLISHED" | "REVIEWED") => void;
};

export const usePlannerStore = create<PlannerState>((set) => ({
  currentDate: getTodayDateString(),
  selectedProjectId: undefined,
  planStatus: undefined,
  setCurrentDate: (currentDate) => set({ currentDate }),
  setSelectedProjectId: (selectedProjectId) => set({ selectedProjectId }),
  setPlanStatus: (planStatus) => set({ planStatus })
}));
