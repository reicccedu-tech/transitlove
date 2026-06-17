import { describe, expect, it, vi } from "vitest";
import {
  createEmptyAnonymousXChat,
  getEligibleDateTargets,
  isAnonymousXChatComplete,
  isDateTargetSelected,
  resolveDateTargetX,
} from "@/lib/anonymousXChat";
import {
  buildAnonymousXReplyMessages,
  getStableAnonymousXPrefixForTest,
} from "@/lib/anonymousXChatPrompt";
import { getMaleCastNames } from "@/lib/characterRegistry";
import { createEmptyDay1Save, createEmptyGameSave } from "@/lib/storage";

vi.mock("@/core/XSystem", () => ({
  getXForPerson: (name: string) => {
    const map: Record<string, string> = {
      金泳勋: "姜素拉",
      李贤在: "玩家",
      林屿: "韩智敏",
    };
    return map[name] ?? null;
  },
}));

describe("anonymousXChat · B4 数据层", () => {
  it("getEligibleDateTargets 排除玩家自己的 X", () => {
    const all = getMaleCastNames();
    const eligible = getEligibleDateTargets("金泳勋");
    expect(eligible).not.toContain("金泳勋");
    expect(eligible.length).toBe(all.length - 1);
  });

  it("resolveDateTargetX 返回约会对象的前任", () => {
    expect(resolveDateTargetX("李贤在")).toBe("玩家");
    expect(resolveDateTargetX("金泳勋")).toBe("姜素拉");
    expect(resolveDateTargetX("")).toBeNull();
  });

  it("完成态判定：需 dateTarget + question + reply", () => {
    expect(isDateTargetSelected(undefined)).toBe(false);
    expect(isDateTargetSelected({ dateTarget: "林屿", question: "", reply: "" })).toBe(
      true,
    );
    expect(
      isAnonymousXChatComplete({
        dateTarget: "林屿",
        question: "他最近怎么样？",
        reply: "别问了。",
      }),
    ).toBe(true);
    expect(
      isAnonymousXChatComplete({
        dateTarget: "林屿",
        question: "他最近怎么样？",
        reply: "",
      }),
    ).toBe(false);
  });

  it("createEmptyAnonymousXChat 初始为空串", () => {
    expect(createEmptyAnonymousXChat()).toEqual({
      dateTarget: "",
      question: "",
      reply: "",
    });
  });
});

describe("anonymousXChatPrompt · B4 提示词", () => {
  it("system 稳定前缀含沉浸禁令且字节级不变", () => {
    const game = createEmptyGameSave();
    game.ex.selectedMaleCast = "金泳勋";
    const chat = {
      dateTarget: "李贤在",
      question: "他还会想起我吗？",
      reply: "",
    };
    const a = buildAnonymousXReplyMessages(game, chat, 2)[0];
    const b = buildAnonymousXReplyMessages(game, chat, 18)[0];
    expect(a.role).toBe("system");
    expect(a.content).toContain("禁止出现以下幕后词");
    expect(a.content).toBe(getStableAnonymousXPrefixForTest());
    expect(a.content).toBe(b.content);
  });

  it("user 段注入提问与 Day14 前保密口径", () => {
    const game = createEmptyGameSave();
    game.player.name = "测试玩家";
    const chat = {
      dateTarget: "金泳勋",
      question: "你们为什么分手？",
      reply: "",
    };
    const messages = buildAnonymousXReplyMessages(game, chat, 2);
    const user = messages[messages.length - 1].content;
    expect(user).toContain("你们为什么分手？");
    expect(user).toContain("金泳勋");
    expect(user).toContain("X 身份保密期");
    expect(user).toContain("姜素拉");
  });

  it("Day14 后切换为已公开口径", () => {
    const game = createEmptyGameSave();
    const chat = {
      dateTarget: "金泳勋",
      question: "还好吗？",
      reply: "",
    };
    const user = buildAnonymousXReplyMessages(game, chat, 15)[1].content;
    expect(user).toContain("X 关系已公开");
    expect(user).not.toContain("X 身份保密期");
  });
});

describe("dayTypes · AnonymousXChat 存档字段", () => {
  it("DaySave 可携带 anonymousXChat 且 roundtrip", () => {
    const save = createEmptyDay1Save(2, "金泳勋");
    save.anonymousXChat = {
      dateTarget: "李贤在",
      question: "他对你还有感情吗？",
      reply: "这个问题不该由我来回答。",
    };
    expect(save.anonymousXChat.dateTarget).toBe("李贤在");
    expect(JSON.parse(JSON.stringify(save)).anonymousXChat.reply).toContain(
      "不该",
    );
  });
});
