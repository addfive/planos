import { Bot, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

export function AiPlanPanel({
  summary,
  rationale
}: {
  summary?: string | null;
  rationale?: string | null;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-blue-600" />
          AI 计划助手
        </CardTitle>
        <Badge className="border-violet-200 bg-violet-50 text-violet-700">LLM 可配置</Badge>
      </CardHeader>
      <CardContent>
        <p className="text-sm font-medium text-slate-950">
          {summary ?? "还没有生成今日计划。点击“生成今日待办”，AI 会基于项目进度生成草稿。"}
        </p>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {rationale ??
            "默认使用本地 Mock 生成器；在 AI 助手中填写 API Key、模型、提示词和 skill 后，项目生成与今日待办会优先使用真实 LLM。"}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge className="border-slate-200 bg-slate-50 text-slate-600">
            <SlidersHorizontal className="mr-1 h-3.5 w-3.5" />
            可调整深度工作块
          </Badge>
          <Badge className="border-slate-200 bg-slate-50 text-slate-600">需确认后发布</Badge>
          <Badge className="border-slate-200 bg-slate-50 text-slate-600">保留生成记录</Badge>
        </div>
      </CardContent>
    </Card>
  );
}
