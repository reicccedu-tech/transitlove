import { describe, it, expect } from "vitest";
import {
  runDefensePipeline,
  validateChange,
} from "@/core/attributeDefense";
import { createEmptyLedger, getEntry } from "@/core/attributeLedger";
import { heartKey } from "@/core/attributeRules";

const baseState = (): Record<string, number> => ({
  emotionalEnergy: 78,
  audienceAffinity: 52,
  xIntel: 0,
  [heartKey("金泳勋")]: 35,
});

describe("attributeDefense · schema 校验 (A3)", () => {
  it("接受合法键 + 有限数字", () => {
    expect(validateChange({ key: "emotionalEnergy", delta: -5 })).toBe(true);
    expect(validateChange({ key: heartKey("金泳勋"), delta: 8 })).toBe(true);
  });

  it("丢弃未知键 / NaN / Infinity / 非数字", () => {
    expect(validateChange({ key: "unknownAttr", delta: 5 })).toBe(false);
    expect(validateChange({ key: "emotionalEnergy", delta: NaN })).toBe(false);
    expect(validateChange({ key: "emotionalEnergy", delta: Infinity })).toBe(
      false,
    );
    expect(
      validateChange({
        key: "emotionalEnergy",
        delta: "5" as unknown as number,
      }),
    ).toBe(false);
  });

  it("管线丢弃非法提案并记审计，不污染状态/账本", () => {
    const state = baseState();
    const r = runDefensePipeline(state, createEmptyLedger(), [
      { key: "bogus", delta: 10 },
      { key: "emotionalEnergy", delta: NaN },
    ]);
    expect(r.nextState).toEqual(state);
    expect(r.ledger).toEqual({});
    expect(r.audit.every((a) => a.stages.includes("rejected-schema"))).toBe(
      true,
    );
  });
});

describe("attributeDefense · 单笔区间截断 (A3)", () => {
  it("超出单笔区间的提案按区间表截断", () => {
    // xIntel 单笔区间 [-10, 40]，提案 +60 → 截断为 +40
    const r = runDefensePipeline(baseState(), createEmptyLedger(), [
      { key: "xIntel", delta: 60 },
    ]);
    // 40 仍超过当日 30 净预算 → 再缩放到 30
    expect(r.audit[0].stages).toContain("clamped-range");
    expect(r.nextState["xIntel"]).toBe(30);
  });
});

describe("attributeDefense · 账本裁剪与比例缩放 (A3)", () => {
  it("超出当日剩余预算按剩余预算缩放，保留方向，不截断置零", () => {
    // heart 单笔区间 [-25,20]；先用掉 20 预算
    const state = baseState();
    const r1 = runDefensePipeline(state, createEmptyLedger(), [
      { key: heartKey("金泳勋"), delta: 20 },
    ]);
    expect(r1.nextState[heartKey("金泳勋")]).toBe(55); // 35+20
    expect(getEntry(r1.ledger, heartKey("金泳勋")).absAccum).toBe(20);

    // 第二笔 +20，剩余预算只剩 10 → 缩放为 +10（而非 0）
    const r2 = runDefensePipeline(r1.nextState, r1.ledger, [
      { key: heartKey("金泳勋"), delta: 20 },
    ]);
    expect(r2.audit[0].stages).toContain("scaled-budget");
    expect(r2.nextState[heartKey("金泳勋")]).toBe(65); // 55+10
    expect(getEntry(r2.ledger, heartKey("金泳勋")).absAccum).toBe(30);
  });

  it("达 2 次/天上限后丢弃后续非豁免变化", () => {
    const state = baseState();
    const ledger = createEmptyLedger();
    // 两笔小变化用满次数（各 +5）
    const a = runDefensePipeline(state, ledger, [
      { key: "audienceAffinity", delta: 5 },
    ]);
    const b = runDefensePipeline(a.nextState, a.ledger, [
      { key: "audienceAffinity", delta: 5 },
    ]);
    expect(getEntry(b.ledger, "audienceAffinity").count).toBe(2);

    const c = runDefensePipeline(b.nextState, b.ledger, [
      { key: "audienceAffinity", delta: 5 },
    ]);
    expect(c.audit[0].stages).toContain("dropped-count");
    expect(c.nextState["audienceAffinity"]).toBe(
      b.nextState["audienceAffinity"],
    ); // 无变化
  });

  it("次数判断先于预算：满 2 次即 dropped-count", () => {
    const state = baseState();
    const r1 = runDefensePipeline(state, createEmptyLedger(), [
      { key: "audienceAffinity", delta: 12 },
    ]);
    const r2 = runDefensePipeline(r1.nextState, r1.ledger, [
      { key: "audienceAffinity", delta: 12 },
    ]);
    // 此时 absAccum=24, count=2 → 次数已满
    const r3 = runDefensePipeline(r2.nextState, r2.ledger, [
      { key: "audienceAffinity", delta: 12 },
    ]);
    expect(r3.audit[0].stages).toContain("dropped-count");
  });

  it("账本跨多次管线调用累计（剧情 + 总结两条路径共账本）", () => {
    const state = baseState();
    const story = runDefensePipeline(state, createEmptyLedger(), [
      { key: "emotionalEnergy", delta: 12 },
    ]);
    const summary = runDefensePipeline(story.nextState, story.ledger, [
      { key: "emotionalEnergy", delta: 12 },
    ]);
    expect(getEntry(summary.ledger, "emotionalEnergy").count).toBe(2);
    expect(getEntry(summary.ledger, "emotionalEnergy").absAccum).toBe(24);
  });
});

describe("attributeDefense · 强制事件豁免 (A3)", () => {
  it("forced 绕过 ≤30 净变化上限与次数上限，不计入账本", () => {
    // 撞见机制 emotionalEnergy -35（单笔区间下限 -35），forced 豁免
    const state = baseState(); // emotionalEnergy 78
    const r = runDefensePipeline(state, createEmptyLedger(), [
      { key: "emotionalEnergy", delta: -35, forced: true, reason: "撞见机制" },
    ]);
    expect(r.audit[0].stages).toContain("exempt-forced");
    expect(r.nextState["emotionalEnergy"]).toBe(43); // 78-35
    // 不计入预算账本
    expect(getEntry(r.ledger, "emotionalEnergy")).toEqual({
      count: 0,
      absAccum: 0,
    });
  });

  it("豁免变化之后，普通变化仍享有完整当日预算", () => {
    const state = baseState();
    const forced = runDefensePipeline(state, createEmptyLedger(), [
      { key: "emotionalEnergy", delta: -35, forced: true },
    ]);
    const normal = runDefensePipeline(forced.nextState, forced.ledger, [
      { key: "emotionalEnergy", delta: -30 },
    ]);
    expect(normal.audit[0].stages).not.toContain("scaled-budget");
    expect(normal.nextState["emotionalEnergy"]).toBe(13); // 43-30
  });
});

describe("attributeDefense · 0-100 边界截断 (A3)", () => {
  it("应用后超界被 clamp，并标记 clamped-bound", () => {
    const state = { emotionalEnergy: 5 };
    const r = runDefensePipeline(state, createEmptyLedger(), [
      { key: "emotionalEnergy", delta: -20, forced: true },
    ]);
    expect(r.nextState["emotionalEnergy"]).toBe(0);
    expect(r.audit[0].applied).toBe(-5); // 实际净变化只有 -5
    expect(r.audit[0].stages).toContain("clamped-bound");
  });
});
