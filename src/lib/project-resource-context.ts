export type LinkedResourceContext = {
  url: string;
  status: "fetched" | "failed" | "skipped";
  title?: string;
  description?: string;
  contentType?: string;
  excerpt?: string;
  reason?: string;
};

const MAX_URLS = 5;
const MAX_CONTENT_LENGTH = 2_000_000;
const MAX_EXCERPT_LENGTH = 3600;
const FETCH_TIMEOUT_MS = 7000;

function trimUrl(url: string) {
  return url.replace(/[),.，。；;!?！？]+$/g, "");
}

export function extractHttpUrls(text?: string | null) {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"'`]+/gi) ?? [];
  return Array.from(new Set(matches.map(trimUrl))).slice(0, MAX_URLS);
}

function isPrivateIpv4(hostname: string) {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;

  const [a, b] = parts;
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    a === 0
  );
}

function getBlockedReason(url: URL) {
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "http:" && url.protocol !== "https:") return "只支持 http/https 链接";
  if (hostname === "localhost" || hostname.endsWith(".localhost")) return "跳过本地地址";
  if (hostname === "::1" || hostname === "[::1]") return "跳过本地地址";
  if (isPrivateIpv4(hostname)) return "跳过内网地址";
  return null;
}

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

function normalizeText(value: string) {
  return decodeHtmlEntities(value)
    .replace(/\s+/g, " ")
    .trim();
}

function extractMeta(html: string, key: string) {
  const pattern = new RegExp(
    `<meta\\s+[^>]*(?:name|property)=["']${key}["'][^>]*content=["']([^"']*)["'][^>]*>`,
    "i"
  );
  return normalizeText(html.match(pattern)?.[1] ?? "");
}

function extractTitle(html: string) {
  const ogTitle = extractMeta(html, "og:title");
  if (ogTitle) return ogTitle;
  return normalizeText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
}

function extractDescription(html: string) {
  return extractMeta(html, "description") || extractMeta(html, "og:description");
}

function extractReadableText(html: string) {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|li|h1|h2|h3)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  return normalizeText(withoutNoise).slice(0, MAX_EXCERPT_LENGTH);
}

async function fetchLinkedResource(urlText: string): Promise<LinkedResourceContext> {
  let url: URL;
  try {
    url = new URL(urlText);
  } catch {
    return { url: urlText, status: "skipped", reason: "链接格式无效" };
  }

  const blockedReason = getBlockedReason(url);
  if (blockedReason) return { url: urlText, status: "skipped", reason: blockedReason };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        "user-agent":
          "Mozilla/5.0 (compatible; ProjectDrivenPlanner/0.1; +https://localhost)"
      }
    });

    const contentType = response.headers.get("content-type") ?? "";
    const contentLength = Number(response.headers.get("content-length") ?? 0);

    if (!response.ok) {
      return { url: urlText, status: "failed", contentType, reason: `HTTP ${response.status}` };
    }

    if (contentLength > MAX_CONTENT_LENGTH) {
      return { url: urlText, status: "skipped", contentType, reason: "页面内容过大" };
    }

    const raw = (await response.text()).slice(0, MAX_CONTENT_LENGTH);
    const isHtml = /html|xml/i.test(contentType) || /<html|<title|<meta/i.test(raw);
    const title = isHtml ? extractTitle(raw) : "";
    const description = isHtml ? extractDescription(raw) : "";
    const excerpt = isHtml ? extractReadableText(raw) : normalizeText(raw).slice(0, MAX_EXCERPT_LENGTH);

    return {
      url: urlText,
      status: "fetched",
      contentType,
      title: title || undefined,
      description: description || undefined,
      excerpt: excerpt || undefined
    };
  } catch (error) {
    return {
      url: urlText,
      status: "failed",
      reason: error instanceof Error ? error.message : "抓取失败"
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function collectProjectResourceContext(prompt?: string | null) {
  const urls = extractHttpUrls(prompt);
  if (!urls.length) return [];
  return Promise.all(urls.map(fetchLinkedResource));
}
