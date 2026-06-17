/**
 * P0-2 沉浸铁律：模块属性数字泄露扫描测试。
 * 对模块提示词 static 前缀（system prompt）进行字符串扫描，
 * 确认其包含了禁止输出量化数值的规则。
 *
 * 验收标准：
 * - 所有模块 prompt（弹幕/同人/X视角/观察室/论坛）的稳定前缀
 *   中均包含禁止属性数字的规则
 * - 数据面板（StatsContent）作为唯一例外保留
 */
import { describe, it, expect, beforeEach } from "vitest";
import { buildDanmakuMessages } from "@/lib/danmaku";
import { buildFanficMessages } from "@/lib/fanfic";
import { buildXPerspectiveMessages } from "@/lib/xPerspective";
import {
  buildObservationRoomMessages,
  buildForumMessages,
} from "@/lib/dayPrompt";
import { createEmptyDay1Save, createEmptyGameSave } from "@/lib/storage";

function makeGame() {
  const game = createEmptyGameSave();
  game.ex.selectedMaleCast = "金泳勋";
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

describe("P0-2 沉浸铁律：模块禁止输出属性数字", () => {
  describe("danmaku prompt 含禁止属性数字规则", () => {
    const messages = buildDanmakuMessages(makeGame(), makeDay(5));
    const allContent = messages.map((m) => m.content).join("\n");

    it("system prompt 含禁止属性数字的指令", () => {
      const hasProhibition =
        (allContent.includes("禁止") && allContent.includes("数值")) ||
        allContent.includes("量化") ||
        (allContent.includes("看不到") && allContent.includes("数据"));
      expect(hasProhibition).toBe(true);
    });
  });

  describe("fanfic prompt 含禁止属性数字规则", () => {
    const messages = buildFanficMessages(makeGame(), makeDay(5));
    const allContent = messages.map((m) => m.content).join("\n");

    it("system prompt 含禁止属性数字的指令", () => {
      const hasProhibition =
        (allContent.includes("禁止") && allContent.includes("数值")) ||
        allContent.includes("量化") ||
        (allContent.includes("看不到") && allContent.includes("数据"));
      expect(hasProhibition).toBe(true);
    });
  });

  describe("xPerspective prompt 含禁止属性数字规则", () => {
    const messages = buildXPerspectiveMessages(makeGame(), makeDay(5));
    const allContent = messages.map((m) => m.content).join("\n");

    it("system prompt 含禁止量化数值指令", () => {
      const hasProhibition =
        (allContent.includes("禁止") && allContent.includes("数值")) ||
        allContent.includes("量化") ||
        allContent.includes("不是系统数据面板");
      expect(hasProhibition).toBe(true);
    });
  });

  describe("observationRoom prompt 含禁止属性数字规则", () => {
    const messages = buildObservationRoomMessages(makeGame(), makeDay(5));
    const allContent = messages.map((m) => m.content).join("\n");

    it("system prompt 含禁止属性数字的指令", () => {
      const hasProhibition =
        (allContent.includes("禁止") && allContent.includes("数值")) ||
        allContent.includes("量化");
      expect(hasProhibition).toBe(true);
    });
  });

  describe("forum prompt 含禁止属性数字规则", () => {
    const messages = buildForumMessages(makeGame(), makeDay(5));
    const allContent = messages.map((m) => m.content).join("\n");

    it("system prompt 含禁止属性数字的指令", () => {
      const hasProhibition =
        (allContent.includes("禁止") && allContent.includes("数值")) ||
        allContent.includes("量化");
      expect(hasProhibition).toBe(true);
    });
  });
});
