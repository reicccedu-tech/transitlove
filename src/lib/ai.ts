import { ApiConfig } from "@/types/game";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type ConnectionResult = {
  ok: boolean;
  message: string;
  models: string[];
};

export function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

export async function testOpenAIConnection(
  config: ApiConfig,
): Promise<ConnectionResult> {
  const baseUrl = config.baseUrl.trim();
  const apiKey = config.apiKey.trim();

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      message: "请先填写 Base URL 和 API Key。",
      models: [],
    };
  }

  try {
    const response = await fetch("/api/ai/models", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        baseUrl,
        apiKey,
      }),
    });

    if (!response.ok) {
      const body = await readErrorMessage(response);
      return {
        ok: false,
        message: body || formatModelListError(response.status, ""),
        models: [],
      };
    }

    const payload = (await response.json()) as unknown;
    const models = extractModelIds(payload);

    if (models.length === 0) {
      return {
        ok: false,
        message: "连接成功，但响应中没有可用模型 id。",
        models: [],
      };
    }

    return {
      ok: true,
      message: "连接成功，请选择模型。",
      models,
    };
  } catch {
    return {
      ok: false,
      message: "无法连接本地 API Route，请确认 Next.js 服务正在运行。",
      models: [],
    };
  }
}

async function readErrorMessage(response: Response) {
  try {
    const text = await response.text();
    if (!text.trim()) {
      return "";
    }

    try {
      const parsed = JSON.parse(text) as { error?: unknown };
      return typeof parsed.error === "string" ? parsed.error : text;
    } catch {
      return text;
    }
  } catch {
    return "";
  }
}

function formatModelListError(status: number, body: string) {
  const suffix = body.trim() ? `\n${body.trim()}` : "";

  switch (status) {
    case 401:
      return `401：API Key 错误或无权限。${suffix}`;
    case 404:
      return `404：Base URL 或 /models 路径错误。${suffix}`;
    case 503:
      return `503：API 服务暂时不可用。${suffix}`;
    default:
      return `${status}：模型列表请求失败。${suffix}`;
  }
}

function extractModelIds(payload: unknown) {
  const data = (payload as { data?: unknown }).data;

  if (!Array.isArray(data)) {
    return [];
  }

  return Array.from(
    new Set(
      data
        .map((item) => (item as { id?: unknown }).id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ).sort((a, b) => a.localeCompare(b));
}

/**
 * F2：分场景超时档位（"分场景超时"替代原 120s 一刀切）。
 * - narrative/summary：长正文（≥1000字 + memoryDigest），给足 180s
 * - module：论坛/观察室等短内容按钮模块，60s 快速失败便于重试
 * - epilogue：后日谈中等篇幅，90s
 * - default：未声明场景时维持原 120s 行为
 */
export type AiScenario =
  | "narrative"
  | "summary"
  | "module"
  | "epilogue"
  | "default";

export const SCENARIO_TIMEOUTS: Record<AiScenario, number> = {
  narrative: 180_000,
  summary: 180_000,
  module: 60_000,
  epilogue: 90_000,
  default: 120_000,
};

export interface ChatCompletionOptions {
  temperature?: number;
  maxTokens?: number;
  /** 显式超时；缺省时按 scenario 档位解析。 */
  timeoutMs?: number;
  /** F2 分场景超时档位，缺省 "default"(120s)。 */
  scenario?: AiScenario;
  /** F2 自动重试次数（针对可重试错误），缺省 1。 */
  retries?: number;
  /** F2 重试退避基数（实际等待 = backoff × 第几次重试），缺省 2000ms。 */
  retryBackoffMs?: number;
}

/** F2：带 HTTP 状态码的请求错误，供重试判定与上层分类展示。 */
export class AiRequestError extends Error {
  readonly status?: number;
  readonly isTimeout: boolean;

  constructor(
    message: string,
    opts: { status?: number; isTimeout?: boolean } = {},
  ) {
    super(message);
    this.name = "AiRequestError";
    this.status = opts.status;
    this.isTimeout = opts.isTimeout ?? false;
  }
}

/**
 * F2：可重试错误判定。
 * 可重试：超时、网络层失败（fetch TypeError）、429 限流、5xx 服务端错误。
 * 不可重试：401/403/404 等配置/权限类 4xx——重试只会重复失败浪费玩家配额。
 */
export function isRetryableAiError(error: unknown): boolean {
  if (error instanceof AiRequestError) {
    if (error.isTimeout) return true;
    if (error.status === undefined) return true;
    return error.status === 429 || error.status >= 500;
  }
  if (error instanceof DOMException && error.name === "AbortError") {
    return true;
  }
  // fetch 网络层失败（DNS/断网/连接被拒）抛 TypeError
  return error instanceof TypeError;
}

/** 解析本次调用的超时：显式 timeoutMs 优先，其次 scenario 档位。 */
export function resolveAiTimeout(options: ChatCompletionOptions): number {
  return options.timeoutMs ?? SCENARIO_TIMEOUTS[options.scenario ?? "default"];
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function attemptChatCompletion(
  config: ApiConfig,
  messages: ChatMessage[],
  options: ChatCompletionOptions,
  timeout: number,
): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: config.model,
        messages,
        temperature: options.temperature ?? 0.9,
        max_tokens: options.maxTokens,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const message = await readErrorMessage(response);
      throw new AiRequestError(
        message || `AI request failed: ${response.status}`,
        { status: response.status },
      );
    }

    return response.json() as Promise<unknown>;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      // 保留 "timed out" 字样：上层（useAiGeneration 等）按此字符串识别超时
      throw new AiRequestError(`AI request timed out after ${timeout}ms`, {
        isTimeout: true,
      });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 统一的 Chat Completion 入口（F2 重试封装）。
 * 行为：最多执行 1 + retries 次（缺省 1 次重试）；仅对可重试错误
 * （超时/网络层/429/5xx）退避后重试，4xx 配置类错误立即抛出。
 * 网络抖动一次不再导致整段剧情生成流程中断。
 */
export async function createChatCompletion(
  config: ApiConfig,
  messages: ChatMessage[],
  options: ChatCompletionOptions = {},
) {
  const timeout = resolveAiTimeout(options);
  const retries = Math.max(0, options.retries ?? 1);
  const backoff = options.retryBackoffMs ?? 2_000;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await sleep(backoff * attempt);
    }
    try {
      return await attemptChatCompletion(config, messages, options, timeout);
    } catch (error) {
      lastError = error;
      if (attempt >= retries || !isRetryableAiError(error)) {
        throw error;
      }
      console.warn(
        `AI request failed (attempt ${attempt + 1}/${retries + 1}), retrying:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
  throw lastError;
}

export function getChatCompletionContent(payload: unknown): string {
  const completion = payload as {
    choices?: Array<{
      message?: {
        content?: string;
        /** reasoning models（如 deepseek-v4-flash-free）把正文写在 reasoning_content 而非 content */
        reasoning_content?: string;
      };
      text?: string;
    }>;
  };

  const raw =
    completion.choices?.[0]?.message?.content ??
    completion.choices?.[0]?.message?.reasoning_content ??
    completion.choices?.[0]?.text ??
    "";

  // 推理模型（deepseek-v4-flash-free 等）：reasoning_content 包含 "Thinking." 前缀 + 推理链 + 实际正文。
  // 剥离推理前缀，提取有效内容。
  return stripReasoningPrefix(raw);
}

/** 剥离推理模型输出中的 "Thinking." 前缀与推理链，只保留正文。 */
function stripReasoningPrefix(text: string): string {
  let cleaned = text.trim();
  if (!cleaned) return cleaned;

  // 去掉 "Thinking." 行（不分大小写）
  cleaned = cleaned.replace(/^Thinking\..*/i, "").trim();

  // 寻找第一个双换行（推理链与正文之间的分隔）
  const firstBreak = cleaned.indexOf("\n\n");
  if (firstBreak > 0 && firstBreak < cleaned.length - 20) {
    const after = cleaned.slice(firstBreak + 2).trim();
    // 只取分隔后的内容（如果分隔后还有实质内容）
    if (after.length > 10) return after;
  }

  return cleaned;
}
