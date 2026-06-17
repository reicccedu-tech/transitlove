import { describe, it, expect } from "vitest";
import {
  createEmptyLedger,
  getEntry,
  remainingBudget,
  remainingChanges,
  isCountExhausted,
  recordChange,
  cloneLedger,
} from "@/core/attributeLedger";
import { DAILY_NET_CAP, heartKey } from "@/core/attributeRules";

describe("attributeLedger · 账本累计 (A3)", () => {
  it("空账本：剩余预算=30、剩余次数=2", () => {
    const l = createEmptyLedger();
    expect(remainingBudget(l, "emotionalEnergy")).toBe(DAILY_NET_CAP);
    expect(remainingChanges(l, "emotionalEnergy")).toBe(2);
    expect(getEntry(l, "emotionalEnergy")).toEqual({ count: 0, absAccum: 0 });
  });

  it("recordChange 不可变更新：递增次数与绝对值累计", () => {
    const l0 = createEmptyLedger();
    const l1 = recordChange(l0, "emotionalEnergy", -12);
    expect(l0).toEqual({}); // 原账本不变
    expect(getEntry(l1, "emotionalEnergy")).toEqual({ count: 1, absAccum: 12 });

    const l2 = recordChange(l1, "emotionalEnergy", 8);
    expect(getEntry(l2, "emotionalEnergy")).toEqual({ count: 2, absAccum: 20 });
    expect(remainingBudget(l2, "emotionalEnergy")).toBe(10);
    expect(isCountExhausted(l2, "emotionalEnergy")).toBe(true);
  });

  it("0 或非有限增量不改动账本", () => {
    const l0 = createEmptyLedger();
    expect(recordChange(l0, "emotionalEnergy", 0)).toBe(l0);
    expect(recordChange(l0, "emotionalEnergy", NaN)).toBe(l0);
  });

  it("按人记录的心动值键独立计账", () => {
    let l = createEmptyLedger();
    l = recordChange(l, heartKey("金泳勋"), 8);
    expect(getEntry(l, heartKey("金泳勋")).absAccum).toBe(8);
    expect(getEntry(l, heartKey("李贤在")).absAccum).toBe(0);
  });

  it("cloneLedger 产生独立副本", () => {
    const l1 = recordChange(createEmptyLedger(), "audienceAffinity", 5);
    const c = cloneLedger(l1);
    c["audienceAffinity"].absAccum = 999;
    expect(getEntry(l1, "audienceAffinity").absAccum).toBe(5);
  });
});
