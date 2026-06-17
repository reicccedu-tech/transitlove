/**
 * AI 数值五步防御管线（A3 · 数据与算法）
 *
 * docs/04 §三.8（强制）：AI 生成的属性变化必须经过
 *   ① schema 校验（字段白名单 / 类型 / 丢弃 NaN）
 *   ② 单笔区间截断（按 docs/04 区间表）
 *   ③ 每日账本裁剪（≤30 净变化上限 + ≤2 次/天，超限按剩余预算比例缩放，禁止截断置零）
 *   ④ 强制事件豁免通道（撞见 / 约会拒绝 / 被忽视 / 约会日暧昧高峰绕过 ③）
 *   ⑤ 末端 clamp(0,100) + 落库 + 审计日志
 * 后才能生效。
 *
 * 本模块为纯函数，不依赖 GameState / 存档结构；输入「当前属性值映射 + 账本 + 原始提案」，
 * 输出「新属性值 + 新账本 + 审计日志」，A2 落地后由 AttributeUpdater 接线即可。
 */

import {
  AttrKey,
  SINGLE_CHANGE_RANGE,
  clampAttr,
  resolveKind,
} from "./attributeRules";
import {
  ChangeLedger,
  getEntry,
  isCountExhausted,
  remainingBudget,
} from "./attributeLedger";

/** AI / 事件系统提出的单笔原始属性变化。 */
export interface RawAttrChange {
  /** 扁平属性键：心动值 `heart:<name>`，其余为大类名。 */
  key: AttrKey;
  /** 期望的增量（正负皆可，非绝对值赋值）。 */
  delta: number;
  /** 是否为强制结算事件（撞见 / 约会拒绝 / 被忽视 / 约会日暧昧高峰）。 */
  forced?: boolean;
  /** 剧情依据，仅用于审计日志。 */
  reason?: string;
}

/**
 * 单笔变化在管线各阶段被触发的处置标记（按发生顺序）。
 * 空数组表示「干净应用」：未触发任何截断 / 缩放 / 丢弃 / 豁免。
 */
export type DefenseStage =
  | "rejected-schema" // schema 校验失败丢弃
  | "clamped-range" // 被单笔区间截断
  | "scaled-budget" // 被当日剩余预算比例缩放
  | "dropped-count" // 达当日次数上限丢弃
  | "dropped-budget" // 当日预算耗尽丢弃
  | "exempt-forced" // 强制事件豁免账本裁剪
  | "clamped-bound"; // 被 0-100 边界截断

/** 单笔变化的审计记录。 */
export interface AuditEntry {
  key: AttrKey;
  /** 原始请求增量。 */
  requested: number;
  /** 实际作用到属性值上的净增量（已含 0-100 截断影响）。 */
  applied: number;
  /** 计入账本预算的增量（豁免与被丢弃为 0）。 */
  charged: number;
  forced: boolean;
  /** 触发的处置阶段（按发生顺序）。 */
  stages: DefenseStage[];
  reason?: string;
}

/** 防御管线产出。 */
export interface DefenseResult {
  /** 应用后的属性值映射。 */
  nextState: Record<AttrKey, number>;
  /** 应用后的账本。 */
  ledger: ChangeLedger;
  /** 每笔变化的审计日志。 */
  audit: AuditEntry[];
}

/** schema 校验：键在白名单内（可解析大类）且 delta 为有限数字。 */
export function validateChange(change: RawAttrChange): boolean {
  if (!change || typeof change.key !== "string") {
    return false;
  }
  if (resolveKind(change.key) === null) {
    return false;
  }
  return typeof change.delta === "number" && Number.isFinite(change.delta);
}

/**
 * 执行五步防御管线。
 *
 * @param state  当前属性值映射（缺失键按 0 处理）
 * @param ledger 当日账本（跨调用累计；不会被原地修改）
 * @param changes 原始提案（按数组顺序依次结算，同键多笔会累计入账本）
 */
export function runDefensePipeline(
  state: Record<AttrKey, number>,
  ledger: ChangeLedger,
  changes: RawAttrChange[],
): DefenseResult {
  const nextState: Record<AttrKey, number> = { ...state };
  let workingLedger: ChangeLedger = ledger;
  const audit: AuditEntry[] = [];

  for (const change of changes ?? []) {
    // ① schema 校验
    if (!validateChange(change)) {
      audit.push({
        key: change?.key ?? "(invalid)",
        requested: change?.delta ?? NaN,
        applied: 0,
        charged: 0,
        forced: Boolean(change?.forced),
        stages: ["rejected-schema"],
        reason: change?.reason,
      });
      continue;
    }

    const kind = resolveKind(change.key)!;
    const forced = Boolean(change.forced);
    const stages: DefenseStage[] = [];
    const requested = change.delta;

    // ② 单笔区间截断
    const range = SINGLE_CHANGE_RANGE[kind];
    let value = Math.max(range.min, Math.min(range.max, requested));
    if (value !== requested) {
      stages.push("clamped-range");
    }

    // ③/④ 账本裁剪 + 强制事件豁免
    let charged = 0;
    if (forced) {
      // 豁免通道：绕过 ≤30 净变化上限与 ≤2 次/天，不计入预算账本
      stages.push("exempt-forced");
    } else if (isCountExhausted(workingLedger, change.key)) {
      // 达当日次数上限：丢弃
      value = 0;
      stages.push("dropped-count");
    } else {
      const budget = remainingBudget(workingLedger, change.key);
      if (budget <= 0) {
        value = 0;
        stages.push("dropped-budget");
      } else if (Math.abs(value) > budget) {
        // 按剩余预算比例缩放，保留方向（禁止截断置零）
        value = Math.sign(value) * budget;
        stages.push("scaled-budget");
      }
      charged = value;
    }

    // ⑤ 末端 clamp(0,100)
    const current = nextState[change.key] ?? 0;
    const bounded = clampAttr(current + value);
    const applied = bounded - current;
    if (applied !== value) {
      stages.push("clamped-bound");
    }

    nextState[change.key] = bounded;

    // 记账：仅非豁免、且确有预算消耗时计入（charged 为缩放后增量）
    if (!forced && charged !== 0) {
      const prev = getEntry(workingLedger, change.key);
      workingLedger = {
        ...workingLedger,
        [change.key]: {
          count: prev.count + 1,
          absAccum: prev.absAccum + Math.abs(charged),
        },
      };
    }

    audit.push({
      key: change.key,
      requested,
      applied,
      charged: forced ? 0 : charged,
      forced,
      stages,
      reason: change.reason,
    });
  }

  return { nextState, ledger: workingLedger, audit };
}
