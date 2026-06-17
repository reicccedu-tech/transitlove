import { describe, it, expect } from "vitest";
import {
  createEmptyDay1Save,
  saveDaySave,
  loadDaySave,
  loadCurrentDayNumber,
  loadCurrentDaySave,
} from "@/lib/storage";

describe("storage · DaySave 读写回归 (E2a, 对齐 A2 单轨化)", () => {
  it("createEmptyDay1Save 给出 v2 单轨结构 + docs/04 初始区间", () => {
    const save = createEmptyDay1Save(1);
    expect(save.version).toBe(2);
    expect(save.day).toBe(1);
    expect(save.stats.currentDay).toBe(1);
    // 心动值按人记录（A2）：heart 为对象，无旧的 xAffection 标量
    expect(typeof save.stats.heart).toBe("object");
    expect(
      (save.stats as unknown as { xAffection?: number }).xAffection,
    ).toBeUndefined();
    // 情感能量 70-85、观众缘 40-60（docs/04 随机初值）
    expect(save.stats.emotionalEnergy).toBeGreaterThanOrEqual(70);
    expect(save.stats.emotionalEnergy).toBeLessThanOrEqual(85);
    expect(save.stats.audienceAffinity).toBeGreaterThanOrEqual(40);
    expect(save.stats.audienceAffinity).toBeLessThanOrEqual(60);
    expect(save.heartSignalHistory).toEqual([]);
  });

  it("saveDaySave 写入后 loadDaySave 能原样取回", () => {
    const save = createEmptyDay1Save(3);
    save.stats.emotionalEnergy = 72;
    save.daySummary = "第三天总结";
    saveDaySave(save);

    const loaded = loadDaySave(3);
    expect(loaded).not.toBeNull();
    expect(loaded?.stats.emotionalEnergy).toBe(72);
    expect(loaded?.daySummary).toBe("第三天总结");
    expect(loaded?.day).toBe(3);
  });

  it("saveDaySave 同步更新 currentDay 指针", () => {
    const save = createEmptyDay1Save(5);
    saveDaySave(save);
    expect(loadCurrentDayNumber()).toBe(5);
    expect(loadCurrentDaySave()?.day).toBe(5);
  });

  it("天数越界写入会被规整到 [1,21]", () => {
    const save = createEmptyDay1Save(1);
    save.stats.currentDay = 99;
    saveDaySave(save);
    expect(loadCurrentDayNumber()).toBe(21);
  });

  it("未写入的天返回 null", () => {
    expect(loadDaySave(7)).toBeNull();
  });
});
