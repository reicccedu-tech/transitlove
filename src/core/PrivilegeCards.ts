/**
 * B3 特权卡系统（docs/10 §三 / docs/05 特权卡 / docs/06 事件触发逻辑 §6）。
 *
 * 三种卡：
 *   - 指定约会权：指定第二天单独约会对象
 *   - 匿名提问权：向任一出演者匿名提问，对方必须回答
 *   - X线索卡：获得一条模糊的其他成员 X 线索
 *
 * 生命周期：
 *   获得 —— 随机任务完成后判定发放（每日总结落档时掷一次，可注入 rng 保证测试确定性）；
 *   持有 —— 数量显示在夜间状态栏（NightStatusBar privilegeCardCount）；
 *   使用 —— 玩家在夜间状态栏输入"是否使用 + 用途"（DaySave.nightStatus），
 *           跨天推进时消耗一张未用卡并记录用途；
 *   效果 —— 次日剧情提示词注入（dayPrompt.buildPrevNightStatusInstruction），
 *           AI 以节目组口径落实特权。
 *
 * 纯数据层 + localStorage 存取，不含 UI/React；node 环境（vitest）下安全降级。
 */

import { safeSetItem } from "@/lib/safeStorage";

export type PrivilegeCardType = "指定约会权" | "匿名提问权" | "X线索卡";

export const PRIVILEGE_CARD_TYPES: readonly PrivilegeCardType[] = [
  "指定约会权",
  "匿名提问权",
  "X线索卡",
];

/** 各卡的节目内效果说明（提示词注入与 UI 提示共用）。 */
export const PRIVILEGE_CARD_EFFECTS: Record<PrivilegeCardType, string> = {
  指定约会权: "持卡人可指定第二天的单独约会对象，节目组负责安排",
  匿名提问权: "持卡人可向任一出演者匿名提问，对方必须如实回答",
  X线索卡: "节目组向持卡人透露一条模糊的其他成员X线索",
};

export interface PrivilegeCard {
  /** 唯一 id（发放时间戳 + 随机后缀）。 */
  id: string;
  type: PrivilegeCardType;
  /** 获得日（DayN）。 */
  obtainedDay: number;
  /** 是否已使用。 */
  used: boolean;
  /** 使用日（未用为 undefined）。 */
  usedDay?: number;
  /** 玩家声明的用途（夜间状态栏输入原文）。 */
  usePlan?: string;
}

export interface PrivilegeCardStore {
  cards: PrivilegeCard[];
}

export const PRIVILEGE_CARDS_STORAGE_KEY = "ai-transit-love:privilege-cards";

/** 每日总结后获卡判定概率（docs/06：随机任务完成后判定发放）。 */
export const CARD_GRANT_RATE = 0.35;

/** 未使用卡持有上限（防囤积，超出后当日不再发放）。 */
export const CARD_HOLD_CAP = 3;

export type Rng = () => number;

export function createEmptyPrivilegeCardStore(): PrivilegeCardStore {
  return { cards: [] };
}

export function loadPrivilegeCardStore(): PrivilegeCardStore {
  if (typeof window === "undefined") {
    return createEmptyPrivilegeCardStore();
  }
  const raw = window.localStorage.getItem(PRIVILEGE_CARDS_STORAGE_KEY);
  if (!raw) {
    return createEmptyPrivilegeCardStore();
  }
  try {
    const parsed = JSON.parse(raw) as PrivilegeCardStore;
    const cards = Array.isArray(parsed.cards)
      ? parsed.cards.filter(
          (c): c is PrivilegeCard =>
            Boolean(c) &&
            typeof c.id === "string" &&
            PRIVILEGE_CARD_TYPES.includes(c.type) &&
            typeof c.obtainedDay === "number",
        )
      : [];
    return { cards };
  } catch {
    return createEmptyPrivilegeCardStore();
  }
}

export function savePrivilegeCardStore(store: PrivilegeCardStore) {
  if (typeof window === "undefined") {
    return;
  }
  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(PRIVILEGE_CARDS_STORAGE_KEY, JSON.stringify(store));
}

/** 当前未使用（可用）的卡。 */
export function getUnusedCards(): PrivilegeCard[] {
  return loadPrivilegeCardStore().cards.filter((c) => !c.used);
}

/** 当前未使用卡数量（夜间状态栏徽标）。 */
export function getUnusedCardCount(): number {
  return getUnusedCards().length;
}

/** 指定日获得的卡（次日提示词注入"昨晚获卡"用）。 */
export function getCardsObtainedOnDay(day: number): PrivilegeCard[] {
  return loadPrivilegeCardStore().cards.filter((c) => c.obtainedDay === day);
}

/** 指定日使用的卡（次日提示词注入"特权落实"用）。 */
export function getCardUsedOnDay(day: number): PrivilegeCard | undefined {
  return loadPrivilegeCardStore().cards.find((c) => c.usedDay === day);
}

function makeCardId(rng: Rng): string {
  return `card-${Date.now()}-${Math.floor(rng() * 0xffff)
    .toString(16)
    .padStart(4, "0")}`;
}

/** 直接发放一张指定类型的卡（调试/剧情特批用）。 */
export function grantCard(
  type: PrivilegeCardType,
  day: number,
  rng: Rng = Math.random,
): PrivilegeCard {
  const store = loadPrivilegeCardStore();
  const card: PrivilegeCard = {
    id: makeCardId(rng),
    type,
    obtainedDay: day,
    used: false,
  };
  store.cards.push(card);
  savePrivilegeCardStore(store);
  return card;
}

/**
 * 每日获卡判定（docs/06 §6：随机任务完成后判定发放）。
 * 在当日总结落档时调用一次：
 *   - 当日已发过卡 → 不再发（每日至多 1 张）；
 *   - 未使用卡 ≥ CARD_HOLD_CAP → 不发（防囤积）；
 *   - 否则按 CARD_GRANT_RATE 概率掷判定，卡类型等概率随机。
 * 返回新发的卡（未发放返回 null）。rng 可注入保证测试确定性。
 */
export function rollDailyCardGrant(
  day: number,
  rng: Rng = Math.random,
): PrivilegeCard | null {
  const store = loadPrivilegeCardStore();
  if (store.cards.some((c) => c.obtainedDay === day)) {
    return null;
  }
  if (store.cards.filter((c) => !c.used).length >= CARD_HOLD_CAP) {
    return null;
  }
  if (rng() >= CARD_GRANT_RATE) {
    return null;
  }
  const type =
    PRIVILEGE_CARD_TYPES[
      Math.min(
        PRIVILEGE_CARD_TYPES.length - 1,
        Math.floor(rng() * PRIVILEGE_CARD_TYPES.length),
      )
    ];
  return grantCard(type, day, rng);
}

/**
 * 消耗一张未使用卡（夜间状态栏"使用特权卡"在跨天推进时结算）。
 * 按获得日先进先出消耗；无可用卡返回 null（UI 持有数为 0 时不会出现使用入口，
 * 此为防御性兜底）。
 */
export function consumeCard(day: number, usePlan: string): PrivilegeCard | null {
  const store = loadPrivilegeCardStore();
  const target = store.cards
    .filter((c) => !c.used)
    .sort((a, b) => a.obtainedDay - b.obtainedDay)[0];
  if (!target) {
    return null;
  }
  target.used = true;
  target.usedDay = day;
  target.usePlan = usePlan;
  savePrivilegeCardStore(store);
  return target;
}
