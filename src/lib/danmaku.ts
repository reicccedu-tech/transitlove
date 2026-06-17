import { DaySave, MemoryDigest } from "@/types/dayTypes";
import { GameSave } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import { collectPriorDigests } from "@/lib/storage";
import { safeSetItem } from "./safeStorage";

/**
 * C3 弹幕数据层（docs/06 §模块按钮 / docs/02 §观众弹幕）。
 * 纯数据结构 + 提示词构建 + localStorage 存取，不含任何 UI/React——
 * UI 由 DanmakuContent 组件呈现，DailyFlow 持有者负责生成接线。
 *
 * 弹幕 = 屏幕前观众观看《换乘恋爱》直播时飘过的实时短评，
 * 只反映「当天已播出的剧情」，氛围在甜/酸/紧张/吃瓜之间拉扯。
 */

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

/** 弹幕情绪基调（供 UI 着色，保持在粉蓝紫色域内做明暗调制）。 */
export type DanmakuTone = "甜" | "酸" | "紧张" | "吃瓜" | "心疼";

const VALID_TONES: DanmakuTone[] = ["甜", "酸", "紧张", "吃瓜", "心疼"];

/** 单条弹幕。 */
export interface DanmakuComment {
  /** 观众昵称（匿名网友口径）。 */
  user: string;
  /** 弹幕正文（短句，建议 ≤30 字）。 */
  content: string;
  /** 情绪基调（可选，缺省按"吃瓜"渲染）。 */
  tone?: DanmakuTone;
}

/** AI 返回的严格 JSON 结构。 */
export interface DanmakuAiResponse {
  comments: DanmakuComment[];
}

/** 持久化的弹幕记录（按天）。 */
export interface DanmakuEntry {
  day: number;
  comments: DanmakuComment[];
  timestamp: string;
}

export interface DanmakuStore {
  entries: DanmakuEntry[];
}

export const DANMAKU_STORAGE_KEY = "ai-transit-love:danmaku";

/** 单次生成的弹幕条数建议区间。 */
export const DANMAKU_COUNT = { min: 15, max: 25 } as const;

/** 建议 maxTokens（短句批量，留 JSON 结构余量）。 */
export const DANMAKU_MAX_TOKENS = 1500;

export function createEmptyDanmakuStore(): DanmakuStore {
  return { entries: [] };
}

export function loadDanmakuStore(): DanmakuStore {
  if (typeof window === "undefined") {
    return createEmptyDanmakuStore();
  }
  const raw = window.localStorage.getItem(DANMAKU_STORAGE_KEY);
  if (!raw) {
    return createEmptyDanmakuStore();
  }
  try {
    const parsed = JSON.parse(raw) as DanmakuStore;
    return { entries: parsed.entries ?? [] };
  } catch {
    return createEmptyDanmakuStore();
  }
}

export function saveDanmakuStore(store: DanmakuStore) {
  if (typeof window === "undefined") {
    return;
  }
  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(DANMAKU_STORAGE_KEY, JSON.stringify(store));
}

export function addDanmakuEntry(entry: DanmakuEntry): DanmakuStore {
  const store = loadDanmakuStore();
  // 同一天重复生成则覆盖
  const idx = store.entries.findIndex((e) => e.day === entry.day);
  const normalized: DanmakuEntry = {
    ...entry,
    timestamp: entry.timestamp || new Date().toISOString(),
  };
  if (idx >= 0) {
    store.entries[idx] = normalized;
  } else {
    store.entries.push(normalized);
  }
  saveDanmakuStore(store);
  return store;
}

export function getDanmakuByDay(day: number): DanmakuComment[] {
  return loadDanmakuStore().entries.find((e) => e.day === day)?.comments ?? [];
}

/** 规整单条弹幕（裁剪、tone 白名单校验、丢弃空内容）。 */
function sanitizeComment(raw: unknown): DanmakuComment | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { user?: unknown; content?: unknown; tone?: unknown };
  const content = typeof r.content === "string" ? r.content.trim() : "";
  if (!content) return null;
  const user =
    typeof r.user === "string" && r.user.trim() ? r.user.trim() : "匿名观众";
  const tone =
    typeof r.tone === "string" && VALID_TONES.includes(r.tone as DanmakuTone)
      ? (r.tone as DanmakuTone)
      : undefined;
  return { user, content, tone };
}

/** 把 AI 响应规整为存档记录（丢弃非法条目）。 */
export function toDanmakuEntry(
  response: DanmakuAiResponse,
  day: number,
): DanmakuEntry {
  const comments = Array.isArray(response?.comments)
    ? response.comments
        .map(sanitizeComment)
        .filter((c): c is DanmakuComment => c !== null)
    : [];
  return { day, comments, timestamp: new Date().toISOString() };
}

/* ------------------------------------------------------------------ */
/* 提示词构建（A6 三段式：稳定前缀 + 慢变纪要 + 动态尾段）              */
/* ------------------------------------------------------------------ */

const STABLE_DANMAKU_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉直播弹幕的生成器。",
  "弹幕 = 屏幕前观众观看直播时刷过的实时短评，是真实网友的口吻：有人嗑糖、有人吃醋、有人紧张、有人吃瓜、有人心疼。",
  "所有出演者都认为自己正在参加真实恋爱综艺；观众只是隔着屏幕围观，并不知道节目组的后台安排。",
  "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  "观众不可能知道尚未在节目里公开的信息（如未公开的X配对、未来剧情、未播出的内容）——弹幕只能针对当天已播出的画面发表反应。",
  "禁止在弹幕中出现心动值、信任值、情感能量、观众缘等任何量化数值或属性名称——观众看不到系统数据，只能基于节目画面发表感受。",
  buildCharacterWhitelistPrompt(),
  "弹幕要短、口语、有网感（可用颜文字/缩写/谐音），单条建议不超过30字；整体氛围在甜与酸、暧昧与紧张之间拉扯，不要清一色彩虹屁。",
  "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
].join("\n");

function digestsToCompactText(digests: MemoryDigest[]): string {
  if (digests.length === 0) return "";
  return digests
    .map((d) => `Day${d.day}：${d.keyEvents?.join("；") || "（无事件）"}`)
    .join("\n");
}

/** 观众可见信息的分阶段范围（与 A5 口径一致）。 */
function danmakuDisclosureForDay(currentDay: number): string {
  if (currentDay < 8) {
    return "【观众当前可见】只知道出演者的姓名与MBTI，不知道年龄职业、更不知道谁和谁是换乘前任。弹幕只能基于外在表现与暧昧苗头发言。";
  }
  if (currentDay < 14) {
    return "【观众当前可见】已知道出演者年龄职业，但换乘前任（X）关系尚未公开，弹幕里只能猜测、不能笃定谁是谁的前任。";
  }
  return "【观众当前可见】换乘前任关系已由节目组陆续公开，弹幕可以围绕已公开的X关系展开讨论。";
}

/**
 * 构建弹幕生成消息（C3 核心导出）。基于当天已播出的剧情正文。
 */
export function buildDanmakuMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  const currentDay = day.stats.currentDay;

  const messages: ChatMessage[] = [
    { role: "system", content: STABLE_DANMAKU_PREFIX },
  ];

  const digestText = digestsToCompactText(collectPriorDigests(currentDay));
  if (digestText) {
    messages.push({
      role: "system",
      content: [
        "【此前已播出的剧情梗概 · 供观众反应保持连续，不得据此泄露未公开信息】",
        "",
        digestText,
      ].join("\n"),
    });
  }

  messages.push({
    role: "user",
    content: [
      `请为 Day${currentDay} 当天已播出的剧情生成 ${DANMAKU_COUNT.min}-${DANMAKU_COUNT.max} 条直播弹幕。`,
      "",
      "【当天播出的内容（弹幕必须以此为反应对象）】",
      JSON.stringify(
        {
          narrative: day.narrative,
          heartSignal: day.heartSignal,
          daySummary: day.daySummary,
        },
        null,
        2,
      ),
      "",
      danmakuDisclosureForDay(currentDay),
      "",
      "玩家在节目里以女嘉宾身份出现；弹幕可以讨论她，但不得替她虚构未发生的言行。",
      "",
      "输出JSON结构：",
      JSON.stringify({
        comments: [
          {
            user: "观众昵称",
            content: "弹幕短句",
            tone: "甜/酸/紧张/吃瓜/心疼 之一",
          },
        ],
      }),
      "",
      "硬性限制：",
      "- 每条≤30字，口语网感，昵称要像真实网友。",
      "- 情绪基调要分散，甜/酸/紧张/吃瓜/心疼都要有。",
      "- 只针对已播出画面，禁止预告或泄露未公开信息。",
    ].join("\n"),
  });

  return messages;
}
