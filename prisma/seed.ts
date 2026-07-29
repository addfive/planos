import { PrismaClient, ProjectStatus, ProjectType, TaskPriority, TaskStatus, TaskType } from "@prisma/client";

const prisma = new PrismaClient();

const projects = [
  {
    name: "Nimbus CRM 重构",
    type: ProjectType.WORK,
    status: ProjectStatus.ACTIVE,
    progress: 68,
    deadline: new Date("2026-07-12T00:00:00+08:00"),
    description: "重构客户管理核心流程，降低详情页错误率并提升销售团队检索效率。",
    currentStage: "接口联调",
    risk: "后端搜索字段仍未冻结",
    color: "#2563EB",
    tasks: [
      ["CRM 客户详情页错误态设计", TaskPriority.P0, TaskStatus.TODO, 90, "2026-07-02"],
      ["CRM 后端搜索字段对齐会", TaskPriority.P1, TaskStatus.TODO, 60, "2026-07-01"],
      ["客户详情页空状态文案整理", TaskPriority.P2, TaskStatus.TODO, 45, "2026-07-04"]
    ]
  },
  {
    name: "Q3 运营复盘",
    type: ProjectType.WORK,
    status: ProjectStatus.ACTIVE,
    progress: 42,
    deadline: new Date("2026-07-05T00:00:00+08:00"),
    description: "完成 Q3 增长复盘框架，沉淀渠道、转化和预算效率分析。",
    currentStage: "数据清洗",
    risk: "缺少 5 月广告消耗明细",
    color: "#059669",
    tasks: [
      ["整理 Q3 渠道转化漏斗数据", TaskPriority.P1, TaskStatus.TODO, 45, "2026-07-01"],
      ["广告消耗缺口清单核对", TaskPriority.P1, TaskStatus.TODO, 40, "2026-07-02"],
      ["复盘图表第一版", TaskPriority.P2, TaskStatus.TODO, 60, "2026-07-03"]
    ]
  },
  {
    name: "Rust 系统编程",
    type: ProjectType.STUDY,
    status: ProjectStatus.ACTIVE,
    progress: 54,
    deadline: new Date("2026-08-20T00:00:00+08:00"),
    description: "建立系统编程基础，完成所有权、生命周期和异步运行时练习。",
    currentStage: "所有权练习",
    risk: "连续两天学习时长不足",
    color: "#7C3AED",
    tasks: [
      ["Rust lifetimes 章节笔记", TaskPriority.P2, TaskStatus.TODO, 50, "2026-07-03"],
      ["完成所有权练习 3 道", TaskPriority.P2, TaskStatus.TODO, 45, "2026-07-04"],
      ["整理 borrow checker 错误案例", TaskPriority.P3, TaskStatus.TODO, 35, "2026-07-06"]
    ]
  },
  {
    name: "英语输出训练",
    type: ProjectType.STUDY,
    status: ProjectStatus.ACTIVE,
    progress: 76,
    deadline: new Date("2026-07-30T00:00:00+08:00"),
    description: "围绕项目汇报场景提升口语表达清晰度和即时组织能力。",
    currentStage: "主题演讲",
    risk: "口语素材复用率偏高",
    color: "#EA580C",
    tasks: [
      ["英语 3 分钟项目汇报录制", TaskPriority.P3, TaskStatus.TODO, 40, "2026-07-02"],
      ["复盘语速和停顿问题", TaskPriority.P3, TaskStatus.TODO, 30, "2026-07-03"]
    ]
  }
] as const;

async function main() {
  const userId = process.env.SEED_USER_ID;
  if (!userId) {
    throw new Error("SEED_USER_ID is required and must reference an existing user.");
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) {
    throw new Error(`SEED_USER_ID does not exist: ${userId}`);
  }

  await prisma.dailyPlanItem.deleteMany({ where: { userId } });
  await prisma.dailyPlan.deleteMany({ where: { userId } });
  await prisma.aiGenerationLog.deleteMany({ where: { userId } });
  await prisma.task.deleteMany({ where: { userId } });
  await prisma.project.deleteMany({ where: { userId } });
  await prisma.automationSetting.deleteMany({ where: { userId } });

  for (const project of projects) {
    await prisma.project.create({
      data: {
        userId,
        name: project.name,
        type: project.type,
        status: project.status,
        progress: project.progress,
        deadline: project.deadline,
        description: project.description,
        currentStage: project.currentStage,
        risk: project.risk,
        color: project.color,
        tasks: {
          create: project.tasks.map(([title, priority, status, estimatedMinutes, dueDate]) => ({
            userId,
            title,
            type: project.type === ProjectType.WORK ? TaskType.WORK : TaskType.STUDY,
            priority,
            status,
            estimatedMinutes,
            dueDate: new Date(`${dueDate}T00:00:00+08:00`)
          }))
        }
      }
    });
  }

  await prisma.automationSetting.create({
    data: {
      userId,
      morningGenerateTime: "09:00",
      eveningReviewTime: "21:00",
      aiAutoGenerate: true,
      requireConfirmation: true
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
