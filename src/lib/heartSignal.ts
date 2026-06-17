/**
 * 心动短信数据/逻辑层（B1 · 数据与算法）
 *
 * 依据 docs/12_短信系统.md + docs/04 §六（X 情报值 ↔ 线索强度量化映射）+ 大纲。
 * 本模块只负责「短信收发闭环」的纯逻辑与数据契约：
 *   - intel → 线索强度四档映射（评审定档：<30 / 30-60 / 60-90 / ≥90）
 *   - 每晚 2-3 条匿名短信的生成规格（receivedCount + 线索约束文案）
 *   - "X 选择了您 / 未选择您" 的判定
 *   - 短信历史的跨日累积合并与记录构建
 *
 * 纯函数，不依赖 React / DOM；随机性通过可注入 rng 暴露以便确定性测试。
 * UI/AI 接线（HeartMessagePanel/dayPrompt）由后续阶段在此基础上完成。
 */

import { HeartSignalHistoryItem } from "@/types/dayTypes";

/** 线索强度四档（docs/04 §六）。 */
export type ClueStrength = "noise" | "weak" | "medium" | "lock";

/** 每晚必收匿名短信条数下/上限（docs/12 §三）。 */
export const MIN_RECEIVED = 2;
export const MAX_RECEIVED = 3;

/** Day14 X 公开日（之前线索不得直接锁定/直说）。 */
export const X_REVEAL_DAY = 14;

/**
 * X 情报值 → 线索强度档位（docs/04 §六）：
 *   intel < 30  : noise  —— 仅干扰/模糊信息，硬指向 X 概率≈0
 *   30 ≤ <60    : weak   —— 可含 1 条弱指向性线索
 *   60 ≤ <90    : medium —— 可含 1-2 条较明确线索，可缩小到 2 人
 *   intel ≥ 90  : lock   —— 基本可锁定（仍受 Day14 前保密铁律约束）
 */
export function clueStrengthForIntel(intel: number): ClueStrength {
  const v = Number.isFinite(intel) ? intel : 0;
  if (v < 30) return "noise";
  if (v < 60) return "weak";
  if (v < 90) return "medium";
  return "lock";
}

/** 该 intel 档位允许出现的「指向性线索」最大条数（noise=0 / weak=1 / medium,lock=2）。 */
export function maxDirectionalClues(intel: number): number {
  switch (clueStrengthForIntel(intel)) {
    case "noise":
      return 0;
    case "weak":
      return 1;
    case "medium":
    case "lock":
      return 2;
  }
}

/** 生成线索约束的提示词文案（节目数据口径，无幕后词），供 dayPrompt 注入。 */
export function buildClueConstraint(intel: number, day: number): string {
  const strength = clueStrengthForIntel(intel);
  const locked = day < X_REVEAL_DAY;
  const base: Record<ClueStrength, string> = {
    noise:
      "今晚收到的匿名短信线索均为干扰或模糊信息，不得出现明确指向某位出演者真实关系的线索。",
    weak: "今晚最多可出现 1 条弱指向性线索，其余保持模糊，允许误判。",
    medium:
      "今晚可出现 1-2 条较明确线索，可将怀疑范围缩小到 2 人，但不得直接点名。",
    lock: "线索已可基本锁定，但仍须保持克制，不得替玩家下定论。",
  };
  const lockTail = locked
    ? "在公开节点之前，禁止直接公布任何人的真实关系答案。"
    : "";
  return [base[strength], lockTail].filter(Boolean).join("");
}

/** 每晚计划收到的匿名短信条数（2-3，含边界），rng 可注入做确定性测试。 */
export function plannedReceivedCount(rng: () => number = Math.random): number {
  const span = MAX_RECEIVED - MIN_RECEIVED + 1; // 2
  return MIN_RECEIVED + Math.floor(rng() * span);
}

/** 心动短信生成规格：驱动 AI 生成当晚收信内容的结构化约束。 */
export interface HeartSignalSpec {
  day: number;
  /** 计划收到的匿名短信条数（2-3）。 */
  receivedCount: number;
  /** 线索强度档位。 */
  clueStrength: ClueStrength;
  /** 允许的指向性线索最大条数。 */
  maxDirectionalClues: number;
  /** X 短信可带回忆/遗憾情绪，但不准每条都这样。 */
  allowXReminiscence: boolean;
  /** 玩家的 X（男嘉宾规范名）。 */
  xName: string;
  /** 是否处于 X 身份保密期（Day14 前）。 */
  xRevealLocked: boolean;
  /** 线索约束提示词文案。 */
  clueConstraintText: string;
}

export interface BuildSpecOptions {
  day: number;
  /** 当前 X 情报值（0-100）。 */
  intel: number;
  /** 玩家的 X 规范名。 */
  xName: string;
  rng?: () => number;
}

/** 构建当晚心动短信生成规格。 */
export function buildHeartSignalSpec(opts: BuildSpecOptions): HeartSignalSpec {
  const { day, intel, xName, rng = Math.random } = opts;
  return {
    day,
    receivedCount: plannedReceivedCount(rng),
    clueStrength: clueStrengthForIntel(intel),
    maxDirectionalClues: maxDirectionalClues(intel),
    allowXReminiscence: true,
    xName,
    xRevealLocked: day < X_REVEAL_DAY,
    clueConstraintText: buildClueConstraint(intel, day),
  };
}

/**
 * "X 选择了您 / 未选择您" 判定的概率：以玩家对 X 的心动值为代理，
 * 心动越高 X 回选概率越高；封顶 0.85（始终保留落空空间，制造真实落差），
 * 地板 0.1（即便冷淡也有微弱可能）。docs/12 §九：短信是情感反馈而非奖励系统。
 */
export function xChooseProbability(playerHeartToX: number): number {
  const v = Number.isFinite(playerHeartToX) ? playerHeartToX : 0;
  const p = v / 100;
  return Math.min(0.85, Math.max(0.1, p));
}

/**
 * 判定 X 当晚是否选择了玩家。rng 可注入做确定性测试；
 * 调用方也可直接传入由 AI/上层模拟得出的明确结果（不走概率）。
 */
export function decideXChoseMe(
  playerHeartToX: number,
  rng: () => number = Math.random,
): boolean {
  return rng() < xChooseProbability(playerHeartToX);
}

/** 单条收到的匿名短信。 */
export interface ReceivedSignal {
  /** 始终匿名展示；内部可记录真实来源用于后续揭示，但默认 "匿名"。 */
  from: string;
  content: string;
  /** 玩家是否已成功推理出真实发送者。 */
  revealed: boolean;
}

/** 一晚心动短信收发的完整闭环记录（docs/12 §七）。 */
export interface HeartSignalRound {
  day: number;
  sentTo: string;
  sentContent: string;
  received: ReceivedSignal[];
  xChoseMe: boolean;
}

/** 由闭环记录提取「玩家已发送」的历史条目（用于 heartSignalHistory 累积）。 */
export function toHistoryItem(
  round: Pick<HeartSignalRound, "day" | "sentTo" | "sentContent">,
  timestamp: string = new Date().toISOString(),
): HeartSignalHistoryItem {
  return {
    day: round.day,
    recipient: round.sentTo,
    content: round.sentContent,
    timestamp,
  };
}

/**
 * 跨日累积合并心动短信历史（不可变）：在已有历史尾部追加新条目，
 * 按 (day, recipient, content) 去重，避免同一天重复结算导致重复记录。
 */
export function mergeHeartSignalHistory(
  prev: HeartSignalHistoryItem[],
  additions: HeartSignalHistoryItem[],
): HeartSignalHistoryItem[] {
  const merged = [...(prev ?? [])];
  const seen = new Set(
    merged.map((it) => `${it.day}|${it.recipient}|${it.content}`),
  );
  for (const item of additions ?? []) {
    const key = `${item.day}|${item.recipient}|${item.content}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}
