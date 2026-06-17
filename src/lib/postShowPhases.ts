/**
 * E3 后日谈四阶段定义与解锁逻辑（docs/14 §二）。
 * 纯函数，不依赖 React/DOM。
 */

export type PostShowPhaseId =
  | "broadcast1m"
  | "update3m"
  | "reunion6m"
  | "finale1y";

export type PostShowExtraId = "xUnpublished" | "romanceAccount";

export type PostShowPhaseDef = {
  id: PostShowPhaseId;
  order: number;
  title: string;
  timeLabel: string;
  description: string;
};

export type PostShowPhaseEntry = {
  id: PostShowPhaseId;
  narrative: string;
  generatedAt: string;
};

export type PostShowExtraEntry = {
  id: PostShowExtraId;
  content: string;
  generatedAt: string;
};

/** 四阶段时间线（顺序解锁）。 */
export const POST_SHOW_PHASE_DEFS: readonly PostShowPhaseDef[] = [
  {
    id: "broadcast1m",
    order: 1,
    title: "节目播出",
    timeLabel: "最终告白后 1 个月",
    description: "论坛爆发讨论、CP 热度排行、名场面传播、采访邀请",
  },
  {
    id: "update3m",
    order: 2,
    title: "近况更新",
    timeLabel: "3 个月后",
    description: "情侣动态、单身生活、粉丝反应、社交媒体更新",
  },
  {
    id: "reunion6m",
    order: 3,
    title: "重聚特辑",
    timeLabel: "半年后",
    description: "Reunion 节目、再次见面、关系变化公开",
  },
  {
    id: "finale1y",
    order: 4,
    title: "最终后日谈",
    timeLabel: "1 年后",
    description: "关系最终状态、人生变化、长期结局",
  },
];

export const POST_SHOW_EXTRA_DEFS = [
  {
    id: "xUnpublished" as const,
    title: "X 的未公开采访",
    description: "放出 X 在节目期间所有未公开采访记录",
  },
  {
    id: "romanceAccount" as const,
    title: "恋爱账号",
    description: "生成符合人设的恋爱日常动态与粉丝评论",
  },
];

export function getPhaseDef(id: PostShowPhaseId): PostShowPhaseDef {
  const def = POST_SHOW_PHASE_DEFS.find((p) => p.id === id);
  if (!def) throw new Error(`Unknown post-show phase: ${id}`);
  return def;
}

/** 已完成阶段 id 集合。 */
export function completedPhaseIds(
  phases: readonly PostShowPhaseEntry[],
): Set<PostShowPhaseId> {
  return new Set(phases.map((p) => p.id));
}

/** 阶段是否已生成完成。 */
export function isPhaseComplete(
  id: PostShowPhaseId,
  phases: readonly PostShowPhaseEntry[],
): boolean {
  return phases.some((p) => p.id === id && p.narrative.trim().length > 0);
}

/**
 * 阶段是否可点击生成：第一个阶段始终可；后续需前一阶段已完成。
 */
export function isPhaseUnlockable(
  id: PostShowPhaseId,
  phases: readonly PostShowPhaseEntry[],
): boolean {
  const def = getPhaseDef(id);
  if (def.order === 1) return !isPhaseComplete(id, phases);
  const prev = POST_SHOW_PHASE_DEFS.find((p) => p.order === def.order - 1);
  if (!prev) return false;
  if (!isPhaseComplete(prev.id, phases)) return false;
  return !isPhaseComplete(id, phases);
}

/** 下一个待解锁/待生成的阶段；全部完成则 null。 */
export function getNextPhaseToGenerate(
  phases: readonly PostShowPhaseEntry[],
): PostShowPhaseId | null {
  for (const def of POST_SHOW_PHASE_DEFS) {
    if (!isPhaseComplete(def.id, phases)) {
      return isPhaseUnlockable(def.id, phases) ? def.id : null;
    }
  }
  return null;
}

/** 番外可随时生成（各一次），除非已完成。 */
export function isExtraUnlockable(
  id: PostShowExtraId,
  extras: readonly PostShowExtraEntry[],
  romanceAccountEnabled?: boolean,
): boolean {
  if (extras.some((e) => e.id === id && e.content.trim())) return false;
  if (id === "romanceAccount" && !romanceAccountEnabled) return false;
  return true;
}

/** 将旧版单一 epilogueNarrative 迁移为 finale1y 阶段（向后兼容）。 */
export function migrateLegacyEpilogue(
  epilogueNarrative: string,
  phases: readonly PostShowPhaseEntry[],
): PostShowPhaseEntry[] {
  if (!epilogueNarrative.trim()) return [...phases];
  if (isPhaseComplete("finale1y", phases)) return [...phases];
  return [
    ...phases,
    {
      id: "finale1y",
      narrative: epilogueNarrative.trim(),
      generatedAt: new Date(0).toISOString(),
    },
  ];
}
