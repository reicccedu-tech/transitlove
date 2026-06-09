export type Day0Phase =
  | "idle"
  | "initial-generated"
  | "interview-complete"
  | "summary-generated";

export type Day0InitialContent = {
  waitingRoom: string;
  xMeeting: string;
  postMeetingInterviewQuestions: string[];
};

export type Day0InterviewAnswer = {
  question: string;
  answer: string;
};

export type Day0Save = {
  version: 1;
  phase: Day0Phase;
  initial: Day0InitialContent | null;
  postMeetingInterviewAnswers: Day0InterviewAnswer[];
  day0Summary: string;
  rawInitialResponse?: string;
  rawSummaryResponse?: string;
  error?: string;
  updatedAt: string;
};

export type Day0InitialAiResponse = {
  waitingRoom: string;
  xMeeting: string;
  postMeetingInterviewQuestions: string[];
};

export type Day0SummaryAiResponse = {
  day0Summary: string;
};
