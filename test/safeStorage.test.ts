import { describe, it, expect, vi, afterEach } from "vitest";
import {
  safeSetItem,
  safeSetItemCompressed,
  getItemDecompressed,
  onStorageError,
  isQuotaExceeded,
  estimateUsageBytes,
  type StorageErrorDetail,
} from "@/lib/safeStorage";
import {
  saveToSlot,
  loadFromSlot,
  deleteSlot,
} from "@/lib/slotStorage";

describe("safeStorage · 压缩往返 (F1)", () => {
  it("safeSetItemCompressed 写入后 getItemDecompressed 原样取回", () => {
    const payload = JSON.stringify({ a: 1, text: "换乘恋爱".repeat(50) });
    const result = safeSetItemCompressed("ai-transit-love:lz-test", payload);
    expect(result.ok).toBe(true);
    expect(getItemDecompressed("ai-transit-love:lz-test")).toBe(payload);
  });

  it("压缩存储对高重复内容确实更小", () => {
    const key = "ai-transit-love:lz-big";
    const payload = "A".repeat(5000);
    safeSetItemCompressed(key, payload);
    const stored = window.localStorage.getItem(key) ?? "";
    // 压缩后（含 LZ 前缀）应显著短于原文
    expect(stored.length).toBeLessThan(payload.length);
  });

  it("向后兼容：未压缩旧档（无 LZ 前缀）原样读取", () => {
    const key = "ai-transit-love:legacy-plain";
    const raw = JSON.stringify({ legacy: true });
    window.localStorage.setItem(key, raw);
    expect(getItemDecompressed(key)).toBe(raw);
  });

  it("key 不存在返回 null", () => {
    expect(getItemDecompressed("ai-transit-love:missing")).toBeNull();
  });
});

describe("safeStorage · 写入失败不再静默 (F1)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("safeSetItem 正常写入返回 ok", () => {
    expect(safeSetItem("ai-transit-love:ok", "v").ok).toBe(true);
  });

  it("配额超限时返回失败并浮出错误（非静默）", () => {
    const captured: StorageErrorDetail[] = [];
    const off = onStorageError((d) => captured.push(d));

    const quotaErr = Object.assign(new Error("quota"), {
      name: "QuotaExceededError",
    });
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw quotaErr;
    });

    const result = safeSetItem("ai-transit-love:full", "x");
    off();

    expect(result.ok).toBe(false);
    expect(result.error?.kind).toBe("quota");
    // 提示为节目内口径，禁幕后词
    expect(result.error?.message).toMatch(/档案|空间/);
    expect(captured).toHaveLength(1);
    expect(captured[0].kind).toBe("quota");
  });

  it("isQuotaExceeded 正确识别多种配额错误形态", () => {
    expect(isQuotaExceeded({ name: "QuotaExceededError" })).toBe(true);
    expect(isQuotaExceeded({ code: 22 })).toBe(true);
    expect(isQuotaExceeded({ name: "NS_ERROR_DOM_QUOTA_REACHED" })).toBe(true);
    expect(isQuotaExceeded(new Error("other"))).toBe(false);
  });

  it("estimateUsageBytes 随写入增长", () => {
    const before = estimateUsageBytes();
    safeSetItem("ai-transit-love:usage", "Z".repeat(1000));
    expect(estimateUsageBytes()).toBeGreaterThan(before);
  });
});

describe("slotStorage · 槽位压缩往返 + 向后兼容 (F1)", () => {
  it("saveToSlot 压缩存储，loadFromSlot 完整还原", () => {
    // 准备一些游戏存档 key
    window.localStorage.setItem("ai-transit-love:current-day", "5");
    window.localStorage.setItem(
      "ai-transit-love:day-save:5",
      JSON.stringify({ version: 2, day: 5, big: "x".repeat(2000) }),
    );

    const meta = saveToSlot("slot-test", "测试槽位");
    expect(meta.currentDay).toBe(5);

    // 槽位 bundle 应以压缩形式存储（LZ 前缀）
    const stored =
      window.localStorage.getItem("ai-transit-love:save-slot:slot-test") ?? "";
    expect(stored.startsWith("LZ1:")).toBe(true);

    // 清掉再从槽位还原
    window.localStorage.removeItem("ai-transit-love:day-save:5");
    const count = loadFromSlot("slot-test");
    expect(count).toBeGreaterThan(0);
    expect(window.localStorage.getItem("ai-transit-love:day-save:5")).toContain(
      "x".repeat(2000),
    );

    deleteSlot("slot-test");
  });
});
