/**
 * 属性结算引擎（A3 · 集成层）
 *
 * 把 A3 的纯函数核心（区间表 / 账本 / 五步防御管线 / 阈值派生）与 A2 的结构化
 * `DayStats`（heart: HeartMap + 标量字段）对接：
 *   - 适配器：DayStats ↔ 扁平属性键映射（heart:<name> + 标量字段名）
 *   - 高层入口：applyDefendedStatChanges —— AI/事件提案经五步防御管线落到 DayStats，
 *     返回新 stats + 新账本 + 派生阈值标志 + 审计日志
 *   - 摇摆周期结算：applySwingSettlement —— Day7/14/21 对摇摆状态扣 5 能量（forced）
 *
 * 标量扁平键与 DayStats 字段名一致（emotionalEnergy/xIntel/audienceAffinity/trust/jealousy），
 * 因此账本与审计日志可直接随存档持久化、语义自洽。
 */

import { DayStats, HeartMap } from "@/types/dayTypes";
import { deriveHighestHeartTarget } from "./GameState";
import {
  AttrKey,
  SCALAR_ATTR_KEYS,
  heartKey,
  heartName,
  isHeartKey,
} from "./attributeRules";
import { ChangeLedger, createEmptyLedger } from "./attributeLedger";
import {
  AuditEntry,
  RawAttrChange,
  runDefensePipeline,
} from "./attributeDefense";
import { AttrFlags, deriveFlags, settleSwingPenalty } from "./attributeFlags";

/** DayStats 中参与防御管线的标量字段（即扁平标量键）。 */
const SCALAR_FIELDS = SCALAR_ATTR_KEYS as readonly (keyof DayStats & string)[];

/** 强制事件标注：整批 forced，或仅指定扁平键 forced。 */
export interface ForcedOptions {
  forced?: boolean;
  forcedKeys?: AttrKey[];
}

/** 高层结算产出。 */
export interface DefendedApplyResult {
  stats: DayStats;
  ledger: ChangeLedger;
  flags: AttrFlags;
  audit: AuditEntry[];
}

/** DayStats → 扁平属性值映射（heart 展开为 heart:<name>）。 */
export function dayStatsToState(stats: DayStats): Record<AttrKey, number> {
  const state: Record<AttrKey, number> = {};
  for (const field of SCALAR_FIELDS) {
    state[field] = (stats[field] as number) ?? 0;
  }
  for (const [name, value] of Object.entries(stats.heart ?? {})) {
    state[heartKey(name)] = value;
  }
  return state;
}

/** Partial<DayStats> 提案 → 防御管线可消费的扁平变化数组。 */
export function statChangesToRawChanges(
  changes: Partial<DayStats>,
  opts?: ForcedOptions,
): RawAttrChange[] {
  const forcedSet = new Set(opts?.forcedKeys ?? []);
  const isForced = (key: AttrKey) =>
    Boolean(opts?.forced) || forcedSet.has(key);

  const out: RawAttrChange[] = [];

  if (changes.heart) {
    for (const [name, delta] of Object.entries(changes.heart)) {
      if (typeof delta !== "number") {
        continue;
      }
      const key = heartKey(name);
      out.push({ key, delta, forced: isForced(key) });
    }
  }

  for (const field of SCALAR_FIELDS) {
    const delta = changes[field];
    if (typeof delta === "number") {
      out.push({ key: field, delta, forced: isForced(field) });
    }
  }

  return out;
}

/** 扁平属性值映射 → DayStats（合并回 base，highestAffectionTarget 自动派生）。 */
export function applyStateToDayStats(
  state: Record<AttrKey, number>,
  base: DayStats,
): DayStats {
  const heart: HeartMap = {};
  // 先保留 base 中已有对象，再用 state 覆盖，避免漏键
  for (const name of Object.keys(base.heart ?? {})) {
    heart[name] = base.heart[name];
  }
  for (const [key, value] of Object.entries(state)) {
    if (isHeartKey(key)) {
      const name = heartName(key);
      if (name !== null) {
        heart[name] = value;
      }
    }
  }

  return {
    currentDay: base.currentDay,
    heart,
    emotionalEnergy: state["emotionalEnergy"] ?? base.emotionalEnergy,
    xIntel: state["xIntel"] ?? base.xIntel,
    audienceAffinity: state["audienceAffinity"] ?? base.audienceAffinity,
    trust: state["trust"] ?? base.trust,
    jealousy: state["jealousy"] ?? base.jealousy,
    highestAffectionTarget: deriveHighestHeartTarget(heart),
  };
}

/**
 * 高层入口：对一笔属性提案执行完整五步防御管线并落到 DayStats。
 *
 * @param stats   当前 DayStats
 * @param ledger  当日账本（跨调用累计；undefined 视为空账本）
 * @param changes AI/事件提出的 Partial<DayStats> 增量提案
 * @param opts    强制事件标注（撞见/约会拒绝/被忽视/约会日暧昧高峰等）
 */
export function applyDefendedStatChanges(
  stats: DayStats,
  ledger: ChangeLedger | undefined,
  changes: Partial<DayStats>,
  opts?: ForcedOptions,
): DefendedApplyResult {
  const state = dayStatsToState(stats);
  const rawChanges = statChangesToRawChanges(changes, opts);
  const result = runDefensePipeline(
    state,
    ledger ?? createEmptyLedger(),
    rawChanges,
  );

  return {
    stats: applyStateToDayStats(result.nextState, stats),
    ledger: result.ledger,
    flags: deriveFlags(result.nextState),
    audit: result.audit,
  };
}

/**
 * 摇摆周期结算：对多人心动≥60 且当天为 7 天周期结算日（Day7/14/21）时，
 * 走 forced 通道对情感能量扣 5（豁免账本裁剪）。非结算日 / 不摇摆时原样返回。
 */
export function applySwingSettlement(
  stats: DayStats,
  ledger: ChangeLedger | undefined,
  day: number,
): DefendedApplyResult {
  const flags = deriveFlags(dayStatsToState(stats));
  const penalty = settleSwingPenalty(flags, day);
  if (penalty === 0) {
    return {
      stats,
      ledger: ledger ?? createEmptyLedger(),
      flags,
      audit: [],
    };
  }
  return applyDefendedStatChanges(
    stats,
    ledger,
    { emotionalEnergy: penalty },
    { forced: true },
  );
}
