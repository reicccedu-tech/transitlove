/**
 * 每日循环集成冒烟（E1a 回归护栏 · 架构）
 *
 * 用 mock AI 提案驱动 Day1→Day3 的核心循环逻辑（storage + DayManager +
 * AttributeUpdater 防御管线 + dayPrompt 三段式 + A6 每日纪要），在 E1a 把
 * DailyFlow 拆成 hooks 之前/之后都必须保持以下不变式：
 *   - 所有属性恒在 [0,100]，心动值按人记录；highestAffectionTarget 由 heart 派生；
 *   - AI statChanges 走五步防御管线（applyAiStatChanges），单笔超区间被截断、超日预算被缩放；
 *   - 每日纪要随存档持久化，collectPriorDigests 能按天取回；
 *   - 上下文三段式：稳定前缀跨天字节级不变，当日信息/抢话在动态尾段；Day N 含 Day1..N-1 纪要。
 *
 * 这是 DailyFlow hooks 抽离的回归基线：抽离后行为不得回退。
 */
import { describe, it, expect, beforeEach } from "vitest";
import { GameState } from "@/core/GameState";
import { AttributeUpdater } from "@/core/AttributeUpdater";
import { DayManager } from "@/core/DayManager";
import {
  createEmptyGameSave,
  createEmptyDay1Save,
  saveDaySave,
  loadDaySave,
  collectPriorDigests,
} from "@/lib/storage";
import {
  buildDay1NarrativeMessages,
  buildDay1SummaryMessages,
} from "@/lib/dayPrompt";
import { getMaleCastNames } from "@/lib/characterRegistry";
import type { DayStats } from "@/types/dayTypes";

const SCALAR_KEYS: (keyof DayStats)[] = [
  "emotionalEnergy",
  "xIntel",
  "audienceAffinity",
  "trust",
  "jealousy",
];

function expectStatsInBounds(stats: DayStats) {
  for (const v of Object.values(stats.heart)) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(100);
  }
  for (const k of SCALAR_KEYS) {
    const v = stats[k] as number;
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(100);
  }
}

function makeGame() {
  const game = createEmptyGameSave();
  game.player.name = "测试玩家";
  game.ex.selectedMaleCast = "金泳勋";
  return game;
}

describe("day-loop 集成冒烟 (E1a 回归护栏)：Day1→3 mock AI", () => {
  beforeEach(() => {
    GameState.getInstance().reset();
  });

  it("Day1→3 全流程：属性恒 0-100、纪要持久化、三段式前缀稳定", () => {
    const game = makeGame();
    const updater = new AttributeUpdater();
    const dayManager = new DayManager();
    const gameState = GameState.getInstance();
    gameState.setGame(game);

    const stablePrefixes: string[] = [];

    for (let d = 1; d <= 3; d++) {
      gameState.setCurrentDay(d);
      const save =
        loadDaySave(d) ?? createEmptyDay1Save(d, game.ex.selectedMaleCast);
      gameState.setDaySave(d, save);

      // —— 剧情阶段 —— 三段式校验
      const narrMsgs = buildDay1NarrativeMessages(
        game,
        gameState.getDaySave(d)!,
      );
      expect(narrMsgs.length).toBeGreaterThanOrEqual(2);
      expect(narrMsgs[0].role).toBe("system");
      stablePrefixes.push(narrMsgs[0].content);
      // 稳定前缀不含当日信息 / 随机抢话（应下沉到尾段）
      expect(narrMsgs[0].content).not.toContain("当前是 Day");
      expect(narrMsgs[0].content).not.toContain("本次正文");
      const narrTail = narrMsgs[narrMsgs.length - 1].content;
      expect(narrTail).toContain(`当前是 Day${d}`);

      // mock AI 剧情 statChanges → 五步防御管线
      const defended = updater.applyAiStatChanges(d, {
        heart: { 金泳勋: 8, 李贤在: 4 },
        emotionalEnergy: -3,
        audienceAffinity: 2,
      });
      expect(defended).not.toBeNull();

      // —— 总结阶段 —— memoryDigest 结构出现在输出契约里
      const sumMsgs = buildDay1SummaryMessages(game, gameState.getDaySave(d)!);
      expect(sumMsgs[sumMsgs.length - 1].content).toContain("memoryDigest");
      updater.applyAiStatChanges(d, { trust: 3, jealousy: 2 });
      updater.settleSwing(d);

      // 持久化总结 + A6 每日纪要
      const finalSave = gameState.getDaySave(d)!;
      finalSave.daySummary = `Day${d}总结`;
      finalSave.memoryDigest = {
        day: d,
        keyEvents: [`Day${d}关键事件`],
        relationChanges: ["与金泳勋更靠近"],
        openThreads: [],
        castMood: "平稳",
        xIntelDelta: "无新进展",
      };
      saveDaySave(finalSave);
      gameState.setDaySave(d, finalSave);

      // 不变式：属性恒在 0-100；最高心动对象为白名单
      expectStatsInBounds(finalSave.stats);
      if (finalSave.stats.highestAffectionTarget) {
        expect(getMaleCastNames()).toContain(
          finalSave.stats.highestAffectionTarget,
        );
      }

      if (d < 3) {
        expect(dayManager.advanceDay()).toBe(true);
      }
    }

    // 三段式：稳定前缀跨天字节级不变（前缀缓存命中的前提）
    expect(stablePrefixes[0]).toBe(stablePrefixes[1]);
    expect(stablePrefixes[1]).toBe(stablePrefixes[2]);

    // A6 纪要持久化：collectPriorDigests 按天取回 Day1/Day2
    const priors = collectPriorDigests(3);
    expect(priors.map((p) => p.day)).toEqual([1, 2]);

    // Day3 剧情提示词含 Day1..N-1 纪要（慢变中段）
    gameState.setCurrentDay(3);
    const day3 =
      loadDaySave(3) ?? createEmptyDay1Save(3, game.ex.selectedMaleCast);
    const joined3 = buildDay1NarrativeMessages(game, day3)
      .map((m) => m.content)
      .join("\n");
    expect(joined3).toContain("Day1 纪要");
    expect(joined3).toContain("Day2 纪要");
  });

  it("防御管线生效：单笔超区间被截断、心动值不越界", () => {
    const gameState = GameState.getInstance();
    gameState.setCurrentDay(1);
    const save = createEmptyDay1Save(1, "金泳勋");
    const baseHeart = save.stats.heart["金泳勋"];
    gameState.setDaySave(1, save);

    const updater = new AttributeUpdater();
    // 单笔 heart +999：经单笔区间截断（heart 上限 +20）再受 ≤30/天预算约束
    const result = updater.applyAiStatChanges(1, { heart: { 金泳勋: 999 } });
    expect(result).not.toBeNull();
    expect(result!.audit.length).toBeGreaterThan(0);

    const after = gameState.getDaySave(1)!.stats.heart["金泳勋"];
    // 初始 30-50，单笔最多 +20 且不越 100
    expect(after).toBeLessThanOrEqual(baseHeart + 20);
    expect(after).toBeLessThanOrEqual(100);
    expect(after).toBeGreaterThanOrEqual(baseHeart);
  });

  it("P0-1: Day1 prompt 正文包含 12 位出演者（玩家+6男+5女）", () => {
    const game = makeGame();
    game.selectedFemaleCast = [
      {
        name: "姜素拉",
        age: 28,
        job: "平面设计师",
        mbti: "ENFJ",
        persona: "开朗大方",
        breakupReason: "对方过于依赖",
        xName: "李贤在",
      },
      {
        name: "韩智敏",
        age: 26,
        job: "小学音乐教师",
        mbti: "ISFP",
        persona: "温柔内向",
        breakupReason: "太安静",
        xName: "李柱延",
      },
      {
        name: "崔秀雅",
        age: 30,
        job: "律师事务所合伙人",
        mbti: "ENTJ",
        persona: "干练自信",
        breakupReason: "事业心重",
        xName: "池昌民",
      },
      {
        name: "郑多恩",
        age: 27,
        job: "自由插画师",
        mbti: "INFP",
        persona: "浪漫主义",
        breakupReason: "太敏感",
        xName: "金善旴",
      },
      {
        name: "林珍娜",
        age: 29,
        job: "瑜伽教练",
        mbti: "ISTP",
        persona: "冷静务实",
        breakupReason: "太独立",
        xName: "孙英宰",
      },
    ];
    const gs = GameState.getInstance();
    gs.setGame(game);
    const day = 1;
    gs.setCurrentDay(day);
    const save = createEmptyDay1Save(day, game.ex.selectedMaleCast);
    gs.setDaySave(day, save);

    const msgs = buildDay1NarrativeMessages(game, save);
    const joined = msgs.map((m) => m.content).join("\n");

    for (const male of getMaleCastNames()) {
      expect(joined).toContain(male);
    }
    for (const female of game.selectedFemaleCast) {
      expect(joined).toContain(female.name);
    }
    expect(joined).toContain(game.player.name);
  });
});
