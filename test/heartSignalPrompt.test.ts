import { describe, expect, it } from "vitest";
import { buildReceivedSignalsMessages } from "@/lib/heartSignalPrompt";
import { buildHeartSignalSpec } from "@/lib/heartSignal";
import { parseJsonArrayPayload } from "@/lib/aiJson";
import { createEmptyDay1Save, createEmptyGameSave } from "@/lib/storage";

function makeMessages(day: number, intel: number) {
  const game = createEmptyGameSave();
  game.ex.selectedMaleCast = "金泳勋";
  const save = createEmptyDay1Save(day, "金泳勋");
  save.stats.xIntel = intel;
  const spec = buildHeartSignalSpec({
    day,
    intel,
    xName: "金泳勋",
    rng: () => 0.99, // 确定性：收 3 条
  });
  return { spec, messages: buildReceivedSignalsMessages(game, save, spec) };
}

describe("heartSignalPrompt · 收信提示词 (B1 二阶段)", () => {
  it("system 稳定前缀含沉浸禁令且字节级不变", () => {
    const a = makeMessages(3, 10).messages[0];
    const b = makeMessages(18, 95).messages[0];
    expect(a.role).toBe("system");
    expect(a.content).toContain("禁止出现以下幕后词");
    expect(a.content).toBe(b.content);
  });

  it("user 段注入条数与 intel 线索约束", () => {
    const { spec, messages } = makeMessages(5, 10);
    const user = messages[messages.length - 1].content;
    expect(spec.receivedCount).toBe(3);
    expect(user).toContain("3 条匿名心动短信");
    expect(user).toContain("干扰或模糊信息"); // noise 档约束
    expect(user).toContain("X 身份保密期"); // Day14 前
  });

  it("Day14 后切换为已公开口径", () => {
    const { messages } = makeMessages(15, 95);
    const user = messages[messages.length - 1].content;
    expect(user).toContain("X 关系已公开");
    expect(user).not.toContain("X 身份保密期");
  });
});

describe("aiJson · parseJsonArrayPayload", () => {
  it("解析裸数组与围栏数组", () => {
    expect(parseJsonArrayPayload<{ a: number }>('[{"a":1},{"a":2}]')).toEqual([
      { a: 1 },
      { a: 2 },
    ]);
    expect(
      parseJsonArrayPayload<{ a: number }>('```json\n[{"a":1}]\n```'),
    ).toEqual([{ a: 1 }]);
  });

  it("兼容对象包裹数组（取第一个数组字段）", () => {
    expect(
      parseJsonArrayPayload<number>('{"items":[1,2,3]}'),
    ).toEqual([1, 2, 3]);
  });

  it("无数组时抛错", () => {
    expect(() => parseJsonArrayPayload('{"a":1}')).toThrow();
  });
});
