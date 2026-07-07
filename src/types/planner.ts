import type { Project, Task } from "@prisma/client";

export type ProjectWithTasks = Project & {
  tasks: Task[];
};

export type CandidateTask = Task & {
  project: Project;
};

export type GeneratedPlanItem = {
  taskId: string;
  startTime: string;
  endTime: string;
  note: string;
  score: number;
};

export type GenerateDailyPlanInput = {
  date: string;
  projects: ProjectWithTasks[];
  candidateTasks: CandidateTask[];
  availableBlocks: Array<{
    startTime: string;
    maxMinutes: number;
  }>;
  history: {
    completionRate: number;
    deferredCount: number;
  };
};

export type GeneratedDailyPlan = {
  summary: string;
  rationale: string;
  items: GeneratedPlanItem[];
};
