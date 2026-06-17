import { NextResponse } from "next/server";

type ChatRequestBody = {
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  messages?: unknown;
  temperature?: number;
  max_tokens?: number;
};

export async function POST(request: Request) {
  let body: ChatRequestBody;

  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return jsonError(400, "请求体不是有效 JSON。");
  }

  const baseUrl = normalizeBaseUrl(body.baseUrl ?? "");
  const apiKey = (body.apiKey ?? "").trim();
  const model = (body.model ?? "").trim();

  if (!baseUrl || !apiKey || !model || !Array.isArray(body.messages)) {
    return jsonError(400, "请提供 Base URL、API Key、Model 和 messages。");
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 120_000);

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: body.messages,
        temperature: body.temperature ?? 0.9,
        max_tokens: body.max_tokens,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const responseBody = await readResponseBody(response);

    if (!response.ok) {
      return jsonError(
        response.status,
        formatProxyError(response.status, responseBody, "chat/completions"),
      );
    }

    return new NextResponse(responseBody, {
      status: 200,
      headers: {
        "Content-Type":
          response.headers.get("content-type") ?? "application/json",
      },
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error instanceof DOMException && error.name === "AbortError") {
      return jsonError(504, "AI请求超时，请检查网络或稍后重试。");
    }
    return jsonError(
      502,
      "本地代理无法连接外部 API，请检查 Base URL 或网络状态。",
    );
  }
}

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

async function readResponseBody(response: Response) {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

function formatProxyError(status: number, body: string, path: string) {
  const suffix = body.trim() ? `\n${body.trim()}` : "";

  switch (status) {
    case 401:
      return `401：API Key错误。${suffix}`;
    case 404:
      return `404：Base URL或/${path}路径错误。${suffix}`;
    case 503:
      return `503：服务不可用。${suffix}`;
    default:
      return `${status}：外部API请求失败。${suffix}`;
  }
}

function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}
