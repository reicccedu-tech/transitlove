import { describe, it, expect } from "vitest";
import {
  clueStrengthForIntel,
  maxDirectionalClues,
  buildClueConstraint,
  plannedReceivedCount,
  buildHeartSignalSpec,
  xChooseProbability,
  decideXChoseMe,
  toHistoryItem,
  mergeHeartSignalHistory,
  MIN_RECEIVED,
  MAX_RECEIVED,
  X_REVEAL_DAY,
} from "@/lib/heartSignal";
import { HeartSignalHistoryItem } from "@/types/dayTypes";

describe("heartSignal · intel→线索强度四档映射 (B1, docs/04 §六)", () => {
  it("四档边界正确（闭/开区间）", () => {
    expect(clueStrengthForIntel(0)).toBe("noise");
    expect(clueStrengthForIntel(29)).toBe("noise");
    expect(clueStrengthForIntel(30)).toBe("weak");
    expect(clueStrengthForIntel(59)).toBe("weak");
    expect(clueStrengthForIntel(60)).toBe("medium");
    expect(clueStrengthForIntel(89)).toBe("medium");
    expect(clueStrengthForIntel(90)).toBe("lock");
    expect(clueStrengthForIntel(100)).toBe("lock");
  });

  it("非有限值按 0 处理", () => {
    expect(clueStrengthForIntel(NaN)).toBe("noise");
  });

  it("指向性线索上限 noise=0 / weak=1 / medium,lock=2", () => {
    expect(maxDirectionalClues(10)).toBe(0);
    expect(maxDirectionalClues(45)).toBe(1);
    expect(maxDirectionalClues(75)).toBe(2);
    expect(maxDirectionalClues(95)).toBe(2);
  });
});

describe("heartSignal · 线索约束文案 (B1)", () => {
  it("noise 档禁止明确指向，且无幕后词", () => {
    const text = buildClueConstraint(10, 5);
    expect(text).toContain("干扰");
    expect(text).not.toMatch(/AI|模型|系统|Prompt|程序|LLM|API/i);
  });

  it("Day14 前带保密铁律尾句，Day14 起不带", () => {
    expect(buildClueConstraint(95, 13)).toContain("公开节点之前");
    expect(buildClueConstraint(95, X_REVEAL_DAY)).not.toContain("公开节点之前");
  });
});

describe("heartSignal · 每晚收信条数 2-3 (B1, docs/12 §三)", () => {
  it("rng 注入确定性得到 2 / 3", () => {
    expect(plannedReceivedCount(() => 0)).toBe(MIN_RECEIVED);
    expect(plannedReceivedCount(() => 0.99)).toBe(MAX_RECEIVED);
  });

  it("默认随机也落在 [2,3]", () => {
    for (let i = 0; i < 50; i++) {
      const n = plannedReceivedCount();
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(3);
    }
  });
});

describe("heartSignal · X 选择判定 (B1, docs/12 §三/§九)", () => {
  it("概率随心动上升，但封顶 0.85、地板 0.1（始终保留落空空间）", () => {
    expect(xChooseProbability(0)).toBe(0.1);
    expect(xChooseProbability(50)).toBeCloseTo(0.5);
    expect(xChooseProbability(100)).toBe(0.85);
  });

  it("decideXChoseMe 用注入 rng 确定性判定", () => {
    // 心动 50 → p=0.5
    expect(decideXChoseMe(50, () => 0.4)).toBe(true);
    expect(decideXChoseMe(50, () => 0.6)).toBe(false);
    // 即使心动 100，rng 0.9 > 0.85 → 落空（允许 X 未选择您）
    expect(decideXChoseMe(100, () => 0.9)).toBe(false);
  });
});

describe("heartSignal · 生成规格 (B1)", () => {
  it("buildHeartSignalSpec 汇总条数/档位/锁定/约束", () => {
    const spec = buildHeartSignalSpec({
      day: 5,
      intel: 75,
      xName: "金泳勋",
      rng: () => 0.99,
    });
    expect(spec.receivedCount).toBe(3);
    expect(spec.clueStrength).toBe("medium");
    expect(spec.maxDirectionalClues).toBe(2);
    expect(spec.xName).toBe("金泳勋");
    expect(spec.xRevealLocked).toBe(true); // Day5 < 14
    expect(spec.allowXReminiscence).toBe(true);
    expect(spec.clueConstraintText.length).toBeGreaterThan(0);
  });

  it("Day14 起 xRevealLocked=false", () => {
    const spec = buildHeartSignalSpec({ day: 14, intel: 95, xName: "李贤在" });
    expect(spec.xRevealLocked).toBe(false);
  });
});

describe("heartSignal · 历史累积与去重 (B1)", () => {
  it("toHistoryItem 用固定时间戳构建发送记录", () => {
    const item = toHistoryItem(
      { day: 3, sentTo: "李柱延", sentContent: "今天很开心" },
      "2026-06-12T00:00:00.000Z",
    );
    expect(item).toEqual({
      day: 3,
      recipient: "李柱延",
      content: "今天很开心",
      timestamp: "2026-06-12T00:00:00.000Z",
    });
  });

  it("mergeHeartSignalHistory 追加新条目且对 (day,recipient,content) 去重", () => {
    const prev: HeartSignalHistoryItem[] = [
      { day: 1, recipient: "金泳勋", content: "你好", timestamp: "t1" },
    ];
    const merged = mergeHeartSignalHistory(prev, [
      { day: 1, recipient: "金泳勋", content: "你好", timestamp: "t1-dup" }, // 重复
      { day: 2, recipient: "李贤在", content: "晚安", timestamp: "t2" },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[1]).toMatchObject({ day: 2, recipient: "李贤在" });
    expect(prev).toHaveLength(1); // 原数组不变
  });
});
