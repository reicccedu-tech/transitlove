import { beforeEach, describe, expect, it } from "vitest";
import {
  XPERSPECTIVE_LENGTH,
  XPERSPECTIVE_MAX_TOKENS,
  XPERSPECTIVE_STORAGE_KEY,
  addXPerspectiveEntry,
  buildXPerspectiveMessages,
  getLatestXPerspective,
  getXPerspectivesByDay,
  loadXPerspectiveStore,
  toXPerspectiveEntry,
} from "@/lib/xPerspective";
import { createEmptyDay1Save, createEmptyGameSave } from "@/lib/storage";

function makeGame() {
  const game = createEmptyGameSave();
  game.ex.selectedMaleCast = "金泳勋";
  game.ex.breakupReason = "异地与沉默";
  return game;
}

function makeDay(day: number) {
  const save = createEmptyDay1Save(day, "金泳勋");
  save.daySummary = "今天的录制充满暗涌。";
  return save;
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("xPerspective · 提示词构建 (B5, docs/06 §模块按钮)", () => {
  it("输出 system 稳定前缀 + user 动态尾段", () => {
    const messages = buildXPerspectiveMessages(makeGame(), makeDay(5));
    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(messages[0].role).toBe("system");
    expect(messages[messages.length - 1].role).toBe("user");
  });

  it("沉浸铁律：稳定前缀含幕后词禁令与节目内口径", () => {
    const [system] = buildXPerspectiveMessages(makeGame(), makeDay(3));
    expect(system.content).toContain("禁止出现以下幕后词");
    expect(system.content).toContain("换乘恋爱");
    expect(system.content).toContain("X视角");
  });

  it("稳定前缀字节级不变（不随天数/模式变化，保住前缀缓存）", () => {
    const a = buildXPerspectiveMessages(makeGame(), makeDay(2), "daily")[0];
    const b = buildXPerspectiveMessages(makeGame(), makeDay(20), "detailed")[0];
    expect(a.content).toBe(b.content);
  });

  it("A5 信息分阶段：Day14 前后保密口径不同", () => {
    const before = buildXPerspectiveMessages(makeGame(), makeDay(7));
    const after = buildXPerspectiveMessages(makeGame(), makeDay(15));
    const beforeUser = before[before.length - 1].content;
    const afterUser = after[after.length - 1].content;
    expect(beforeUser).toContain("X身份尚未公开");
    expect(afterUser).toContain("X关系已由节目组公开");
  });

  it("模式区分：daily 速写 / detailed 详细版字数要求注入", () => {
    const daily = buildXPerspectiveMessages(makeGame(), makeDay(5), "daily");
    const detailed = buildXPerspectiveMessages(
      makeGame(),
      makeDay(5),
      "detailed",
    );
    const dailyUser = daily[daily.length - 1].content;
    const detailedUser = detailed[detailed.length - 1].content;
    expect(dailyUser).toContain(
      `${XPERSPECTIVE_LENGTH.daily.min}-${XPERSPECTIVE_LENGTH.daily.max} 字`,
    );
    expect(detailedUser).toContain(
      `${XPERSPECTIVE_LENGTH.detailed.min}-${XPERSPECTIVE_LENGTH.detailed.max} 字`,
    );
    expect(XPERSPECTIVE_MAX_TOKENS.detailed).toBeGreaterThan(
      XPERSPECTIVE_MAX_TOKENS.daily,
    );
  });

  it("动态尾段携带 X 身份与当天事实基础", () => {
    const messages = buildXPerspectiveMessages(makeGame(), makeDay(5));
    const user = messages[messages.length - 1].content;
    expect(user).toContain("金泳勋");
    expect(user).toContain("异地与沉默");
    expect(user).toContain("今天的录制充满暗涌。");
    expect(user).toContain("禁止预告未来");
  });
});

describe("xPerspective · 存取层 (B5)", () => {
  it("空存储返回空 entries", () => {
    expect(loadXPerspectiveStore().entries).toEqual([]);
  });

  it("add → getByDay / getLatest 闭环", () => {
    addXPerspectiveEntry(
      toXPerspectiveEntry({ content: "Day3速写", mood: "压抑" }, 3, "daily"),
    );
    addXPerspectiveEntry(
      toXPerspectiveEntry(
        { content: "Day3详细", mood: "动摇" },
        3,
        "detailed",
      ),
    );
    addXPerspectiveEntry(
      toXPerspectiveEntry({ content: "Day4速写", mood: "克制" }, 4, "daily"),
    );

    expect(getXPerspectivesByDay(3)).toHaveLength(2);
    expect(getXPerspectivesByDay(4)).toHaveLength(1);
    expect(getLatestXPerspective()?.content).toBe("Day4速写");
    expect(getLatestXPerspective("detailed")?.content).toBe("Day3详细");
    // 持久化落在专属 key
    expect(window.localStorage.getItem(XPERSPECTIVE_STORAGE_KEY)).toContain(
      "Day3详细",
    );
  });

  it("损坏数据时安全降级为空存储", () => {
    window.localStorage.setItem(XPERSPECTIVE_STORAGE_KEY, "{not-json");
    expect(loadXPerspectiveStore().entries).toEqual([]);
  });
});
