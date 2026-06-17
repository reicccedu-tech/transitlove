/**
 * 属性系统规则常量（A3 · 数据与算法）
 *
 * 单一来源地定义《换乘恋爱》属性变化的所有数值约束，依据 docs/04_属性系统.md。
 *
 * 设计原则：本模块为**纯数据 / 纯函数**，不依赖 GameState 单例、不依赖具体存档结构，
 * 因此可在 A2（属性 0-100 单轨化）落地前独立实现并测试，A2 完成后直接接线即可。
 *
 * 属性以「扁平字符串键」表达，便于按人记录心动值；
 * 标量键与 A2 `DayStats` 字段名保持一致，便于账本持久化与适配：
 *   - 心动值：`heart:<男嘉宾名>`，例如 `heart:金泳勋`
 *   - 其余：`xIntel` / `audienceAffinity` / `emotionalEnergy` / `trust` / `jealousy`
 */

/** 属性大类，决定单笔变化的合法区间与阈值（标量键即 DayStats 字段名）。 */
export type AttrKind =
  | "heart"
  | "xIntel"
  | "audienceAffinity"
  | "emotionalEnergy"
  | "trust"
  | "jealousy";

/** 扁平属性键：心动值为 `heart:<name>`，其余为大类名本身。 */
export type AttrKey = string;

/** 属性数值上下限（docs/04：所有属性 0-100）。 */
export const ATTR_MIN = 0;
export const ATTR_MAX = 100;

/** 单项属性当日净变化绝对值上限（docs/04 §三.1：「≤30」按属性分别计算）。 */
export const DAILY_NET_CAP = 30;

/** 每项属性每天最多变化次数（docs/04 §三.1）。 */
export const MAX_CHANGES_PER_ATTR_PER_DAY = 2;

/** 摇摆惩罚结算周期（天）：对多人心动≥60 时，每 7 天结算一次 -5 能量。 */
export const SWING_SETTLEMENT_PERIOD = 7;

/** 摇摆惩罚的能量扣减量（docs/04 §二.心动值阈值）。 */
export const SWING_ENERGY_PENALTY = 5;

/** 心动值前缀。 */
export const HEART_PREFIX = "heart:";

/** 构造按人记录的心动值键。 */
export function heartKey(name: string): AttrKey {
  return `${HEART_PREFIX}${name}`;
}

/** 判断是否为心动值键。 */
export function isHeartKey(key: AttrKey): boolean {
  return key.startsWith(HEART_PREFIX);
}

/** 从心动值键提取男嘉宾名（非心动值键返回 null）。 */
export function heartName(key: AttrKey): string | null {
  return isHeartKey(key) ? key.slice(HEART_PREFIX.length) : null;
}

/**
 * 单笔变化的合法区间（一次 AI 提案 / 一次事件结算允许的最大幅度）。
 * 取自 docs/04 §二「属性变化规则」中各情境的极值：
 *   heart            : 发现说谎 -25 ~ 约会暧昧 +20
 *   xIntel           : 推理错误 -10 ~ 他人告知 +40
 *   audienceAffinity : 冲突自私 -25 ~ 集体活动 +12
 *   emotionalEnergy  : 撞见机制 -35 ~ 愉快交流 +12
 *   trust            : 角色侧辅助属性，沿用对称区间
 *   jealousy         : 角色侧辅助属性，影响修罗场
 */
export const SINGLE_CHANGE_RANGE: Record<
  AttrKind,
  { min: number; max: number }
> = {
  heart: { min: -25, max: 20 },
  xIntel: { min: -10, max: 40 },
  audienceAffinity: { min: -25, max: 12 },
  emotionalEnergy: { min: -35, max: 12 },
  trust: { min: -25, max: 20 },
  jealousy: { min: -25, max: 30 },
};

/** 阈值定义（docs/04 §二 / §三 阈值状态判定）。 */
export const THRESHOLDS = {
  /** 心动 ≥60 明确好感。 */
  heartClear: 60,
  /** 心动 ≥80 深度吸引。 */
  heartDeep: 80,
  /** 能量 ≤40 情绪低落（社交效果减半）。 */
  energyLow: 40,
  /** 能量 ≤20 退宿危机。 */
  energyCrisis: 20,
  /** 观众缘 ≥70 易收约会邀请。 */
  popularHigh: 70,
  /** 观众缘 ≤30 论坛出现负面评论。 */
  popularLow: 30,
  /** 触发摇摆所需的「心动≥60 的对象数量」。 */
  swingTargets: 2,
} as const;

/** 已知的非心动值标量属性键（与 DayStats 字段名一致）。 */
export const SCALAR_ATTR_KEYS: readonly AttrKey[] = [
  "xIntel",
  "audienceAffinity",
  "emotionalEnergy",
  "trust",
  "jealousy",
] as const;

/** 解析属性键对应的大类（用于查表取区间）。心动值键统一归为 `heart`。 */
export function resolveKind(key: AttrKey): AttrKind | null {
  if (isHeartKey(key)) {
    return "heart";
  }
  switch (key) {
    case "xIntel":
    case "audienceAffinity":
    case "emotionalEnergy":
    case "trust":
    case "jealousy":
      return key;
    default:
      return null;
  }
}

/** 数值截断到 [ATTR_MIN, ATTR_MAX]。 */
export function clampAttr(value: number): number {
  return Math.min(ATTR_MAX, Math.max(ATTR_MIN, value));
}
