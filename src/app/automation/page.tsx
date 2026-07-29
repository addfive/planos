import { Bot, Clock3, Send } from "lucide-react";
import { AutomationSettingsForm } from "@/components/planner/AutomationSettingsForm";
import { Badge } from "@/components/ui/Badge";
import { getAutomationSetting, toPublicAutomationSetting } from "@/lib/automation-settings-service";
import { requirePageUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function AutomationPage() {
  const user = await requirePageUser();
  const setting = toPublicAutomationSetting(await getAutomationSetting(user.id));

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">自动化设置</h1>
          <p className="mt-2 text-sm text-slate-500">
            设置定时提醒机器人，把每日待办、回顾提醒和工作报告发送到协作群。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge className="border-slate-200 bg-white text-slate-600">
            <Clock3 className="mr-1 h-3.5 w-3.5" />
            {setting.morningGenerateTime} / {setting.eveningReviewTime}
          </Badge>
          <Badge
            className={
              setting.robotEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }
          >
            <Bot className="mr-1 h-3.5 w-3.5" />
            {setting.robotEnabled ? "机器人已启用" : "机器人未启用"}
          </Badge>
          <Badge className="border-blue-200 bg-blue-50 text-blue-700">
            <Send className="mr-1 h-3.5 w-3.5" />
            Webhook
          </Badge>
        </div>
      </section>

      <AutomationSettingsForm initialSetting={setting} />
    </div>
  );
}
