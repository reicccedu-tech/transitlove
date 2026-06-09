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

export type GameSave = {
  api: ApiConfig;
  player: PlayerProfile;
  ex: ExProfile;
  breakupStory: BreakupStory;
  unsentLetter: UnsentLetter;
  xIntroLetterMaterial: XIntroLetterMaterial;
  preMeetingInterview: PreMeetingInterview;
};

export type SaveEnvelope = {
  version: 1;
  currentStep: StepId;
  updatedAt: string;
  data: GameSave;
};

export type MaleCast = {
  name: string;
  mbti: string;
  labels: string[];
  attachmentStyle: string;
  expression: string;
};

export const MALE_CAST: MaleCast[] = [
  {
    name: "金泳勋",
    mbti: "INFP",
    labels: ["慢热", "冷都男", "细腻"],
    attachmentStyle: "回避型",
    expression: "观察、记住细节",
  },
  {
    name: "李贤在",
    mbti: "ENFP",
    labels: ["阳光", "外向", "幽默"],
    attachmentStyle: "安全型",
    expression: "言语肯定、陪伴",
  },
  {
    name: "李柱延",
    mbti: "ISTJ",
    labels: ["理性", "稳重", "克制"],
    attachmentStyle: "回避型",
    expression: "实际行动、冷静分析",
  },
  {
    name: "池昌民(Q)",
    mbti: "ENTP",
    labels: ["调皮", "戏谑", "聪明"],
    attachmentStyle: "焦虑型",
    expression: "调侃、幽默",
  },
  {
    name: "金善旴",
    mbti: "ISFJ",
    labels: ["温柔", "共情力强", "照顾型"],
    attachmentStyle: "安全型",
    expression: "陪伴、服务",
  },
  {
    name: "孙英宰(Eric)",
    mbti: "ESTP",
    labels: ["行动派", "热情", "冒险型"],
    attachmentStyle: "焦虑型",
    expression: "行动、冒险共享",
  },
];

export const PRE_MEETING_QUESTIONS = [
  "为什么参加节目？",
  "还爱着X吗？",
  "最害怕发生什么？",
  "如果见到X第一句话会说什么？",
  "你希望通过节目得到什么？",
];
