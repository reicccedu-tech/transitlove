import { DaySave, MemoryDigest } from "@/types/dayTypes";
import { GameSave } from "@/types/game";
import {
  buildCharacterWhitelistPrompt,
  getMaleCastNames,
} from "./characterRegistry";
import { collectPriorDigests } from "@/lib/storage";
import { safeSetItem } from "./safeStorage";

/**
 * C4 同人论坛数据层（docs/13 §五 同人论坛）。
 * 纯数据结构 + 提示词构建 + localStorage 存取 + 离线兜底生成，不含任何 UI/React——
 * UI 由 FanficContent 组件呈现，DailyFlow 持有者负责生成接线。
 *
 * 同人论坛 = 观众围绕「玩家 × 某男出演者」CP 创作的二创短文（200-500 字），
 * 独立于主线、不影响剧情，仅增强沉浸与戏剧张力（沉浸铁律：禁幕后词）。
 */

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

/** 同人文下的一条评论。 */
export interface FanficComment {
  user: string;
  content: string;
}

/** 单篇同人二创（docs/13 §五格式）。 */
export interface FanficPost {
  /** @作者昵称（匿名网友口径）。 */
  author: string;
  /** CP 名，形如「(男出演者)×(玩家姓名)」。 */
  cpName: string;
  /** CP 中的男出演者（须来自男嘉宾白名单）。 */
  maleLead: string;
  /** 同人文正文（200-500 字）。 */
  body: string;
  /** 点赞数。 */
  likes: number;
  /** 转发数。 */
  reposts: number;
  /** 2-4 条评论。 */
  comments: FanficComment[];
}

/** AI 返回的严格 JSON 结构（单次可产出 1-2 篇）。 */
export interface FanficAiResponse {
  posts: FanficPost[];
}

/** 持久化的同人记录（按天）。 */
export interface FanficEntry {
  day: number;
  posts: FanficPost[];
  timestamp: string;
}

export interface FanficStore {
  entries: FanficEntry[];
}

export const FANFIC_STORAGE_KEY = "ai-transit-love:fanfic";

/** 单次生成篇数与正文字数区间（docs/13 §五）。 */
export const FANFIC_POST_COUNT = { min: 1, max: 2 } as const;
export const FANFIC_BODY_LENGTH = { min: 200, max: 500 } as const;
export const FANFIC_COMMENT_COUNT = { min: 2, max: 4 } as const;

/** 建议 maxTokens（正文 200-500 字 ×2 篇 + 评论 + JSON 余量）。 */
export const FANFIC_MAX_TOKENS = 2200;

export function createEmptyFanficStore(): FanficStore {
  return { entries: [] };
}

export function loadFanficStore(): FanficStore {
  if (typeof window === "undefined") {
    return createEmptyFanficStore();
  }
  const raw = window.localStorage.getItem(FANFIC_STORAGE_KEY);
  if (!raw) {
    return createEmptyFanficStore();
  }
  try {
    const parsed = JSON.parse(raw) as FanficStore;
    return { entries: parsed.entries ?? [] };
  } catch {
    return createEmptyFanficStore();
  }
}

export function saveFanficStore(store: FanficStore) {
  if (typeof window === "undefined") {
    return;
  }
  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(FANFIC_STORAGE_KEY, JSON.stringify(store));
}

export function addFanficEntry(entry: FanficEntry): FanficStore {
  const store = loadFanficStore();
  // 同一天重复生成则覆盖
  const idx = store.entries.findIndex((e) => e.day === entry.day);
  const normalized: FanficEntry = {
    ...entry,
    timestamp: entry.timestamp || new Date().toISOString(),
  };
  if (idx >= 0) {
    store.entries[idx] = normalized;
  } else {
    store.entries.push(normalized);
  }
  saveFanficStore(store);
  return store;
}

export function getFanficByDay(day: number): FanficPost[] {
  return loadFanficStore().entries.find((e) => e.day === day)?.posts ?? [];
}

/* ------------------------------------------------------------------ */
/* 规整与校验                                                          */
/* ------------------------------------------------------------------ */

function toNonNegInt(raw: unknown, fallback: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

function sanitizeFanficComment(raw: unknown): FanficComment | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { user?: unknown; content?: unknown };
  const content = typeof r.content === "string" ? r.content.trim() : "";
  if (!content) return null;
  const user =
    typeof r.user === "string" && r.user.trim() ? r.user.trim() : "匿名网友";
  return { user, content };
}

/**
 * 规整单篇同人文：
 *   - 校验男主在白名单内（否则丢弃整篇，防止生成节目外人物）；
 *   - 正文为空丢弃；评论裁到 2-4 条；点赞/转发非法回退到合理随机值。
 */
function sanitizeFanficPost(
  raw: unknown,
  whitelist: Set<string>,
  playerName: string,
): FanficPost | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<FanficPost> & { [k: string]: unknown };

  const body = typeof r.body === "string" ? r.body.trim() : "";
  if (!body) return null;

  const maleLead =
    typeof r.maleLead === "string" && whitelist.has(r.maleLead.trim())
      ? r.maleLead.trim()
      : "";
  if (!maleLead) return null;

  const author =
    typeof r.author === "string" && r.author.trim()
      ? r.author.trim()
      : "佚名太太";
  const cpName =
    typeof r.cpName === "string" && r.cpName.trim()
      ? r.cpName.trim()
      : `${maleLead}×${playerName || "玩家"}`;

  const comments = Array.isArray(r.comments)
    ? r.comments
        .map(sanitizeFanficComment)
        .filter((c): c is FanficComment => c !== null)
        .slice(0, FANFIC_COMMENT_COUNT.max)
    : [];

  return {
    author,
    cpName,
    maleLead,
    body,
    likes: toNonNegInt(r.likes, 0),
    reposts: toNonNegInt(r.reposts, 0),
    comments,
  };
}

/** 把 AI 响应规整为存档记录（丢弃非法/越界条目）。 */
export function toFanficEntry(
  response: FanficAiResponse,
  day: number,
  playerName: string,
): FanficEntry {
  const whitelist = new Set(getMaleCastNames());
  const posts = Array.isArray(response?.posts)
    ? response.posts
        .map((p) => sanitizeFanficPost(p, whitelist, playerName))
        .filter((p): p is FanficPost => p !== null)
        .slice(0, FANFIC_POST_COUNT.max)
    : [];
  return { day, posts, timestamp: new Date().toISOString() };
}

/* ------------------------------------------------------------------ */
/* 提示词构建（A6 三段式：稳定前缀 + 慢变纪要 + 动态尾段）              */
/* ------------------------------------------------------------------ */

const STABLE_FANFIC_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉同人论坛的二创生成器。",
  "同人论坛 = 观众基于已播出剧情，为「玩家 × 某男出演者」这一 CP 自发创作的二次创作短文，类似豆瓣/微博超话的同人太太。",
  "所有出演者都认为自己在参加真实恋爱综艺；观众只是隔着屏幕围观，并不知道节目组的后台安排。",
  "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  "同人文是观众的脑补创作，独立于主线、不代表真实剧情走向，但不得泄露尚未在节目里公开的信息（未公开的X配对、未来剧情、未播出的内容）。",
  "禁止在同人创作中出现心动值、信任值、情感能量等任何量化数值或属性名称——同人作者看不到系统数据，只能基于节目画面进行创作。",
  buildCharacterWhitelistPrompt(),
  `同人文正文须 ${FANFIC_BODY_LENGTH.min}-${FANFIC_BODY_LENGTH.max} 字，文笔细腻、有同人圈的甜/虐/暧昧笔触，符合该男出演者的人设性格。`,
  "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
].join("\n");

function digestsToCompactText(digests: MemoryDigest[]): string {
  if (digests.length === 0) return "";
  return digests
    .map((d) => `Day${d.day}：${d.keyEvents?.join("；") || "（无事件）"}`)
    .join("\n");
}

/** 观众可见信息的分阶段范围（与 A5/danmaku 口径一致）。 */
function fanficDisclosureForDay(currentDay: number): string {
  if (currentDay < 8) {
    return "【观众当前可见】只知道出演者的姓名与MBTI，不知道年龄职业、更不知道谁和谁是换乘前任。同人创作只能基于外在表现与暧昧苗头。";
  }
  if (currentDay < 14) {
    return "【观众当前可见】已知道出演者年龄职业，但换乘前任（X）关系尚未公开，同人文里不能笃定谁是谁的前任。";
  }
  return "【观众当前可见】换乘前任关系已由节目组陆续公开，同人文可围绕已公开的X关系展开。";
}

/**
 * 构建同人文生成消息（C4 核心导出）。基于当天及此前已播出的剧情。
 */
export function buildFanficMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  const currentDay = day.stats.currentDay;
  const playerName = game.player?.name || "玩家";

  const messages: ChatMessage[] = [
    { role: "system", content: STABLE_FANFIC_PREFIX },
  ];

  const digestText = digestsToCompactText(collectPriorDigests(currentDay));
  if (digestText) {
    messages.push({
      role: "system",
      content: [
        "【此前已播出的剧情梗概 · 供同人创作保持人物连续，不得据此泄露未公开信息】",
        "",
        digestText,
      ].join("\n"),
    });
  }

  messages.push({
    role: "user",
    content: [
      `请基于 Day${currentDay} 及此前已播出的剧情，创作 ${FANFIC_POST_COUNT.min}-${FANFIC_POST_COUNT.max} 篇「玩家 × 某男出演者」的同人二创短文。`,
      `玩家在节目里的姓名是「${playerName}」（以女嘉宾身份出演），CP 名形如「(男出演者)×${playerName}」。`,
      "",
      "【可参考的已播出内容】",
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
      fanficDisclosureForDay(currentDay),
      "",
      "输出JSON结构：",
      JSON.stringify({
        posts: [
          {
            author: "@作者昵称",
            cpName: `男出演者×${playerName}`,
            maleLead: "男出演者姓名（必须取自白名单）",
            body: `同人文正文（${FANFIC_BODY_LENGTH.min}-${FANFIC_BODY_LENGTH.max}字）`,
            likes: 1234,
            reposts: 88,
            comments: [{ user: "网友昵称", content: "评论内容" }],
          },
        ],
      }),
      "",
      "硬性限制：",
      `- 男主必须取自男嘉宾白名单，禁止虚构节目外人物。`,
      `- 正文 ${FANFIC_BODY_LENGTH.min}-${FANFIC_BODY_LENGTH.max} 字；每篇配 ${FANFIC_COMMENT_COUNT.min}-${FANFIC_COMMENT_COUNT.max} 条网友评论（支持/玩梗/分析/嗑生嗑死混合）。`,
      "- 同人为观众脑补，不得替玩家虚构其在节目内的真实言行，不得预告或泄露未公开信息。",
    ].join("\n"),
  });

  return messages;
}

/* ------------------------------------------------------------------ */
/* 离线兜底生成（AI 不可用 / 失败降级时使用，纯函数可注入 rng）         */
/* ------------------------------------------------------------------ */

export type Rng = () => number;
const defaultRng: Rng = Math.random;

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)];
}

/**
 * 生成一篇占位同人文（离线兜底）。正文为模板拼接，满足结构与字段契约，
 * 不调用 AI；用于网络失败或未配置 Key 时仍能展示模块。
 */
export function generateMockFanfic(
  day: number,
  playerName: string,
  options: { rng?: Rng; maleLead?: string } = {},
): FanficPost {
  const { rng = defaultRng } = options;
  const males = getMaleCastNames();
  const maleLead =
    options.maleLead && males.includes(options.maleLead)
      ? options.maleLead
      : pick(males, rng);
  const name = playerName || "玩家";

  const authors = [
    "@只磕这一对",
    "@深夜上头太太",
    "@换乘观察日记",
    "@粉蓝色滤镜",
  ];
  const bodyTemplate =
    `录制间隙的走廊很安静，${maleLead}靠在窗边，假装在看手机，余光却一直追着${name}的背影。` +
    `灯光暗下来的那一刻，他终于走过去，把外套轻轻搭在她肩上，声音压得很低："别着凉。"` +
    `${name}愣了一下，没敢回头——她怕一回头，就藏不住那点不该有的心动。` +
    `这一季的暧昧像潮水，涨起来的时候谁都装作没看见，退下去的时候又疼得格外清楚。` +
    `也许节目结束前他们都不会说破，但屏幕前的我们都知道：有些眼神，已经替他们承认过很多次了。`;

  const commentPool = [
    { user: "嗑学家", content: "这段走廊描写太顶了，我又上头了😭" },
    { user: "理性吃瓜", content: "太太你是不是装了摄像头，写得跟真的一样" },
    { user: "等更新", content: `${maleLead}这人设你拿捏得死死的` },
    { user: "彩虹屁专员", content: "求加更！这对我磕定了🩷" },
  ];
  const commentCount =
    FANFIC_COMMENT_COUNT.min +
    Math.floor(
      rng() * (FANFIC_COMMENT_COUNT.max - FANFIC_COMMENT_COUNT.min + 1),
    );

  return {
    author: pick(authors, rng),
    cpName: `${maleLead}×${name}`,
    maleLead,
    body: bodyTemplate,
    likes: 500 + Math.floor(rng() * 5000),
    reposts: 20 + Math.floor(rng() * 800),
    comments: commentPool.slice(0, commentCount),
  };
}
