import { Day0Save } from "@/types/day0Types";
import { DaySave } from "@/types/dayTypes";
import {
  GameSave,
  PRE_MEETING_QUESTIONS,
  SaveEnvelope,
} from "@/types/game";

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

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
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

  window.localStorage.setItem(
    DAY0_STORAGE_KEY,
    JSON.stringify({
      ...save,
      updatedAt: new Date().toISOString(),
    }),
  );
}

export function createEmptyDay1Save(day = 1): DaySave {
  return {
    version: 1,
    day,
    phase: "idle",
    stats: {
      currentDay: day,
      xAffection: 5,
      emotionalEnergy: 50,
      xIntel: 0,
      audienceAffinity: 50,
      trust: 50,
      vulnerability: 40,
      jealousy: 0,
      highestAffectionTarget: "",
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
    (normalizedDay === 1 ? window.localStorage.getItem(DAY1_STORAGE_KEY) : null);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as DaySave;
    if (!parsed || parsed.version !== 1) {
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

  window.localStorage.setItem(CURRENT_DAY_KEY, String(normalizedDay));
  window.localStorage.setItem(
    `${DAY_SAVE_PREFIX}${normalizedDay}`,
    JSON.stringify(normalizedSave),
  );
  if (normalizedDay === 1) {
    window.localStorage.setItem(DAY1_STORAGE_KEY, JSON.stringify(normalizedSave));
  }
}

function normalizeDay(day: number) {
  return Math.max(1, Math.min(21, Math.round(day)));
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

  window.localStorage.setItem(
    MESSAGE_HISTORY_KEY,
    JSON.stringify(history),
  );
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
