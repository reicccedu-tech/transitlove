import { describe, it, expect } from "vitest";
import {
  toDanmakuEntry,
  addDanmakuEntry,
  getDanmakuByDay,
  buildDanmakuMessages,
  DANMAKU_COUNT,
  type DanmakuAiResponse,
} from "@/lib/danmaku";
import { createEmptyDay1Save } from "@/lib/storage";
import { createEmptyGameSave } from "@/lib/storage";

describe("danmaku · 数据层 (C3)", () => {
  it("toDanmakuEntry 规整并丢弃非法条目 + tone 白名单", () => {
    const resp: DanmakuAiResponse = {
      comments: [
        { user: "嗑糖少女", content: "这俩也太甜了吧", tone: "甜" },
        { user: "", content: "心疼X三秒", tone: "心疼" }, // user 补匿名
        { user: "x", content: "   ", tone: "甜" }, // 空内容→丢弃
        { user: "吃瓜", content: "蹲个后续", tone: "乱填" as never }, // 非法tone→undefined
      ],
    };
    const entry = toDanmakuEntry(resp, 7);
    expect(entry.day).toBe(7);
    expect(entry.comments).toHaveLength(3);
    expect(entry.comments[1].user).toBe("匿名观众");
    expect(entry.comments[2].tone).toBeUndefined();
    expect(entry.timestamp).toBeTruthy();
  });

  it("addDanmakuEntry 同日覆盖、getDanmakuByDay 取回", () => {
    addDanmakuEntry({ day: 3, comments: [{ user: "a", content: "1" }], timestamp: "" });
    addDanmakuEntry({ day: 3, comments: [{ user: "b", content: "2" }], timestamp: "" });
    const got = getDanmakuByDay(3);
    expect(got).toHaveLength(1);
    expect(got[0].content).toBe("2");
    expect(getDanmakuByDay(99)).toEqual([]);
  });

  it("buildDanmakuMessages 三段式 + 沉浸禁词 + 分阶段可见", () => {
    const game = createEmptyGameSave();
    const day = createEmptyDay1Save(5);
    const msgs = buildDanmakuMessages(game, day);
    expect(msgs[0].role).toBe("system");
    const all = msgs.map((m) => m.content).join("\n");
    // 沉浸铁律：禁幕后词出现在指令中（要求模型不得输出）
    expect(all).toContain("禁止出现以下幕后词");
    // Day5 < 8：观众只知姓名+MBTI
    expect(all).toContain("只知道出演者的姓名与MBTI");
    expect(all).toContain(String(DANMAKU_COUNT.min));
  });

  it("Day14+ 弹幕可讨论已公开的X关系", () => {
    const game = createEmptyGameSave();
    const day = createEmptyDay1Save(15);
    const all = buildDanmakuMessages(game, day)
      .map((m) => m.content)
      .join("\n");
    expect(all).toContain("已由节目组陆续公开");
  });
});
