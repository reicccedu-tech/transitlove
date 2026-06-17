/**
 * 属性变化账本（A3 · 数据与算法）
 *
 * docs/04 §三.3：每日变更记入账本（changeLedger：各属性 {次数, 绝对值累计}），
 * 随当日存档持久化、跨天清零。
 *
 * 账本是「≤30 单项当日净变化绝对值上限」与「每项每天≤2 次」两条裁剪规则的
 * 状态载体。statChanges 有「剧情生成」与「日终总结」两条独立应用路径，
 * 二者共用同一份账本，因此账本必须随存档持久化以实现跨调用累计。
 *
 * 本模块为纯函数 / 纯数据，不依赖 GameState 单例或具体存档结构，
 * 可在 A2 单轨化落地前独立实现与测试。
 */

import {
  AttrKey,
  DAILY_NET_CAP,
  MAX_CHANGES_PER_ATTR_PER_DAY,
} from "./attributeRules";

/** 单个属性当日的账本条目。 */
export interface LedgerEntry {
  /** 当日已应用的变化次数（仅统计计入预算的非豁免变化）。 */
  count: number;
  /** 当日已应用变化的绝对值累计（净变化预算的已用部分）。 */
  absAccum: number;
}

/** 当日全属性账本：扁平属性键 → 条目。 */
export type ChangeLedger = Record<AttrKey, LedgerEntry>;

/** 新建空账本（每天开始时调用，实现跨天清零）。 */
export function createEmptyLedger(): ChangeLedger {
  return {};
}

/** 取某属性的账本条目（不存在则返回零条目，不修改原账本）。 */
export function getEntry(ledger: ChangeLedger, key: AttrKey): LedgerEntry {
  return ledger[key] ?? { count: 0, absAccum: 0 };
}

/** 该属性当日剩余净变化预算（≥0）。 */
export function remainingBudget(ledger: ChangeLedger, key: AttrKey): number {
  return Math.max(0, DAILY_NET_CAP - getEntry(ledger, key).absAccum);
}

/** 该属性当日剩余可变化次数（≥0）。 */
export function remainingChanges(ledger: ChangeLedger, key: AttrKey): number {
  return Math.max(0, MAX_CHANGES_PER_ATTR_PER_DAY - getEntry(ledger, key).count);
}

/** 是否已达当日变化次数上限。 */
export function isCountExhausted(ledger: ChangeLedger, key: AttrKey): boolean {
  return getEntry(ledger, key).count >= MAX_CHANGES_PER_ATTR_PER_DAY;
}

/**
 * 记录一笔已应用的（计入预算的）变化，返回新账本（不可变更新）。
 * 仅当 |appliedDelta| > 0 时才递增次数与累计；豁免变化不应调用本函数。
 */
export function recordChange(
  ledger: ChangeLedger,
  key: AttrKey,
  appliedDelta: number,
): ChangeLedger {
  if (!Number.isFinite(appliedDelta) || appliedDelta === 0) {
    return ledger;
  }
  const prev = getEntry(ledger, key);
  return {
    ...ledger,
    [key]: {
      count: prev.count + 1,
      absAccum: prev.absAccum + Math.abs(appliedDelta),
    },
  };
}

/** 深拷贝账本（持久化前快照用，避免引用共享）。 */
export function cloneLedger(ledger: ChangeLedger): ChangeLedger {
  const next: ChangeLedger = {};
  for (const [key, entry] of Object.entries(ledger)) {
    next[key] = { count: entry.count, absAccum: entry.absAccum };
  }
  return next;
}
