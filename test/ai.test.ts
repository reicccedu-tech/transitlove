import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AiRequestError,
  SCENARIO_TIMEOUTS,
  createChatCompletion,
  isRetryableAiError,
  resolveAiTimeout,
} from "@/lib/ai";
import type { ApiConfig } from "@/types/game";

const config: ApiConfig = {
  baseUrl: "https://api.example.com",
  apiKey: "sk-test",
  model: "test-model",
};

const messages = [{ role: "user" as const, content: "hi" }];

function okResponse(payload: unknown = { choices: [] }): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(status: number, body = ""): Response {
  return new Response(body, { status });
}

describe("ai · F2 分场景超时档位", () => {
  it("scenario 档位齐全且 default 维持原 120s", () => {
    expect(SCENARIO_TIMEOUTS.default).toBe(120_000);
    expect(SCENARIO_TIMEOUTS.narrative).toBe(180_000);
    expect(SCENARIO_TIMEOUTS.summary).toBe(180_000);
    expect(SCENARIO_TIMEOUTS.module).toBe(60_000);
    expect(SCENARIO_TIMEOUTS.epilogue).toBe(90_000);
  });

  it("显式 timeoutMs 优先于 scenario；缺省走 default", () => {
    expect(resolveAiTimeout({})).toBe(120_000);
    expect(resolveAiTimeout({ scenario: "module" })).toBe(60_000);
    expect(resolveAiTimeout({ scenario: "module", timeoutMs: 5_000 })).toBe(
      5_000,
    );
  });
});

describe("ai · F2 可重试错误判定", () => {
  it("超时/网络层/429/5xx 可重试", () => {
    expect(
      isRetryableAiError(new AiRequestError("timeout", { isTimeout: true })),
    ).toBe(true);
    expect(isRetryableAiError(new TypeError("fetch failed"))).toBe(true);
    expect(isRetryableAiError(new AiRequestError("429", { status: 429 }))).toBe(
      true,
    );
    expect(isRetryableAiError(new AiRequestError("503", { status: 503 }))).toBe(
      true,
    );
  });

  it("401/403/404 等配置类错误不可重试", () => {
    expect(isRetryableAiError(new AiRequestError("401", { status: 401 }))).toBe(
      false,
    );
    expect(isRetryableAiError(new AiRequestError("404", { status: 404 }))).toBe(
      false,
    );
  });
});

describe("ai · F2 createChatCompletion 自动重试", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const mockFetch = () => fetch as unknown as ReturnType<typeof vi.fn>;

  it("首次成功只调一次", async () => {
    mockFetch().mockResolvedValueOnce(okResponse({ ok: 1 }));
    const result = await createChatCompletion(config, messages, {
      retryBackoffMs: 0,
    });
    expect(result).toEqual({ ok: 1 });
    expect(mockFetch()).toHaveBeenCalledTimes(1);
  });

  it("5xx 后重试一次成功（网络抖动不致中断）", async () => {
    mockFetch()
      .mockResolvedValueOnce(errorResponse(502, "bad gateway"))
      .mockResolvedValueOnce(okResponse({ ok: 2 }));
    const result = await createChatCompletion(config, messages, {
      retryBackoffMs: 0,
    });
    expect(result).toEqual({ ok: 2 });
    expect(mockFetch()).toHaveBeenCalledTimes(2);
  });

  it("网络层 TypeError 后重试成功", async () => {
    mockFetch()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(okResponse({ ok: 3 }));
    const result = await createChatCompletion(config, messages, {
      retryBackoffMs: 0,
    });
    expect(result).toEqual({ ok: 3 });
    expect(mockFetch()).toHaveBeenCalledTimes(2);
  });

  it("401 配置类错误不重试、立即抛出", async () => {
    mockFetch().mockResolvedValue(errorResponse(401, "unauthorized"));
    await expect(
      createChatCompletion(config, messages, { retryBackoffMs: 0 }),
    ).rejects.toThrow();
    expect(mockFetch()).toHaveBeenCalledTimes(1);
  });

  it("重试耗尽后抛最后一次错误", async () => {
    mockFetch().mockResolvedValue(errorResponse(503, "unavailable"));
    await expect(
      createChatCompletion(config, messages, { retryBackoffMs: 0 }),
    ).rejects.toThrow();
    expect(mockFetch()).toHaveBeenCalledTimes(2); // 1 次原始 + 1 次重试
  });

  it("retries=0 时退化为不重试", async () => {
    mockFetch().mockResolvedValue(errorResponse(503, "unavailable"));
    await expect(
      createChatCompletion(config, messages, {
        retries: 0,
        retryBackoffMs: 0,
      }),
    ).rejects.toThrow();
    expect(mockFetch()).toHaveBeenCalledTimes(1);
  });

  it("超时错误信息保留 'timed out' 字样（上层按此识别）", async () => {
    mockFetch().mockRejectedValue(
      new DOMException("aborted", "AbortError"),
    );
    await expect(
      createChatCompletion(config, messages, {
        retryBackoffMs: 0,
        timeoutMs: 10_000,
      }),
    ).rejects.toThrow(/timed out/);
    // AbortError 可重试：1 次原始 + 1 次重试
    expect(mockFetch()).toHaveBeenCalledTimes(2);
  });
});
