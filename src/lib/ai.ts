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

export async function createChatCompletion(
  config: ApiConfig,
  messages: ChatMessage[],
  options: {
    temperature?: number;
    maxTokens?: number;
  } = {},
) {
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
  });

  if (!response.ok) {
    const message = await readErrorMessage(response);
    throw new Error(message || `AI request failed: ${response.status}`);
  }

  return response.json() as Promise<unknown>;
}

export function getChatCompletionContent(payload: unknown): string {
  const completion = payload as {
    choices?: Array<{
      message?: {
        content?: string;
      };
      text?: string;
    }>;
  };

  return (
    completion.choices?.[0]?.message?.content ??
    completion.choices?.[0]?.text ??
    ""
  );
}
