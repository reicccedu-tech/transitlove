/**
 * B6 撞见机制回归（架构）
 *
 * 校验：① 空闲撞见日判定；② forced 能量惩罚绕过 ≤30 当日净变化裁剪
 * （撞见 -20~-35 必须足额作用，不被账本削弱）；③ 惩罚区间。
 */
import { describe, it, expect, beforeEach } from "vitest";
import { GameState } from "@/core/GameState";
import { AttributeUpdater } from "@/core/AttributeUpdater";
import { createEmptyDay1Save } from "@/lib/storage";
import {
  isForcedEncounterDay,
  rollEncounterEnergyPenalty,
  FORCED_ENCOUNTER_DAYS,
  ENCOUNTER_ENERGY_PENALTY,
} from "@/core/ProgramSchedule";

describe("B6 撞见机制", () => {
  beforeEach(() => {
    GameState.getInstance().reset();
  });

  it("空闲撞见日判定正确（Day4/6/9/11/12），非空闲日为 false", () => {
    expect(FORCED_ENCOUNTER_DAYS).toEqual([4, 6, 9, 11, 12]);
    for (const d of [4, 6, 9, 11, 12]) {
      expect(isForcedEncounterDay(d)).toBe(true);
    }
    for (const d of [1, 2, 3, 5, 7, 8, 10, 13, 14, 21]) {
      expect(isForcedEncounterDay(d)).toBe(false);
    }
  });

  it("撞见能量惩罚区间恒在 [-35,-20]", () => {
    for (let i = 0; i < 50; i++) {
      const p = rollEncounterEnergyPenalty();
      expect(p).toBeGreaterThanOrEqual(ENCOUNTER_ENERGY_PENALTY.min);
      expect(p).toBeLessThanOrEqual(ENCOUNTER_ENERGY_PENALTY.max);
    }
  });

  it("forced 撞见惩罚绕过 ≤30 当日净变化裁剪，足额作用", () => {
    const gameState = GameState.getInstance();
    gameState.setCurrentDay(4);
    const save = createEmptyDay1Save(4, "金泳勋");
    save.stats.emotionalEnergy = 80; // 固定基线
    gameState.setDaySave(4, save);

    const updater = new AttributeUpdater();
    // forced -35：非豁免时会被 ≤30 预算裁剪为 -30，forced 必须足额 -35
    const result = updater.applyAiStatChanges(
      4,
      { emotionalEnergy: -35 },
      { forced: true },
    );
    expect(result).not.toBeNull();
    expect(gameState.getDaySave(4)!.stats.emotionalEnergy).toBe(45); // 80-35，未被裁剪
  });

  it("非 forced 同等变化会被 ≤30 裁剪（对照组）", () => {
    const gameState = GameState.getInstance();
    gameState.setCurrentDay(4);
    const save = createEmptyDay1Save(4, "金泳勋");
    save.stats.emotionalEnergy = 80;
    gameState.setDaySave(4, save);

    const updater = new AttributeUpdater();
    updater.applyAiStatChanges(4, { emotionalEnergy: -35 }); // 非 forced
    // ≤30 净变化上限 → 最多 -30 → 80-30=50
    expect(gameState.getDaySave(4)!.stats.emotionalEnergy).toBe(50);
  });
});
