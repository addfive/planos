import { ProjectType } from "@prisma/client";
import { ProjectCreateDialog } from "@/components/planner/ProjectCreateDialog";
import { ExportProjectDataDialog } from "@/components/planner/ExportProjectDataDialog";
import { ProjectCard } from "@/components/planner/ProjectCard";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { projectTypeLabel } from "@/lib/labels";
import { getProjectBoardData } from "@/lib/planner-service";
import { requirePageUser } from "@/lib/auth-session";
import { getTodayDateString } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const user = await requirePageUser();
  const today = getTodayDateString(new Date(), user.timezone);
  const projects = await getProjectBoardData(user.id);
  const workProjects = projects.filter((project) => project.type === ProjectType.WORK);
  const studyProjects = projects.filter((project) => project.type === ProjectType.STUDY);

  const columns = [
    { type: ProjectType.WORK, projects: workProjects },
    { type: ProjectType.STUDY, projects: studyProjects }
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">项目看板</h1>
          <p className="mt-2 text-sm text-slate-500">
            管理长期工作和学习项目。每个项目都可编辑、删除、调整截止日期和项目优先层级。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-blue-100 bg-blue-50 text-blue-700">项目级优先级</Badge>
          <Badge className="border-slate-200 bg-white text-slate-600">可编辑看板</Badge>
          <ExportProjectDataDialog today={today} />
          <ProjectCreateDialog />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        {columns.map((column) => (
          <Card key={column.type} className="bg-slate-50 p-4 shadow-none">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-950">{projectTypeLabel[column.type]}</h2>
                <p className="mt-1 text-xs text-slate-500">显示进度、优先级、风险、阶段目标和下一步任务。</p>
              </div>
              <Badge className="border-slate-200 bg-white text-slate-600">{column.projects.length} 项</Badge>
            </div>
            <div className="space-y-4">
              {column.projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </Card>
        ))}
      </section>
    </div>
  );
}
