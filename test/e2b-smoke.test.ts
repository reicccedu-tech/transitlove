import { describe, it, expect, beforeEach } from "vitest";
import { GameState, deriveAffection } from "@/core/GameState";
import { DayManager } from "@/core/DayManager";
import { AttributeUpdater } from "@/core/AttributeUpdater";
import {
  createEmptyDay0Save,
  createEmptyDay1Save,
  createEmptyGameSave,
  collectPriorDigests,
  loadDay0Save,
  loadDaySave,
  saveDay0Save,
  saveDaySave,
} from "@/lib/storage";
import { getMaleCastNames } from "@/lib/characterRegistry";
import {
  buildDay1NarrativeMessages,
  buildDay1SummaryMessages,
} from "@/lib/dayPrompt";
import { buildEpilogueMessages } from "@/lib/epiloguePrompt";
import {
  addPlayerChoice,
  loadPostShowData,
  setFinalCouple,
  setRelationshipSummary,
} from "@/lib/postShowStorage";
import {
  DayNarrativeAiResponse,
  DaySave,
  DaySummaryAiResponse,
  DayStats,
} from "@/types/dayTypes";

/**
 * E2b 全程冒烟（docs/16 E2b）：mock AI 驱动引擎层 Day0 → Day1..21 → 后日谈。
 * 不调真实 AI：narrative/summary 的"AI 响应"以确定性假数据构造，
 * 走与 UI 层完全相同的引擎调用链（applyAiStatChanges 五步管线 → settleSwing
 * → memoryDigest 落档 → DayManager.advanceDay）。
 */

const names = getMaleCastNames();
const X_NAME = names[0];
const ALT_NAME = names[1];

/** mock AI · 当日剧情响应（确定性增量，便于断言）。 */
function mockNarrative(day: number): DayNarrativeAiResponse {
  return {
    dailyStory: `Day${day} 的换乘别墅充满暗涌。`.repeat(10),
    taskEvent: {
      title: `Day${day} 任务`,
      type: "daily",
      scene: "客厅",
      description: `Day${day} 的节目任务描述。`,
      effectPreview: "微妙的气氛变化",
    },
    nightInterviewQuestions: [`Day${day} 的录制里你最在意什么？`],
    statChanges: {
      heart: { [X_NAME]: 6, [ALT_NAME]: 3 },
      emotionalEnergy: -2,
      xIntel: 4,
      trust: 1,
      jealousy: 1,
      audienceAffinity: 1,
    } as Partial<DayStats>,
  };
}

/** mock AI · 日终总结响应（含 A6 memoryDigest）。 */
function mockSummary(day: number): DaySummaryAiResponse {
  return {
    daySummary: `Day${day} 总结：短信发出后的沉默格外漫长。`.repeat(5),
    statChanges: {
      heart: { [X_NAME]: 4, [ALT_NAME]: 2 },
      emotionalEnergy: -1,
      audienceAffinity: 1,
    } as Partial<DayStats>,
    memoryDigest: {
      keyEvents: [`Day${day} 关键事件`],
      relationChanges: [`你与${X_NAME}的距离变化`],
      openThreads: [`Day${day} 未决线头`],
      castMood: "克制中带着试探",
      xIntelDelta: `Day${day} 新增一条模糊线索`,
    },
  };
}

function assertStatsInRange(stats: DayStats, label: string) {
  const scalars: Array<[string, number]> = [
    ["emotionalEnergy", stats.emotionalEnergy],
    ["xIntel", stats.xIntel],
    ["audienceAffinity", stats.audienceAffinity],
    ["trust", stats.trust],
    ["jealousy", stats.jealousy],
  ];
  for (const [key, value] of scalars) {
    expect(value, `${label} ${key} 越界`).toBeGreaterThanOrEqual(0);
    expect(value, `${label} ${key} 越界`).toBeLessThanOrEqual(100);
  }
  for (const [name, value] of Object.entries(stats.heart)) {
    expect(value, `${label} heart[${name}] 越界`).toBeGreaterThanOrEqual(0);
    expect(value, `${label} heart[${name}] 越界`).toBeLessThanOrEqual(100);
  }
}

beforeEach(() => {
  GameState.getInstance().reset();
});

describe("E2b · Day0 存档闭环", () => {
  it("Day0 创建→保存→读取 roundtrip", () => {
    const day0 = createEmptyDay0Save();
    day0.day0Summary = "事前录制完成，介绍信已封存。";
    day0.phase = "idle";
    saveDay0Save(day0);
    const loaded = loadDay0Save();
    expect(loaded).not.toBeNull();
    expect(loaded?.day0Summary).toBe("事前录制完成，介绍信已封存。");
  });
});

describe("E2b · Day1→Day21 全程冒烟（mock AI 驱动引擎链）", () => {
  it("21 天推进无中断，属性恒在[0,100]，账本跨天清零，短信历史结转，纪要累积，后日谈可达", () => {
    const gameState = GameState.getInstance();
    const dm = new DayManager();
    const updater = new AttributeUpdater();

    // 开档：Day1（对X初始心动 30-50；能量固定 85 使摇摆扣减断言确定化）
    let save: DaySave = createEmptyDay1Save(1, X_NAME);
    save.stats.emotionalEnergy = 85;
    gameState.setDaySave(1, save);
    gameState.setCurrentDay(1);
    saveDaySave(save);
    expect(save.stats.heart[X_NAME]).toBeGreaterThanOrEqual(30);
    expect(save.stats.heart[X_NAME]).toBeLessThanOrEqual(50);

    for (let day = 1; day <= 21; day++) {
      save = gameState.getDaySave(day)!;
      expect(save, `Day${day} 存档缺失`).toBeDefined();

      // ── 新一天账本必须是清零状态（跨天重置）
      expect(
        save.changeLedger,
        `Day${day} 开局账本未清零`,
      ).toBeUndefined();

      // ── ① 剧情生成（mock AI）→ 五步防御管线
      const narrative = mockNarrative(day);
      const defended = updater.applyAiStatChanges(
        day,
        narrative.statChanges ?? {},
      );
      expect(defended, `Day${day} 剧情结算失败`).not.toBeNull();
      assertStatsInRange(defended!.stats, `Day${day} 剧情后`);
      save.narrative = narrative;

      // ── ② 玩家输入（心动短信 + 采访）
      save.heartSignal = { recipient: X_NAME, content: `Day${day} 的短信` };
      save.heartSignalHistory = [
        ...save.heartSignalHistory,
        {
          day,
          recipient: X_NAME,
          content: `Day${day} 的短信`,
          timestamp: `t${day}`,
        },
      ];
      save.nightInterviewAnswers = [
        { question: narrative.nightInterviewQuestions[0], answer: `回答${day}` },
      ];
      gameState.setDaySave(day, save);

      // ── ③ 日终总结（mock AI）→ 防御管线 + 摇摆结算
      const summary = mockSummary(day);
      updater.applyAiStatChanges(day, summary.statChanges ?? {});

      const energyBeforeSwing =
        gameState.getDaySave(day)!.stats.emotionalEnergy;
      const swingResult = updater.settleSwing(day);
      const energyAfterSwing =
        gameState.getDaySave(day)!.stats.emotionalEnergy;

      // 摇摆判定（确定性）：ALT 心动 +5/天 → Day12 起 ≥60，与 X 构成多人摇摆。
      // Day7：未摇摆 → 不扣；Day14/21：摇摆 → forced -5（不被账本裁剪削弱）。
      if (day === 7) {
        expect(swingResult?.flags.swinging, "Day7 不应已摇摆").toBe(false);
        expect(energyAfterSwing).toBe(energyBeforeSwing);
      }
      if (day === 14 || day === 21) {
        expect(swingResult?.flags.swinging, `Day${day} 应处于摇摆`).toBe(true);
        expect(
          energyBeforeSwing - energyAfterSwing,
          `Day${day} 摇摆惩罚应为 forced -5`,
        ).toBe(5);
      }

      // ── ④ 总结落档（daySummary + memoryDigest）并持久化
      const finalSave = gameState.getDaySave(day)!;
      finalSave.daySummary = summary.daySummary;
      finalSave.memoryDigest = summary.memoryDigest
        ? { day, ...summary.memoryDigest }
        : undefined;
      gameState.setDaySave(day, finalSave);
      saveDaySave(finalSave);
      assertStatsInRange(finalSave.stats, `Day${day} 收尾`);

      // flags 派生正确性：X 初始≥30 + 每日+10 → 很快进入 heartClear
      if (day >= 3) {
        expect(
          finalSave.flags?.heartClear,
          `Day${day} flags.heartClear 应含 ${X_NAME}`,
        ).toContain(X_NAME);
      }

      // ── ⑤ 推进下一天
      if (day < 21) {
        expect(dm.advanceDay(), `Day${day}→${day + 1} 推进失败`).toBe(true);
        const next = gameState.getDaySave(day + 1)!;
        // B1：短信历史跨日结转（每天 1 条，累计 day 条）
        expect(
          next.heartSignalHistory,
          `Day${day + 1} 短信历史结转数错误`,
        ).toHaveLength(day);
        expect(next.stats.currentDay).toBe(day + 1);

        // P0 修复验证：属性跨天结转（心动按人延续、能量延续），flags 同步结转
        expect(
          next.stats.heart[X_NAME],
          `Day${day + 1} 对X心动未结转`,
        ).toBe(finalSave.stats.heart[X_NAME]);
        expect(
          next.stats.emotionalEnergy,
          `Day${day + 1} 情感能量未结转`,
        ).toBe(finalSave.stats.emotionalEnergy);
        expect(next.flags).toEqual(finalSave.flags);
      }
    }

    // ── 21 天尽头：不能再推进
    expect(dm.hasNextDay()).toBe(false);
    expect(dm.advanceDay()).toBe(false);

    // ── A6 纪要累积：Day21 视角能取回 Day1..20 全部纪要（升序）
    const digests = collectPriorDigests(21);
    expect(digests).toHaveLength(20);
    expect(digests[0].day).toBe(1);
    expect(digests[19].day).toBe(20);
    expect(digests[7].keyEvents[0]).toBe("Day8 关键事件");

    // ── 持久化 roundtrip：抽查中段存档
    const day10 = loadDaySave(10);
    expect(day10?.daySummary).toContain("Day10 总结");
    expect(day10?.memoryDigest?.day).toBe(10);

    // ── 后日谈可达：最终选择 → postShow 相位 + 数据闭环
    dm.advanceToFinalChoice();
    expect(dm.getCurrentPhase()).toBe("finalChoice");

    setFinalCouple({
      playerChoice: X_NAME,
      mutualChoice: true,
      relationshipType: "couple",
    });
    addPlayerChoice({
      day: 21,
      type: "action",
      description: `最终选择：${X_NAME}`,
      timestamp: "t-final",
    });
    setRelationshipSummary("一段从换乘开始的旅程。");
    dm.advanceToPostShow();
    expect(dm.isPostShow()).toBe(true);

    const postShow = loadPostShowData();
    expect(postShow.finalCouple?.playerChoice).toBe(X_NAME);
    // 后日谈提示词可正常构建（mock 数据足够）
    const epilogueMessages = buildEpilogueMessages(
      createEmptyGameSave(),
      postShow,
    );
    expect(epilogueMessages.length).toBeGreaterThan(0);

    // 全程心动值代表值仍有意义（派生只读）
    const lastSave = gameState.getDaySave(21)!;
    expect(deriveAffection(lastSave.stats.heart)).toBeGreaterThan(0);
    expect(lastSave.stats.highestAffectionTarget).toBe(X_NAME);
  });
});

describe("E2b · P0 修复回归：advanceDay 属性跨天结转", () => {
  // 缺陷史：advanceDay 曾只结转 heartSignalHistory，stats 每天被重置为随机初值、
  // 对X心动归 0（E2b 冒烟发现，docs/04 要求属性 21 天累积）。现已在 DayManager 修复。
  it("advanceDay 结转前一天 stats + flags；changeLedger 跨天清零", () => {
    const gameState = GameState.getInstance();
    const dm = new DayManager();
    const day1 = createEmptyDay1Save(1, X_NAME);
    day1.stats.heart[X_NAME] = 77;
    day1.stats.emotionalEnergy = 66;
    day1.flags = {
      heartClear: [X_NAME],
      heartDeep: [],
      swinging: false,
      energyLow: false,
      energyCrisis: false,
      popularHigh: false,
      popularLow: false,
    };
    day1.changeLedger = {
      [`heart:${X_NAME}`]: { count: 2, absAccum: 10 },
    };
    gameState.setDaySave(1, day1);
    gameState.setCurrentDay(1);

    expect(dm.advanceDay()).toBe(true);
    const day2 = gameState.getDaySave(2)!;
    expect(day2.stats.heart[X_NAME]).toBe(77);
    expect(day2.stats.emotionalEnergy).toBe(66);
    expect(day2.stats.currentDay).toBe(2);
    expect(day2.flags?.heartClear).toContain(X_NAME);
    // 账本按设计跨天清零，不得结转
    expect(day2.changeLedger).toBeUndefined();
    // 结转是深拷贝：改 Day2 心动不影响 Day1 存档
    day2.stats.heart[X_NAME] = 99;
    expect(gameState.getDaySave(1)!.stats.heart[X_NAME]).toBe(77);
  });
});

describe("E2b · A5 信息分阶段公开（提示词层）", () => {
  function buildUserTail(day: number): string {
    const game = createEmptyGameSave();
    game.ex.selectedMaleCast = X_NAME;
    const save = createEmptyDay1Save(day, X_NAME);
    const messages = buildDay1NarrativeMessages(game, save);
    return messages[messages.length - 1].content;
  }

  it("Day≤7 仅姓名+MBTI；Day8-13 解锁年龄职业；Day14+ X公开；Day19+ 更多披露", () => {
    expect(buildUserTail(5)).toContain("仅姓名 + MBTI");
    expect(buildUserTail(10)).toContain("年龄/职业已解锁");
    expect(buildUserTail(10)).toContain("X身份仍未公开");
    expect(buildUserTail(15)).toContain("X关系已公开");
    expect(buildUserTail(20)).toContain("进一步披露更多X信息");
  });

  it("总结提示词同样注入当日纪要中段（有纪要时）", () => {
    // 先造 Day1-2 纪要
    for (const d of [1, 2]) {
      const s = createEmptyDay1Save(d, X_NAME);
      s.memoryDigest = {
        day: d,
        keyEvents: [`Day${d} 事件`],
        relationChanges: [],
        openThreads: [],
        castMood: "平静",
        xIntelDelta: "无",
      };
      saveDaySave(s);
    }
    const game = createEmptyGameSave();
    game.ex.selectedMaleCast = X_NAME;
    const day3 = createEmptyDay1Save(3, X_NAME);
    const messages = buildDay1SummaryMessages(game, day3);
    const joined = messages.map((m) => m.content).join("\n");
    expect(joined).toContain("Day1 纪要");
    expect(joined).toContain("Day2 纪要");
  });
});
