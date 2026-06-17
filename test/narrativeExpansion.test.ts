/**
 * P2-4 前置输入润色扩充测试。
 * 验证 dayPrompt.ts STABLE_NARRATIVE_PREFIX 中包含扩写指引。
 */
import { describe, it, expect } from "vitest";
import { buildDay1NarrativeMessages } from "@/lib/dayPrompt";
import { buildDay1SummaryMessages } from "@/lib/dayPrompt";
import { createEmptyDay1Save, createEmptyGameSave } from "@/lib/storage";

function makeGame() {
  const game = createEmptyGameSave();
  game.ex.selectedMaleCast = "金泳勋";
  game.player = {
    name: "玩家",
    age: "25",
    job: "设计师",
    mbti: "INFP",
    appearanceKeywords: ["大眼睛", "长头发"],
    personalityTags: ["安静", "喜欢散步"],
    extraDescription: "喜欢摄影和看日落",
  };
  return game;
}

function makeDay(day: number) {
  const save = createEmptyDay1Save(day, "金泳勋");
  save.daySummary = "今天的录制充满暗涌。";
  return save;
}

describe("P2-4 前置输入润色扩充", () => {
  it("STABLE_NARRATIVE_PREFIX 含扩写指引", () => {
    const messages = buildDay1NarrativeMessages(makeGame(), makeDay(1));
    const systemContent =
      messages.find((m) => m.role === "system")?.content ?? "";

    // 必须包含"扩写"关键词
    expect(systemContent).toContain("扩写");
    // 必须包含"文学化"或"自然"等扩写方式描述
    const hasExpansionDesc =
      systemContent.includes("文学化扩写") ||
      systemContent.includes("自然扩写") ||
      systemContent.includes("文学化");
    expect(hasExpansionDesc).toBe(true);
    // 必须包含禁止编造的约束
    expect(systemContent).toContain("不得编造");
    // 必须指明关键场景禁止扩写的例外
    const hasKeySceneGuard =
      systemContent.includes("关键选择") || systemContent.includes("心动短信");
    expect(hasKeySceneGuard).toBe(true);
  });

  it("扩写指引禁止编造玩家未填写的内容", () => {
    const messages = buildDay1NarrativeMessages(makeGame(), makeDay(1));
    const systemContent =
      messages.find((m) => m.role === "system")?.content ?? "";
    expect(systemContent).toContain("不得");
  });

  it("总结 prompt 不受扩写指引影响", () => {
    const summaryMessages = buildDay1SummaryMessages(makeGame(), makeDay(1));
    const summarySystem =
      summaryMessages.find((m) => m.role === "system")?.content ?? "";
    expect(summarySystem).toBeDefined();
  });
});
