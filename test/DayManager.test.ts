import { describe, it, expect, beforeEach } from "vitest";
import { DayManager, DAY_PHASES } from "@/core/DayManager";
import { GameState } from "@/core/GameState";
import { createEmptyDay1Save } from "@/lib/storage";

describe("DayManager · 阶段与天数推进回归 (E2a)", () => {
  beforeEach(() => {
    GameState.getInstance().reset();
  });

  it("初始处于 morning 阶段", () => {
    const dm = new DayManager();
    expect(dm.getCurrentPhase()).toBe("morning");
    expect(dm.getPhaseIndex()).toBe(0);
  });

  it("advancePhase 顺序推进，末阶段返回 null", () => {
    const dm = new DayManager();
    for (let i = 1; i < DAY_PHASES.length; i++) {
      expect(dm.advancePhase()).toBe(DAY_PHASES[i]);
    }
    expect(dm.advancePhase()).toBeNull();
  });

  it("advanceDay 推进天数并重置阶段、建立新存档", () => {
    const dm = new DayManager();
    dm.advancePhase();
    expect(dm.advanceDay()).toBe(true);
    expect(dm.getCurrentDay()).toBe(2);
    expect(dm.getCurrentPhase()).toBe("morning");
    expect(dm.getDaySave(2)).toBeDefined();
  });

  it("Day21 不能再推进", () => {
    const dm = new DayManager();
    GameState.getInstance().setCurrentDay(21);
    expect(dm.hasNextDay()).toBe(false);
    expect(dm.advanceDay()).toBe(false);
    expect(dm.isFinalDay()).toBe(true);
  });

  it("loadDay 越界返回 false", () => {
    const dm = new DayManager();
    expect(dm.loadDay(0)).toBe(false);
    expect(dm.loadDay(22)).toBe(false);
    expect(dm.loadDay(5)).toBe(true);
    expect(dm.getCurrentDay()).toBe(5);
  });

  it("B1: advanceDay 跨日结转 heartSignalHistory（修复跨日清空）", () => {
    const state = GameState.getInstance();
    const day1 = createEmptyDay1Save(1);
    day1.heartSignalHistory = [
      { day: 1, recipient: "金泳勋", content: "你好", timestamp: "t1" },
    ];
    state.setDaySave(1, day1);

    const dm = new DayManager();
    expect(dm.advanceDay()).toBe(true);

    const day2 = dm.getDaySave(2);
    expect(day2?.heartSignalHistory).toHaveLength(1);
    expect(day2?.heartSignalHistory[0]).toMatchObject({
      day: 1,
      recipient: "金泳勋",
    });
  });
});
