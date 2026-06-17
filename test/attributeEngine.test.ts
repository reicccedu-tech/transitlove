import { describe, it, expect } from "vitest";
import {
  dayStatsToState,
  statChangesToRawChanges,
  applyStateToDayStats,
  applyDefendedStatChanges,
  applySwingSettlement,
} from "@/core/attributeEngine";
import { heartKey } from "@/core/attributeRules";
import { DayStats } from "@/types/dayTypes";

const makeStats = (over: Partial<DayStats> = {}): DayStats => ({
  currentDay: 1,
  heart: { 金泳勋: 35, 李贤在: 0 },
  emotionalEnergy: 78,
  xIntel: 0,
  audienceAffinity: 52,
  trust: 50,
  jealousy: 0,
  highestAffectionTarget: "金泳勋",
  ...over,
});

describe("attributeEngine · 适配器 (A3 集成)", () => {
  it("dayStatsToState 展开 heart 为 heart:<name> 扁平键", () => {
    const state = dayStatsToState(makeStats());
    expect(state[heartKey("金泳勋")]).toBe(35);
    expect(state["emotionalEnergy"]).toBe(78);
    expect(state["audienceAffinity"]).toBe(52);
  });

  it("statChangesToRawChanges 拆分 heart 增量表与标量", () => {
    const raw = statChangesToRawChanges({
      heart: { 金泳勋: 8, 李贤在: -3 },
      emotionalEnergy: -5,
    });
    expect(raw).toContainEqual({
      key: heartKey("金泳勋"),
      delta: 8,
      forced: false,
    });
    expect(raw).toContainEqual({
      key: heartKey("李贤在"),
      delta: -3,
      forced: false,
    });
    expect(raw).toContainEqual({
      key: "emotionalEnergy",
      delta: -5,
      forced: false,
    });
  });

  it("forcedKeys 仅标注指定键为强制", () => {
    const raw = statChangesToRawChanges(
      { emotionalEnergy: -35, audienceAffinity: 5 },
      { forcedKeys: ["emotionalEnergy"] },
    );
    expect(raw.find((c) => c.key === "emotionalEnergy")?.forced).toBe(true);
    expect(raw.find((c) => c.key === "audienceAffinity")?.forced).toBe(false);
  });

  it("applyStateToDayStats 回填并派生 highestAffectionTarget", () => {
    const base = makeStats();
    const state = dayStatsToState(base);
    state[heartKey("李贤在")] = 90;
    const next = applyStateToDayStats(state, base);
    expect(next.heart["李贤在"]).toBe(90);
    expect(next.highestAffectionTarget).toBe("李贤在");
  });
});

describe("attributeEngine · 高层结算 (A3 集成)", () => {
  it("AI 提案经管线落到 DayStats：超预算缩放 + 派生标志 + 账本累计", () => {
    const stats = makeStats({ heart: { 金泳勋: 35 } });
    // 金泳勋 +20（单笔上限 20，预算上限 30）
    const r1 = applyDefendedStatChanges(stats, undefined, {
      heart: { 金泳勋: 20 },
    });
    expect(r1.stats.heart["金泳勋"]).toBe(55);

    // 再 +20，剩余预算 10 → 缩放为 +10
    const r2 = applyDefendedStatChanges(r1.stats, r1.ledger, {
      heart: { 金泳勋: 20 },
    });
    expect(r2.stats.heart["金泳勋"]).toBe(65);
    expect(r2.audit[0].stages).toContain("scaled-budget");
  });

  it("非法 heart 增量（NaN）被 schema 丢弃", () => {
    const stats = makeStats();
    const r = applyDefendedStatChanges(stats, undefined, {
      heart: { 金泳勋: NaN as unknown as number },
    });
    expect(r.stats.heart["金泳勋"]).toBe(35); // 未变
  });

  it("forced 撞见扣能量绕过裁剪并派生 energyLow/危机标志", () => {
    const stats = makeStats({ emotionalEnergy: 50 });
    const r = applyDefendedStatChanges(
      stats,
      undefined,
      { emotionalEnergy: -35 },
      { forced: true },
    );
    expect(r.stats.emotionalEnergy).toBe(15); // 50-35，未被 ≤30 削弱
    expect(r.flags.energyLow).toBe(true);
    expect(r.flags.energyCrisis).toBe(true);
  });

  it("摇摆周期结算：Day7 + 多人心动≥60 → 能量 -5", () => {
    const stats = makeStats({
      heart: { 金泳勋: 70, 李贤在: 65 },
      emotionalEnergy: 80,
    });
    const r = applySwingSettlement(stats, undefined, 7);
    expect(r.flags.swinging).toBe(true);
    expect(r.stats.emotionalEnergy).toBe(75);
  });

  it("摇摆周期结算：非结算日无副作用", () => {
    const stats = makeStats({
      heart: { 金泳勋: 70, 李贤在: 65 },
      emotionalEnergy: 80,
    });
    const r = applySwingSettlement(stats, undefined, 8);
    expect(r.stats.emotionalEnergy).toBe(80);
  });
});
