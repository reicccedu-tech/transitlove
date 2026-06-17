import { Day0Save } from "@/types/day0Types";
import { DaySave, HeartMap, MemoryDigest } from "@/types/dayTypes";
import { GameSave, PRE_MEETING_QUESTIONS, SaveEnvelope } from "@/types/game";
import { getMaleCastNames } from "@/lib/characterRegistry";
import { assembleFemaleCast } from "@/lib/femaleCastRegistry";
import { safeSetItem } from "@/lib/safeStorage";

/** 当前每日存档结构版本（A2 单轨化后为 2，旧档 version=1 一律隔离）。 */
export const DAY_SAVE_VERSION = 2;

/** 旧档已检测并提示过的一次性标记 key。 */
export const LEGACY_SAVE_NOTIFIED_KEY = "ai-transit-love:legacy-save-notified";

/** 随机整数 [min, max]（含端点），用于 A2 初始属性按区间生成。 */
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * 构造初始心动值表（A2 单轨化）。
 * - 全部男嘉宾置 0；
 * - 选定的「对X」（玩家前任）随机 30-50（docs/04 初始值）。
 */
function createInitialHeartMap(selectedXName?: string): HeartMap {
  const heart: HeartMap = {};
  for (const name of getMaleCastNames()) {
    heart[name] = 0;
  }
  if (selectedXName && selectedXName in heart) {
    heart[selectedXName] = randInt(30, 50);
  }
  return heart;
}

export const STORAGE_KEY = "ai-transit-love:mvp-save";
export const DAY0_STORAGE_KEY = "ai-transit-love:day0-save";
export const DAY1_STORAGE_KEY = "ai-transit-love:day1-save";
export const CURRENT_DAY_KEY = "ai-transit-love:current-day";
export const DAY_SAVE_PREFIX = "ai-transit-love:day-save:";
export const MESSAGE_HISTORY_KEY = "ai-transit-love:message-history";

export interface ReceivedMessage {
  day: number;
  from: string;
  to: string;
  content: string;
  timestamp: string;
}

export interface MessageHistory {
  messages: ReceivedMessage[];
}

export function createEmptyGameSave(): GameSave {
  return {
    api: {
      baseUrl: "",
      apiKey: "",
      model: "",
    },
    player: {
      name: "",
      age: "",
      job: "",
      mbti: "",
      appearanceKeywords: [],
      personalityTags: [],
      extraDescription: "",
    },
    ex: {
      selectedMaleCast: "",
      relationshipDuration: "",
      breakupTime: "",
      breakupReason: "",
      currentRelationshipState: "",
    },
    breakupStory: {
      firstMeeting: "",
      relationshipProcess: "",
      breakupProcess: "",
      afterBreakup: "",
      biggestRegret: "",
    },
    unsentLetter: {
      oneMoreSentence: "",
      ifRestart: "",
      question: "",
      unsaidWords: "",
    },
    xIntroLetterMaterial: {
      favoritePart: "",
      dislikedPart: "",
      strengths: "",
      weaknesses: "",
      regret: "",
      introduction: "",
    },
    preMeetingInterview: {
      answers: PRE_MEETING_QUESTIONS.map((question) => ({
        question,
        answer: "",
      })),
    },
    selectedFemaleCast: [],
  };
}

export function loadLocalSave(): SaveEnvelope | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as SaveEnvelope;
    if (!parsed.data || parsed.version !== 1) {
      return null;
    }

    return {
      ...parsed,
      data: mergeWithDefaults(parsed.data),
    };
  } catch {
    return null;
  }
}

export function saveLocalSave(save: SaveEnvelope) {
  if (typeof window === "undefined") {
    return;
  }

  // 失败不再静默：safeSetItem 捕获配额错误并浮出 UI
  safeSetItem(STORAGE_KEY, JSON.stringify(save));
}

/**
 * P0-1: 确保 GameSave 中的 selectedFemaleCast 已初始化。
 * 在 Day0Flow 初始化时调用，若女嘉宾名单为空则自动抽取并持久化。
 */
export function ensureFemaleCast(game: GameSave): GameSave {
  if (game.selectedFemaleCast && game.selectedFemaleCast.length > 0) {
    return game;
  }
  const maleNames = getMaleCastNames();
  const cast = assembleFemaleCast(maleNames, game.ex.selectedMaleCast, {
    excludeJobs: [game.player.job],
    excludeMbti: [game.player.mbti],
  });
  return { ...game, selectedFemaleCast: cast };
}

export function createEmptyDay0Save(): Day0Save {
  return {
    version: 1,
    phase: "idle",
    initial: null,
    postMeetingInterviewAnswers: [],
    day0Summary: "",
    updatedAt: new Date().toISOString(),
  };
}

export function loadDay0Save(): Day0Save | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(DAY0_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Day0Save;
    if (!parsed || parsed.version !== 1) {
      return null;
    }

    return {
      ...createEmptyDay0Save(),
      ...parsed,
      postMeetingInterviewAnswers: parsed.postMeetingInterviewAnswers ?? [],
      day0Summary: parsed.day0Summary ?? "",
    };
  } catch {
    return null;
  }
}

export function saveDay0Save(save: Day0Save) {
  if (typeof window === "undefined") {
    return;
  }

  safeSetItem(
    DAY0_STORAGE_KEY,
    JSON.stringify({
      ...save,
      updatedAt: new Date().toISOString(),
    }),
  );
}

export function createEmptyDay1Save(day = 1, selectedXName?: string): DaySave {
  const heart = createInitialHeartMap(selectedXName);
  return {
    version: DAY_SAVE_VERSION,
    day,
    phase: "idle",
    stats: {
      currentDay: day,
      heart,
      emotionalEnergy: randInt(70, 85),
      xIntel: 0,
      audienceAffinity: randInt(40, 60),
      trust: 50,
      jealousy: 0,
      highestAffectionTarget:
        selectedXName && selectedXName in heart ? selectedXName : "",
    },
    narrative: null,
    heartSignal: {
      recipient: "",
      content: "",
    },
    heartSignalHistory: [],
    nightInterviewAnswers: [],
    daySummary: "",
    updatedAt: new Date().toISOString(),
  };
}

export function loadDay1Save(): DaySave | null {
  const currentDay = loadCurrentDayNumber();
  return loadDaySave(currentDay);
}

export function loadCurrentDayNumber() {
  if (typeof window === "undefined") {
    return 1;
  }

  const raw = window.localStorage.getItem(CURRENT_DAY_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 1;

  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 21 ? parsed : 1;
}

export function loadCurrentDaySave(): DaySave | null {
  return loadDaySave(loadCurrentDayNumber());
}

export function loadDaySave(day: number): DaySave | null {
  if (typeof window === "undefined") {
    return null;
  }

  const normalizedDay = normalizeDay(day);
  const raw =
    window.localStorage.getItem(`${DAY_SAVE_PREFIX}${normalizedDay}`) ??
    (normalizedDay === 1
      ? window.localStorage.getItem(DAY1_STORAGE_KEY)
      : null);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as DaySave;
    // A2 单轨化：仅接受 version=2 的存档；旧档（version=1 或缺失）直接隔离，
    // 不做有损迁移（单标量 xAffection 无法还原成 6 人各自心动）。
    if (!parsed || parsed.version !== DAY_SAVE_VERSION) {
      return null;
    }
    const defaults = createEmptyDay1Save(normalizedDay);

    return {
      ...defaults,
      ...parsed,
      day: normalizedDay,
      stats: {
        ...defaults.stats,
        ...parsed.stats,
        currentDay: normalizedDay,
      },
      heartSignal: {
        recipient: parsed.heartSignal?.recipient ?? "",
        content: parsed.heartSignal?.content ?? "",
      },
      heartSignalHistory: parsed.heartSignalHistory ?? [],
      nightInterviewAnswers: parsed.nightInterviewAnswers ?? [],
      daySummary: parsed.daySummary ?? "",
    };
  } catch {
    return null;
  }
}

export function saveDay1Save(save: DaySave) {
  saveDaySave(save);
}

export function saveDaySave(save: DaySave) {
  if (typeof window === "undefined") {
    return;
  }

  const normalizedDay = normalizeDay(save.stats.currentDay || save.day || 1);
  const normalizedSave: DaySave = {
    ...save,
    day: normalizedDay,
    stats: {
      ...save.stats,
      currentDay: normalizedDay,
    },
    updatedAt: new Date().toISOString(),
  };

  // 失败不再静默：任一写入失败都会经 safeSetItem 浮出 UI（配额超限等）
  const serialized = JSON.stringify(normalizedSave);
  safeSetItem(CURRENT_DAY_KEY, String(normalizedDay));
  safeSetItem(`${DAY_SAVE_PREFIX}${normalizedDay}`, serialized);
  if (normalizedDay === 1) {
    safeSetItem(DAY1_STORAGE_KEY, serialized);
  }
}

function normalizeDay(day: number) {
  return Math.max(1, Math.min(21, Math.round(day)));
}

/**
 * 收集 Day1..currentDay-1 已生成的每日纪要（A6 记忆压缩·慢变中段）。
 * 按天升序返回，缺失的天自动跳过；用于"上下文三段式重排"的中段注入。
 */
export function collectPriorDigests(currentDay: number): MemoryDigest[] {
  const digests: MemoryDigest[] = [];
  const upper = normalizeDay(currentDay);
  for (let d = 1; d < upper; d++) {
    const save = loadDaySave(d);
    if (save?.memoryDigest) {
      digests.push(save.memoryDigest);
    }
  }
  return digests;
}

/**
 * 检测 localStorage 中是否存在「旧版本」每日存档（version !== 2）。
 * 用于在 UI 给出一次性升级提示，并提供导出逃生口（saveManager.exportSave）。
 * 注意：仅探测，不读取/不删除任何数据。
 */
export function hasLegacyDaySave(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    if (!(key.startsWith(DAY_SAVE_PREFIX) || key === DAY1_STORAGE_KEY)) {
      continue;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { version?: number };
      if (parsed?.version !== DAY_SAVE_VERSION) {
        return true;
      }
    } catch {
      // 解析失败视为无效旧档
      return true;
    }
  }
  return false;
}

/** 旧档升级提示是否已展示过（一次性）。 */
export function wasLegacySaveNotified(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  return window.localStorage.getItem(LEGACY_SAVE_NOTIFIED_KEY) === "1";
}

/** 标记旧档升级提示已展示。 */
export function markLegacySaveNotified(): void {
  if (typeof window === "undefined") {
    return;
  }
  safeSetItem(LEGACY_SAVE_NOTIFIED_KEY, "1");
}

function mergeWithDefaults(data: GameSave): GameSave {
  const defaults = createEmptyGameSave();

  return {
    ...defaults,
    ...data,
    api: { ...defaults.api, ...data.api },
    player: { ...defaults.player, ...data.player },
    ex: { ...defaults.ex, ...data.ex },
    breakupStory: { ...defaults.breakupStory, ...data.breakupStory },
    unsentLetter: { ...defaults.unsentLetter, ...data.unsentLetter },
    xIntroLetterMaterial: {
      ...defaults.xIntroLetterMaterial,
      ...data.xIntroLetterMaterial,
    },
    preMeetingInterview: {
      answers: PRE_MEETING_QUESTIONS.map((question, index) => ({
        question,
        answer:
          data.preMeetingInterview?.answers?.[index]?.answer ??
          defaults.preMeetingInterview.answers[index].answer,
      })),
    },
  };
}

export function createEmptyMessageHistory(): MessageHistory {
  return {
    messages: [],
  };
}

export function loadMessageHistory(): MessageHistory {
  if (typeof window === "undefined") {
    return createEmptyMessageHistory();
  }

  const raw = window.localStorage.getItem(MESSAGE_HISTORY_KEY);
  if (!raw) {
    return createEmptyMessageHistory();
  }

  try {
    const parsed = JSON.parse(raw) as MessageHistory;
    return {
      messages: parsed.messages ?? [],
    };
  } catch {
    return createEmptyMessageHistory();
  }
}

export function saveMessageHistory(history: MessageHistory) {
  if (typeof window === "undefined") {
    return;
  }

  safeSetItem(MESSAGE_HISTORY_KEY, JSON.stringify(history));
}

export function addReceivedMessage(day: number, content: string) {
  const history = loadMessageHistory();
  history.messages.push({
    day,
    from: "匿名",
    to: "玩家",
    content,
    timestamp: new Date().toISOString(),
  });
  saveMessageHistory(history);
}
