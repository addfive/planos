import { getAiSetting } from "@/lib/ai-settings-service";
import { callLlmJson, isRealLlmEnabled } from "@/lib/llm-api";
import { prisma } from "@/lib/prisma";

async function main() {
  const userId = process.env.DIAGNOSE_USER_ID;
  if (!userId) {
    throw new Error("DIAGNOSE_USER_ID is required.");
  }

  const setting = await getAiSetting(userId);

  console.log(
    JSON.stringify(
      {
        enabled: setting.enabled,
        providerName: setting.providerName,
        baseUrl: setting.baseUrl,
        model: setting.model,
        hasApiKey: Boolean(setting.apiKey),
        apiKeyPreview: setting.apiKey ? `****${setting.apiKey.slice(-4)}` : null,
        realLlmEnabled: isRealLlmEnabled(setting)
      },
      null,
      2
    )
  );

  const result = await callLlmJson<{ ok?: boolean; message?: string }>({
    setting,
    maxTokens: 256,
    messages: [
      {
        role: "system",
        content: "只输出 JSON：{\"ok\":true,\"message\":\"连接成功\"}"
      },
      {
        role: "user",
        content: "请返回连接测试结果。"
      }
    ]
  });

  console.log(JSON.stringify({ result }, null, 2));
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await prisma.$disconnect();
    process.exit(1);
  });
