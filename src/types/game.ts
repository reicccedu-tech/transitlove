export type StepId =
  | "landing"
  | "api"
  | "player"
  | "ex"
  | "breakup"
  | "letter"
  | "xIntro"
  | "interview"
  | "complete"
  | "day0"
  | "day1";

import type { FemaleCastMember } from "@/lib/femaleCastRegistry";

export type ApiConfig = {
  baseUrl: string;
  apiKey: string;
  model: string;
};

export type PlayerProfile = {
  name: string;
  age: string;
  job: string;
  mbti: string;
  appearanceKeywords: string[];
  personalityTags: string[];
  extraDescription: string;
};

export type ExProfile = {
  selectedMaleCast: string;
  relationshipDuration: string;
  breakupTime: string;
  breakupReason: string;
  currentRelationshipState: string;
};

export type BreakupStory = {
  firstMeeting: string;
  relationshipProcess: string;
  breakupProcess: string;
  afterBreakup: string;
  biggestRegret: string;
};

export type UnsentLetter = {
  oneMoreSentence: string;
  ifRestart: string;
  question: string;
  unsaidWords: string;
};

export type XIntroLetterMaterial = {
  favoritePart: string;
  dislikedPart: string;
  strengths: string;
  weaknesses: string;
  regret: string;
  introduction: string;
};

export type InterviewAnswer = {
  question: string;
  answer: string;
};

export type PreMeetingInterview = {
  answers: InterviewAnswer[];
};

/** 预声明，避免循环引用（FemaleCastMember 定义在 femaleCastRegistry 中）。 */
/* 类型已从 femaleCastRegistry 导入，见下方 re-export。 */

export type GameSave = {
  api: ApiConfig;
  player: PlayerProfile;
  ex: ExProfile;
  breakupStory: BreakupStory;
  unsentLetter: UnsentLetter;
  xIntroLetterMaterial: XIntroLetterMaterial;
  preMeetingInterview: PreMeetingInterview;
  /** B7 女嘉宾抽取结果（P0-1：5 位女性出演者名单，Day1 起注入提示词）。 */
  selectedFemaleCast: FemaleCastMember[];
};

export type SaveEnvelope = {
  version: 1;
  currentStep: StepId;
  updatedAt: string;
  data: GameSave;
};

// 男性出演者数据已收敛到单一来源 src/lib/characterRegistry.ts。
// 此处仅 re-export，保证全部 `import { MALE_CAST } from "@/types/game"` 的引用点不变。
export type { MaleCast } from "@/lib/characterRegistry";
export { maleCast as MALE_CAST } from "@/lib/characterRegistry";

/**
 * 女性出演者类型，引用自 femaleCastRegistry（B7）。
 * Day1 起注入提示词的 5 位女嘉宾名单，含姓名、MBTI、简短标签（不含 X 配对至Day14）。
 */

export const PRE_MEETING_QUESTIONS = [
  "为什么参加节目？",
  "还爱着X吗？",
  "最害怕发生什么？",
  "如果见到X第一句话会说什么？",
  "你希望通过节目得到什么？",
];
