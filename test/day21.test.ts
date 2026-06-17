/**
 * P0-4 日程安排测试：验证 Day21 不包含心动短信步骤。
 */
import { describe, it, expect } from "vitest";
import { getDaySchedule } from "@/core/ProgramSchedule";
import { buildDailyFlowSteps } from "@/lib/dailyFlowSteps";

describe("P0-4 Day21 移除心动短信", () => {
  it("Day21 requiredSegments 不包含心动短信", () => {
    const s21 = getDaySchedule(21);
    expect(s21).toBeDefined();
    expect(s21!.requiredSegments.some((seg) => seg.includes("心动短信"))).toBe(
      false,
    );
  });

  it("Day20 requiredSegments 仍包含心动短信", () => {
    const s20 = getDaySchedule(20);
    expect(s20).toBeDefined();
    expect(s20!.requiredSegments.some((seg) => seg.includes("心动短信"))).toBe(
      true,
    );
  });

  it("buildDailyFlowSteps(21) 不产生 heartSignal 步骤", () => {
    const s21 = getDaySchedule(21);
    const steps = buildDailyFlowSteps(s21, 21);
    const heartSteps = steps.filter((s) => s.kind === "heartSignal");
    expect(heartSteps).toHaveLength(0);
  });

  it("buildDailyFlowSteps(20) 仍产出 heartSignal 步骤", () => {
    const s20 = getDaySchedule(20);
    const steps = buildDailyFlowSteps(s20, 20);
    const heartSteps = steps.filter((s) => s.kind === "heartSignal");
    expect(heartSteps).toHaveLength(1);
  });

  it("Day21 最终步骤为 summary（节目总结）", () => {
    const s21 = getDaySchedule(21);
    const steps = buildDailyFlowSteps(s21, 21);
    const lastStep = steps[steps.length - 1];
    expect(lastStep.kind).toBe("summary");
  });
});
