import { describe, it, expect, beforeEach } from "vitest";
import { AttributeUpdater } from "@/core/AttributeUpdater";
import { GameState } from "@/core/GameState";
import { createEmptyDay1Save } from "@/lib/storage";

describe("AttributeUpdater · 现状行为回归 (E2a, 对齐 A2 单轨化)", () => {
  beforeEach(() => {
    GameState.getInstance().reset();
  });

  it("updateGlobalStats 增量累加并 clamp 到 [0,100]", () => {
    const updater = new AttributeUpdater();
    const before = GameState.getInstance().getGlobalStats().emotionalEnergy;
    const result = updater.updateGlobalStats({ emotionalEnergy: 5 });
    expect(result.emotionalEnergy).toBe(Math.min(100, before + 5));

    const overflow = updater.updateGlobalStats({ emotionalEnergy: 1000 });
    expect(overflow.emotionalEnergy).toBe(100);
  });

  it("updateDayStats 对不存在的天返回 null", () => {
    const updater = new AttributeUpdater();
    expect(updater.updateDayStats(2, { emotionalEnergy: 5 })).toBeNull();
  });

  it("updateDayStats 对已存在的天做增量更新", () => {
    const state = GameState.getInstance();
    const save = createEmptyDay1Save(1);
    save.stats.emotionalEnergy = 50; // 固定基线避免随机
    state.setDaySave(1, save);

    const updater = new AttributeUpdater();
    const updated = updater.updateDayStats(1, { emotionalEnergy: 10 });
    expect(updated?.emotionalEnergy).toBe(60);
  });

  it("心动值按人增量累加并 clamp（A2 单轨）", () => {
    const updater = new AttributeUpdater();
    const base = createEmptyDay1Save(1).stats;
    base.heart = { 金泳勋: 35, 李贤在: 0 };
    const next = updater.applyStatChanges(base, {
      heart: { 金泳勋: 20, 李贤在: -10 },
    });
    expect(next.heart["金泳勋"]).toBe(55);
    expect(next.heart["李贤在"]).toBe(0); // clamp 下限
    // highestAffectionTarget 由 heart 派生
    expect(next.highestAffectionTarget).toBe("金泳勋");
    // 原对象不被改动
    expect(base.heart["金泳勋"]).toBe(35);
  });

  it("applyStatChanges 标量增量不依赖存档", () => {
    const updater = new AttributeUpdater();
    const base = createEmptyDay1Save(1).stats;
    base.audienceAffinity = 50;
    const next = updater.applyStatChanges(base, { audienceAffinity: -10 });
    expect(next.audienceAffinity).toBe(40);
  });
});
