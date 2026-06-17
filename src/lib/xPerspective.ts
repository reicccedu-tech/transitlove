import { DaySave, MemoryDigest } from "@/types/dayTypes";
import { GameSave, MALE_CAST } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import { collectPriorDigests } from "@/lib/storage";
import { safeSetItem } from "./safeStorage";

/**
 * B5 X 视角数据层（docs/06 §模块按钮 / docs/02 §十三）。
 * 纯数据结构 + 提示词构建 + localStorage 存取，不含任何 UI/React——
 * UI 接线（C2 暗场抽屉 + 每日收尾随附）由 DailyFlow 持有者完成。
 */

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

/**
 * 两种生成模式（docs/06）：
 * - daily：每日采访后剧情收尾随附的当日 X 视角（短，行动+心理速写）
 * - detailed：玩家点击「X视角」按钮触发的详细版（长，暗场抽屉呈现）
 */
export type XPerspectiveMode = "daily" | "detailed";

/** 各模式正文字数要求（与提示词中的硬性要求一致，供 UI/测试引用）。 */
export const XPERSPECTIVE_LENGTH: Record<
  XPerspectiveMode,
  { min: number; max: number }
> = {
  daily: { min: 300, max: 500 },
  detailed: { min: 700, max: 1000 },
};

/** 各模式建议 maxTokens（中文字数≈token×0.6-0.8，留出 JSON 结构余量）。 */
export const XPERSPECTIVE_MAX_TOKENS: Record<XPerspectiveMode, number> = {
  daily: 1200,
  detailed: 2400,
};

/** AI 返回的严格 JSON 结构。 */
export interface XPerspectiveAiResponse {
  /** X 视角正文：X 当天的行动轨迹与内心独白（第三人称跟拍 X）。 */
  content: string;
  /** X 当日情绪基调一句话（供后续纪要/UI 氛围使用）。 */
  mood: string;
}

/** 持久化的 X 视角记录。 */
export interface XPerspectiveEntry {
  day: number;
  mode: XPerspectiveMode;
  content: string;
  mood: string;
  timestamp: string;
}

export interface XPerspectiveStore {
  entries: XPerspectiveEntry[];
}

export const XPERSPECTIVE_STORAGE_KEY = "ai-transit-love:x-perspective";

export function createEmptyXPerspectiveStore(): XPerspectiveStore {
  return { entries: [] };
}

export function loadXPerspectiveStore(): XPerspectiveStore {
  if (typeof window === "undefined") {
    return createEmptyXPerspectiveStore();
  }
  const raw = window.localStorage.getItem(XPERSPECTIVE_STORAGE_KEY);
  if (!raw) {
    return createEmptyXPerspectiveStore();
  }
  try {
    const parsed = JSON.parse(raw) as XPerspectiveStore;
    return { entries: parsed.entries ?? [] };
  } catch {
    return createEmptyXPerspectiveStore();
  }
}

export function saveXPerspectiveStore(store: XPerspectiveStore) {
  if (typeof window === "undefined") {
    return;
  }
  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(XPERSPECTIVE_STORAGE_KEY, JSON.stringify(store));
}

export function addXPerspectiveEntry(
  entry: XPerspectiveEntry,
): XPerspectiveStore {
  const store = loadXPerspectiveStore();
  store.entries.push({
    ...entry,
    timestamp: entry.timestamp || new Date().toISOString(),
  });
  saveXPerspectiveStore(store);
  return store;
}

export function getXPerspectivesByDay(day: number): XPerspectiveEntry[] {
  return loadXPerspectiveStore().entries.filter((e) => e.day === day);
}

export function getLatestXPerspective(
  mode?: XPerspectiveMode,
): XPerspectiveEntry | undefined {
  const entries = loadXPerspectiveStore().entries;
  for (let i = entries.length - 1; i >= 0; i--) {
    if (!mode || entries[i].mode === mode) {
      return entries[i];
    }
  }
  return undefined;
}

/** 把 AI 响应落成存档记录（day/mode 由调用方提供，timestamp 自动）。 */
export function toXPerspectiveEntry(
  response: XPerspectiveAiResponse,
  day: number,
  mode: XPerspectiveMode,
): XPerspectiveEntry {
  return {
    day,
    mode,
    content: response.content?.trim() ?? "",
    mood: response.mood?.trim() ?? "",
    timestamp: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* 提示词构建                                                          */
/* ------------------------------------------------------------------ */

/**
 * 稳定前缀（字节级不变 → 前缀缓存可命中，A6 三段式纪律）。
 * 与天数/玩家/模式相关的内容全部下沉到 user 段。
 */
const STABLE_XPERSPECTIVE_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的「X视角」生成器。",
  "「X视角」是只向屏幕前的观众（玩家）展示的未公开跟拍素材：以第三人称跟拍玩家的前任 X，描写他当天的行动轨迹与内心独白。",
  "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
  "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  "涉及任何机制/规则/数值时，一律用节目内口径表达（节目组、导演/PD、心动信箱、观察室、换乘别墅等）。",
  "禁止在 X 视角输出中出现心动值、信任值、情感能量等任何量化数值或属性名称——X 视角是跟拍素材，不是系统数据面板。",
  buildCharacterWhitelistPrompt(),
  "X 的内心独白可以自然涉及他与玩家的过去（这段素材只给屏幕前的你看），但 X 在节目内的言行必须继续遵守节目保密规则：X身份公开日之前，他不能在其他出演者面前承认或明示与玩家的关系。",
  "严禁泄露其他出演者之间尚未公开的 X 配对关系。",
  "严禁预告未来剧情、未来短信结果或节目组未公布的安排；只能基于已发生的内容描写。",
  "X 是有独立人格的人：他的心理活动必须符合其角色库人设与当天事件，允许矛盾、克制、嘴硬、回避，不要写成无条件深情。",
  "玩家在素材中以「她」出现（X 的视角），不得替玩家虚构她未说过的话、未做过的事。",
  "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
].join("\n");

/** 慢变中段：过往纪要的紧凑渲染（与 dayPrompt 的渲染解耦，避免占用该文件）。 */
function digestsToCompactText(digests: MemoryDigest[]): string {
  if (digests.length === 0) return "";
  return digests
    .map(
      (d) =>
        `Day${d.day}：${d.keyEvents?.join("；") || "（无事件）"}｜关系：${
          d.relationChanges?.join("；") || "（无）"
        }｜X情报：${d.xIntelDelta || "（无）"}`,
    )
    .join("\n");
}

/** 信息分阶段公开 · 当日适用（与 dayPrompt 的 A5 规则口径一致）。 */
function xDisclosureForDay(currentDay: number): string {
  if (currentDay < 14) {
    return "【当日保密范围】X身份尚未公开：X 在他人面前的言行必须克制隐藏关系；其他出演者的X配对一律不得提及。";
  }
  if (currentDay < 19) {
    return "【当日保密范围】X关系已由节目组公开，X 可在言行中自然面对这段关系，但仍不得预告未来安排。";
  }
  return "【当日保密范围】X关系已公开且节目组已披露更多X信息，可更直接展开 X 的多角心理，但仍不得预告未来安排。";
}

function lengthRequirement(mode: XPerspectiveMode): string {
  const { min, max } = XPERSPECTIVE_LENGTH[mode];
  return mode === "daily"
    ? `正文 ${min}-${max} 字：当日 X 行动与心理的速写，聚焦 1-2 个关键时刻。`
    : `正文 ${min}-${max} 字：完整跟拍 X 的一天——他在哪些时刻注意到她、压下了什么情绪、对镜头隐藏了什么；用场景、动作、停顿与内心独白推进，不要灌水。`;
}

/**
 * 构建 X 视角生成消息（B5 核心导出）。
 * @param mode daily=每日收尾随附速写；detailed=「X视角」按钮触发的暗场抽屉详细版
 */
export function buildXPerspectiveMessages(
  game: GameSave,
  day: DaySave,
  mode: XPerspectiveMode = "detailed",
): ChatMessage[] {
  const currentDay = day.stats.currentDay;
  const selectedX = MALE_CAST.find(
    (cast) => cast.name === game.ex.selectedMaleCast,
  );

  const messages: ChatMessage[] = [
    // 段一：稳定前缀
    { role: "system", content: STABLE_XPERSPECTIVE_PREFIX },
  ];

  // 段二：慢变中段——过往纪要（append-only）
  const digestText = digestsToCompactText(collectPriorDigests(currentDay));
  if (digestText) {
    messages.push({
      role: "system",
      content: [
        "【过往剧情纪要 · 按时间顺序，保持 X 心理的连续性】",
        "不得改写或否定其中已发生的事实。",
        "",
        digestText,
      ].join("\n"),
    });
  }

  // 段三：动态尾段——X 人设 / 当日内容 / 模式要求
  messages.push({
    role: "user",
    content: [
      `请生成 Day${currentDay} 的「X视角」素材（${mode === "daily" ? "当日速写版" : "详细版"}）。`,
      "",
      "【X 的身份与过去】",
      JSON.stringify(
        {
          xName: game.ex.selectedMaleCast,
          xProfile: selectedX ?? null,
          relationshipDuration: game.ex.relationshipDuration,
          breakupTime: game.ex.breakupTime,
          breakupReason: game.ex.breakupReason,
          currentRelationshipState: game.ex.currentRelationshipState,
          xIntroLetterMaterial: game.xIntroLetterMaterial,
        },
        null,
        2,
      ),
      "",
      "【当天发生的内容（X 视角必须以此为事实基础）】",
      JSON.stringify(
        {
          stats: day.stats,
          narrative: day.narrative,
          heartSignal: day.heartSignal,
          nightInterviewAnswers: day.nightInterviewAnswers,
          daySummary: day.daySummary,
        },
        null,
        2,
      ),
      "",
      xDisclosureForDay(currentDay),
      "",
      "【篇幅与写法】",
      lengthRequirement(mode),
      "",
      "输出JSON结构：",
      JSON.stringify({
        content: "X 视角正文（第三人称跟拍 X，含行动与内心独白）",
        mood: "X 当日情绪基调一句话",
      }),
      "",
      "硬性限制：",
      "- 只写已发生的事，禁止预告未来。",
      "- 不得替她（玩家）虚构言行。",
      "- 不得泄露其他出演者未公开的X配对。",
    ].join("\n"),
  });

  return messages;
}
