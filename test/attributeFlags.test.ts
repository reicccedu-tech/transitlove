import { describe, it, expect } from "vitest";
import {
  deriveFlags,
  isSwingSettlementDay,
  settleSwingPenalty,
  flagsToPromptText,
} from "@/core/attributeFlags";
import { heartKey } from "@/core/attributeRules";

describe("attributeFlags · 阈值派生 (A3)", () => {
  it("心动 ≥60 明确好感、≥80 深度吸引", () => {
    const flags = deriveFlags({
      [heartKey("金泳勋")]: 82,
      [heartKey("李贤在")]: 60,
      [heartKey("李柱延")]: 40,
      emotionalEnergy: 78,
      audienceAffinity: 52,
    });
    expect(flags.heartClear.sort()).toEqual(["李贤在", "金泳勋"].sort());
    expect(flags.heartDeep).toEqual(["金泳勋"]);
  });

  it("对多人心动≥60 触发摇摆", () => {
    const flags = deriveFlags({
      [heartKey("金泳勋")]: 70,
      [heartKey("李贤在")]: 65,
      emotionalEnergy: 78,
      audienceAffinity: 52,
    });
    expect(flags.swinging).toBe(true);
  });

  it("单人≥60 不触发摇摆", () => {
    const flags = deriveFlags({
      [heartKey("金泳勋")]: 70,
      [heartKey("李贤在")]: 30,
      emotionalEnergy: 78,
      audienceAffinity: 52,
    });
    expect(flags.swinging).toBe(false);
  });

  it("能量低落/危机、观众缘高/低阈值", () => {
    expect(deriveFlags({ emotionalEnergy: 40, audienceAffinity: 70 })).toMatchObject({
      energyLow: true,
      energyCrisis: false,
      popularHigh: true,
      popularLow: false,
    });
    expect(deriveFlags({ emotionalEnergy: 20, audienceAffinity: 30 })).toMatchObject({
      energyLow: true,
      energyCrisis: true,
      popularHigh: false,
      popularLow: true,
    });
    expect(deriveFlags({ emotionalEnergy: 50, audienceAffinity: 52 })).toMatchObject({
      energyLow: false,
      energyCrisis: false,
      popularHigh: false,
      popularLow: false,
    });
  });
});

describe("attributeFlags · 摇摆 7 天周期结算 (A3)", () => {
  it("仅 Day7/14/21 为结算日", () => {
    expect(isSwingSettlementDay(7)).toBe(true);
    expect(isSwingSettlementDay(14)).toBe(true);
    expect(isSwingSettlementDay(21)).toBe(true);
    expect(isSwingSettlementDay(6)).toBe(false);
    expect(isSwingSettlementDay(1)).toBe(false);
    expect(isSwingSettlementDay(0)).toBe(false);
  });

  it("摇摆 + 结算日 → 能量 -5；非结算日或不摇摆 → 0", () => {
    const swinging = deriveFlags({
      [heartKey("a")]: 70,
      [heartKey("b")]: 70,
      emotionalEnergy: 78,
    });
    const single = deriveFlags({ [heartKey("a")]: 70, emotionalEnergy: 78 });
    expect(settleSwingPenalty(swinging, 7)).toBe(-5);
    expect(settleSwingPenalty(swinging, 8)).toBe(0);
    expect(settleSwingPenalty(single, 7)).toBe(0);
  });
});

describe("attributeFlags · 提示词渲染 (A3)", () => {
  it("渲染节目数据口径文本，无幕后词", () => {
    const flags = deriveFlags({
      [heartKey("金泳勋")]: 82,
      [heartKey("李贤在")]: 65,
      emotionalEnergy: 18,
      audienceAffinity: 25,
    });
    const text = flagsToPromptText(flags);
    expect(text).toContain("深度吸引");
    expect(text).toContain("退宿边缘");
    expect(text).toContain("负面声音");
    expect(text).not.toMatch(/AI|模型|系统|Prompt|提示词/i);
  });

  it("无任何标志时返回空串", () => {
    expect(
      flagsToPromptText(deriveFlags({ emotionalEnergy: 50, audienceAffinity: 52 })),
    ).toBe("");
  });
});
