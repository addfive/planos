import { Bot, KeyRound, Sparkles } from "lucide-react";
import { AiSettingsForm } from "@/components/planner/AiSettingsForm";
import { Badge } from "@/components/ui/Badge";
import { getAiSetting, toPublicAiSetting } from "@/lib/ai-settings-service";
import { requirePageUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const user = await requirePageUser();
  const setting = toPublicAiSetting(await getAiSetting(user.id));

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">AI 助手</h1>
          <p className="mt-2 text-sm text-slate-500">
            配置大语言模型 API、项目生成 Prompt、每日待办 Prompt 和可采用的 planning skill。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className="border-blue-100 bg-blue-50 text-blue-700">
            <KeyRound className="mr-1 h-3.5 w-3.5" />
            API 可配置
          </Badge>
          <Badge className="border-violet-100 bg-violet-50 text-violet-700">
            <Sparkles className="mr-1 h-3.5 w-3.5" />
            Prompt 可编辑
          </Badge>
          <Badge className="border-slate-200 bg-white text-slate-600">
            <Bot className="mr-1 h-3.5 w-3.5" />
            Skill 可切换
          </Badge>
        </div>
      </section>

      <AiSettingsForm initialSetting={setting} />
    </div>
  );
}
