import type { AiSetting } from "@prisma/client";

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type LlmResponse = {
  choices?: Array<{
    text?: unknown;
    finish_reason?: unknown;
    message?: {
      content?: unknown;
      reasoning_content?: unknown;
    };
  }>;
  output_text?: unknown;
  message?: {
    content?: unknown;
  };
  output?: Array<{
    content?: Array<{
      type?: string;
      text?: unknown;
    }>;
  }>;
};

const SHORT_REQUEST_TIMEOUT_MS = 30_000;
const STANDARD_REQUEST_TIMEOUT_MS = 60_000;
const LONG_REQUEST_TIMEOUT_MS = 90_000;

export type LlmRequestPolicy = {
  timeoutMs: number;
  maxAttempts: number;
};

export function getLlmRequestPolicy(maxTokens: number): LlmRequestPolicy {
  if (maxTokens >= 3_000) {
    return { timeoutMs: LONG_REQUEST_TIMEOUT_MS, maxAttempts: 1 };
  }

  if (maxTokens >= 800) {
    return { timeoutMs: STANDARD_REQUEST_TIMEOUT_MS, maxAttempts: 1 };
  }

  return { timeoutMs: SHORT_REQUEST_TIMEOUT_MS, maxAttempts: 2 };
}

export function isRealLlmEnabled(setting: AiSetting) {
  return Boolean(setting.enabled && setting.apiKey?.trim() && setting.baseUrl.trim() && setting.model.trim());
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getChatCompletionsEndpoint(baseUrlInput: string) {
  const baseUrl = baseUrlInput.trim().replace(/\/+$/, "");
  if (!baseUrl) return "";
  if (/\/chat\/completions$/i.test(baseUrl)) return baseUrl;
  return `${baseUrl}/chat/completions`;
}

function getEndpointOrigin(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.origin;
  } catch {
    return endpoint;
  }
}

function isRetryableStatus(status: number) {
  return status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

function getNetworkFailureMessage(error: unknown, endpoint: string, timeoutMs: number) {
  const message = getErrorMessage(error);
  const origin = getEndpointOrigin(endpoint);

  if (message === "fetch failed") {
    return `LLM API 网络连接失败：无法连接到 ${origin}。请检查网络、代理、防火墙或 baseUrl。`;
  }

  if (isAbortError(error)) {
    return `LLM API 请求超时：${origin} 在 ${Math.round(timeoutMs / 1000)} 秒内没有完成响应。`;
  }

  return `LLM API 网络连接失败：${message}`;
}

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const objectStart = candidate.indexOf("{");
    const objectEnd = candidate.lastIndexOf("}");
    if (objectStart >= 0 && objectEnd > objectStart) {
      return JSON.parse(candidate.slice(objectStart, objectEnd + 1));
    }

    const arrayStart = candidate.indexOf("[");
    const arrayEnd = candidate.lastIndexOf("]");
    if (arrayStart >= 0 && arrayEnd > arrayStart) {
      return JSON.parse(candidate.slice(arrayStart, arrayEnd + 1));
    }

    throw new Error("LLM 没有返回可解析的 JSON");
  }
}

function textFromContent(content: unknown) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object") {
        const item = part as { text?: unknown; content?: unknown };
        if (typeof item.text === "string") return item.text;
        if (typeof item.content === "string") return item.content;
      }
      return "";
    })
    .join("");
}

function extractResponseText(data: LlmResponse) {
  const choice = data?.choices?.[0];
  const directText =
    textFromContent(choice?.message?.content) ||
    textFromContent(choice?.text) ||
    textFromContent(data?.output_text) ||
    textFromContent(data?.message?.content);

  if (directText.trim()) return directText;

  const responseApiText =
    data?.output
      ?.flatMap((item) => item.content ?? [])
      .map((part) => (typeof part.text === "string" ? part.text : ""))
      .join("") ?? "";

  return responseApiText;
}

function createEmptyContentError(data: LlmResponse) {
  const choice = data?.choices?.[0];
  const reasoning = choice?.message?.reasoning_content;
  const reasoningLength = typeof reasoning === "string" ? reasoning.length : 0;
  const finishReason = typeof choice?.finish_reason === "string" ? choice.finish_reason : "unknown";

  if (finishReason === "length" || reasoningLength > 0) {
    return new Error(
      `LLM API 没有返回文本内容：模型输出被推理或长度限制耗尽，finish_reason=${finishReason}，reasoning_length=${reasoningLength}`
    );
  }

  return new Error("LLM API 没有返回文本内容");
}

async function requestChatCompletion({
  setting,
  messages,
  maxTokens
}: {
  setting: AiSetting;
  messages: ChatMessage[];
  maxTokens: number;
}) {
  const endpoint = getChatCompletionsEndpoint(setting.baseUrl);
  if (!endpoint) throw new Error("LLM API baseUrl 不能为空");

  const policy = getLlmRequestPolicy(maxTokens);
  let lastNetworkError: unknown = null;

  for (let attempt = 1; attempt <= policy.maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), policy.timeoutMs);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          authorization: `Bearer ${setting.apiKey}`
        },
        body: JSON.stringify({
          model: setting.model,
          temperature: setting.temperature,
          max_tokens: maxTokens,
          messages
        })
      });

      const responseText = await response.text();
      if (!response.ok) {
        const detail = responseText.slice(0, 240);
        if (attempt < policy.maxAttempts && isRetryableStatus(response.status)) {
          await sleep(350 * attempt);
          continue;
        }

        throw new Error(`LLM API 调用失败：HTTP ${response.status} ${detail}`);
      }

      return JSON.parse(responseText) as LlmResponse;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("LLM API 调用失败")) {
        throw error;
      }

      lastNetworkError = error;
      if (isAbortError(error)) break;
      if (attempt < policy.maxAttempts) {
        await sleep(350 * attempt);
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(getNetworkFailureMessage(lastNetworkError, endpoint, policy.timeoutMs));
}

async function repairJsonWithLlm<T>({
  setting,
  brokenContent,
  parseError
}: {
  setting: AiSetting;
  brokenContent: string;
  parseError: unknown;
}): Promise<T> {
  const repairData = await requestChatCompletion({
    setting,
    maxTokens: 4096,
    messages: [
      {
        role: "system",
        content:
          "你是 JSON 修复器。只修复语法错误，保留原有字段、字段值和数组内容。只输出合法 JSON，不要 Markdown，不要解释。"
      },
      {
        role: "user",
        content: `下面的 JSON 无法解析，错误是：${getErrorMessage(parseError)}\n\n请修复为合法 JSON：\n${brokenContent}`
      }
    ]
  });
  const repairedContent = extractResponseText(repairData);

  if (!repairedContent.trim()) {
    throw createEmptyContentError(repairData);
  }

  return extractJson(repairedContent) as T;
}

export async function callLlmJson<T>({
  setting,
  messages,
  maxTokens = 1800
}: {
  setting: AiSetting;
  messages: ChatMessage[];
  maxTokens?: number;
}): Promise<T> {
  if (!isRealLlmEnabled(setting)) {
    throw new Error("请先在 AI 助手中启用并保存 LLM API 配置");
  }

  let data = await requestChatCompletion({ setting, messages, maxTokens });
  let content = extractResponseText(data);

  if (!content.trim()) {
    const finishReason = data?.choices?.[0]?.finish_reason;
    const reasoning = data?.choices?.[0]?.message?.reasoning_content;
    const shouldRetry = finishReason === "length" || (typeof reasoning === "string" && reasoning.length > 0);

    if (shouldRetry && maxTokens < 8192) {
      data = await requestChatCompletion({
        setting,
        messages: [
          {
            role: "system",
            content: "上一次响应没有返回最终文本。请跳过推理说明，只输出可解析 JSON。"
          },
          ...messages
        ],
        maxTokens: Math.min(8192, Math.max(maxTokens * 2, 4096))
      });
      content = extractResponseText(data);
    }
  }

  if (!content.trim()) {
    throw createEmptyContentError(data);
  }

  try {
    return extractJson(content) as T;
  } catch (parseError) {
    return repairJsonWithLlm<T>({ setting, brokenContent: content, parseError });
  }
}
