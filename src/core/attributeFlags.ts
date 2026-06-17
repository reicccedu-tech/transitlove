/**
 * 阈值标志派生 + 摇摆周期结算（A3 · 数据与算法）
 *
 * docs/04 §三「阈值状态判定」：阈值效果为**结算后派生的只读状态**
 * （不在结算中途触发副作用）。每次属性落库后由本模块从属性值派生标志，
 * 标志随存档保存、注入次日提示词并供 UI 读取。
 * 「对多人心动≥60 触发摇摆，情感能量每周 -5」按每 7 天周期结算一次。
 *
 * 纯函数 / 纯数据，不依赖 GameState 与存档结构。
 */

import {
  AttrKey,
  THRESHOLDS,
  SWING_ENERGY_PENALTY,
  SWING_SETTLEMENT_PERIOD,
  isHeartKey,
  heartName,
} from "./attributeRules";

/** 结算后派生的只读阈值标志。 */
export interface AttrFlags {
  /** 心动 ≥60 的男嘉宾名（明确好感）。 */
  heartClear: string[];
  /** 心动 ≥80 的男嘉宾名（深度吸引）。 */
  heartDeep: string[];
  /** 对多人心动 ≥60 触发摇摆状态。 */
  swinging: boolean;
  /** 情感能量 ≤40：情绪低落（社交效果减半）。 */
  energyLow: boolean;
  /** 情感能量 ≤20：退宿危机。 */
  energyCrisis: boolean;
  /** 观众缘 ≥70：易收约会邀请。 */
  popularHigh: boolean;
  /** 观众缘 ≤30：论坛出现负面评论。 */
  popularLow: boolean;
}

/** 从属性值映射派生阈值标志（落库后调用）。 */
export function deriveFlags(state: Record<AttrKey, number>): AttrFlags {
  const heartClear: string[] = [];
  const heartDeep: string[] = [];

  for (const [key, value] of Object.entries(state)) {
    if (!isHeartKey(key)) {
      continue;
    }
    const name = heartName(key);
    if (name === null) {
      continue;
    }
    if (value >= THRESHOLDS.heartClear) {
      heartClear.push(name);
    }
    if (value >= THRESHOLDS.heartDeep) {
      heartDeep.push(name);
    }
  }

  const energy = state["emotionalEnergy"] ?? 0;
  const popular = state["audienceAffinity"] ?? 0;

  return {
    heartClear,
    heartDeep,
    swinging: heartClear.length >= THRESHOLDS.swingTargets,
    energyLow: energy <= THRESHOLDS.energyLow,
    energyCrisis: energy <= THRESHOLDS.energyCrisis,
    popularHigh: popular >= THRESHOLDS.popularHigh,
    popularLow: popular <= THRESHOLDS.popularLow,
  };
}

/** 是否到达摇摆结算日（每 7 天一次：Day7/14/21）。 */
export function isSwingSettlementDay(day: number): boolean {
  return (
    Number.isInteger(day) && day > 0 && day % SWING_SETTLEMENT_PERIOD === 0
  );
}

/**
 * 计算当日摇摆惩罚应施加的情感能量增量。
 * 仅当「处于摇摆状态」且「当天为 7 天周期结算日」时返回 -5，否则 0。
 * 返回值是一笔可送入防御管线的 energy delta（forced 由调用方决定）。
 */
export function settleSwingPenalty(flags: AttrFlags, day: number): number {
  if (flags.swinging && isSwingSettlementDay(day)) {
    return -SWING_ENERGY_PENALTY;
  }
  return 0;
}

/**
 * 将阈值标志渲染为可注入次日提示词的自然语言摘要（节目数据口径，无幕后词）。
 * A2 落地后由 dayPrompt 调用；此处保持纯函数以便独立测试与复用。
 */
export function flagsToPromptText(flags: AttrFlags): string {
  const lines: string[] = [];
  if (flags.heartDeep.length > 0) {
    lines.push(`对 ${flags.heartDeep.join("、")} 已是深度吸引`);
  }
  if (flags.heartClear.length > 0) {
    lines.push(`对 ${flags.heartClear.join("、")} 抱有明确好感`);
  }
  if (flags.swinging) {
    lines.push("情感在多人之间摇摆，状态略显消耗");
  }
  if (flags.energyCrisis) {
    lines.push("情绪濒临崩溃，处于退宿边缘");
  } else if (flags.energyLow) {
    lines.push("情绪低落，社交表现打折");
  }
  if (flags.popularHigh) {
    lines.push("人气高涨，容易收到邀约");
  } else if (flags.popularLow) {
    lines.push("风评走低，出现负面声音");
  }
  return lines.join("；");
}
