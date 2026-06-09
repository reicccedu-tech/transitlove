export type DayNumber = number;

export type HeartSignalHistoryItem = {
  day: number;
  recipient: string;
  content: string;
  timestamp: string;
};

export type DayStats = {
  currentDay: number;
  xAffection: number;
  emotionalEnergy: number;
  xIntel: number;
  audienceAffinity: number;
  trust: number;
  vulnerability: number;
  jealousy: number;
  highestAffectionTarget: string;
};

export type DayPhase =
  | "idle"
  | "daytime-generated"
  | "player-input-complete"
  | "summary-generated";

export type DayNarrative = {
  dailyStory: string;
  taskEvent: {
    title: string;
    type: string;
    scene: string;
    description: string;
    effectPreview: string;
  };
  nightInterviewQuestions: string[];
  statChanges: Partial<DayStats>;
};

export type HeartSignalMessage = {
  recipient: string;
  content: string;
};

export type NightInterviewAnswer = {
  question: string;
  answer: string;
};

export type DaySave = {
  version: 1;
  day: DayNumber;
  phase: DayPhase;
  stats: DayStats;
  narrative: DayNarrative | null;
  heartSignal: HeartSignalMessage;
  heartSignalHistory: HeartSignalHistoryItem[];
  nightInterviewAnswers: NightInterviewAnswer[];
  daySummary: string;
  rawNarrativeResponse?: string;
  rawSummaryResponse?: string;
  error?: string;
  updatedAt: string;
};

export type DayNarrativeAiResponse = DayNarrative;

export type DaySummaryAiResponse = {
  daySummary: string;
  statChanges?: Partial<DayStats>;
};
