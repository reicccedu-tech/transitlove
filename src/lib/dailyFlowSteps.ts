import { DayPhase } from "@/core/DayManager";
import { DaySchedule } from "@/core/ProgramSchedule";
import { DayNarrative } from "@/types/dayTypes";

/**
 * E1a 抽离：每日主线步骤的纯函数层（原 DailyFlow.tsx 底部私有函数）。
 * 不含任何 React/存储依赖，可独立单测。行为与抽离前保持一致。
 */

export type FlowStepKind =
  | "morning"
  | "story"
  | "heartSignal"
  | "interview"
  | "observation"
  | "forum"
  | "summary";

export interface FlowStep {
  id: string;
  title: string;
  phaseType: string;
  kind: FlowStepKind;
}

export const FALLBACK_INTERVIEW_QUESTIONS = [
  "今天的录制中，你最在意的瞬间是什么？",
  "发送这条短信前，你犹豫过什么？",
  "你觉得自己今天更靠近过去，还是更靠近新的开始？",
];

export function getDayDisplayTitle(day: number) {
  if (day === 1) {
    return "正式录制第一天";
  }

  return `正式录制第${day}天`;
}

export function buildDailyFlowSteps(
  schedule: DaySchedule | undefined,
  currentDay: number,
): FlowStep[] {
  const coreSegments =
    currentDay === 1
      ? [
          "晨间状态",
          "入住宿舍",
          "简短互通姓名",
          "合作晚餐",
          "读X介绍信",
          "心动短信",
          "采访",
        ]
      : (schedule?.requiredSegments ?? [
          "晨间状态",
          "日常互动",
          "节目任务",
          "约会环节",
          "晚餐环节",
          "心动短信",
          "采访",
        ]);

  const normalizedSegments = ensureRequiredFlowTail(
    coreSegments.map(normalizeSegmentTitle),
    currentDay,
  );

  return normalizedSegments.map((title, index) => ({
    id: `${currentDay}-${index}-${title}`,
    title,
    phaseType: getPhaseTypeForSegment(title),
    kind: getStepKindForSegment(title),
  }));
}

function ensureRequiredFlowTail(segments: string[], currentDay: number) {
  const nextSegments = [...segments];

  if (!nextSegments.some((segment) => segment.includes("晨间状态"))) {
    nextSegments.unshift("晨间状态");
  }

  // Ensure summary exists
  if (!nextSegments.some((segment) => isSummarySegment(segment))) {
    nextSegments.push(currentDay >= 21 ? "节目总结" : "日终总结");
  }

  // C1 流程解耦：观察室/论坛不再强制进入每日主线（改由底部功能按钮点击触发，
  // 见 docs/16 C1/C2）。总结后直接进入下一天，每日只调 1 次 AI（总结）。

  return nextSegments;
}

function normalizeSegmentTitle(segment: string) {
  const trimmed = segment.trim();
  const titleMap: Record<string, string> = {
    出演者简短互通姓名: "简短互通姓名",
    读X写的介绍信: "读X介绍信",
    夜间采访: "采访",
    采访环节: "采访",
    夜间总结: "日终总结",
  };

  return titleMap[trimmed] ?? trimmed;
}

export function getStepKindForSegment(title: string): FlowStepKind {
  if (title.includes("晨间状态")) {
    return "morning";
  }
  if (title.includes("心动短信")) {
    return "heartSignal";
  }
  if (title.includes("采访")) {
    return "interview";
  }
  if (title.includes("观察室点评")) {
    return "observation";
  }
  if (title.includes("观众论坛")) {
    return "forum";
  }
  if (isSummarySegment(title)) {
    return "summary";
  }

  return "story";
}

export function getPhaseTypeForSegment(title: string) {
  if (title.includes("晨间状态")) {
    return "上午 / 晨间状态栏";
  }
  if (title.includes("心动短信")) {
    return "下午 / 心动短信";
  }
  if (title.includes("采访")) {
    return "下午 / 采访环节";
  }
  if (title.includes("观察室点评")) {
    return "夜晚 / 观察室点评";
  }
  if (title.includes("观众论坛")) {
    return "夜晚 / 观众论坛";
  }
  if (isSummarySegment(title)) {
    return "夜晚 / 夜间总结";
  }
  if (title.includes("晚餐")) {
    return "下午 / 晚餐环节";
  }
  if (title.includes("约会")) {
    return "上午 / 约会环节";
  }
  if (
    title.includes("任务") ||
    title.includes("游戏") ||
    title.includes("选择") ||
    title.includes("仪式") ||
    title.includes("介绍信") ||
    title.includes("告白") ||
    title.includes("线索")
  ) {
    return "上午 / 节目任务";
  }

  return "上午 / 日常互动";
}

export function mapStepToDayPhase(step: FlowStep | undefined): DayPhase {
  if (!step) {
    return "morning";
  }

  if (step.kind === "morning") {
    return "morning";
  }
  if (step.kind === "heartSignal") {
    return "heartSignal";
  }
  if (step.kind === "interview") {
    return "interview";
  }
  if (step.kind === "summary") {
    return "summary";
  }

  if (step.title.includes("晚餐")) {
    return "dinner";
  }
  if (step.title.includes("约会")) {
    return "date";
  }
  if (step.title.includes("任务") || step.title.includes("介绍信")) {
    return "task";
  }

  return "dailyInteraction";
}

export function getSegmentNarrativeText(
  step: FlowStep,
  narrative: DayNarrative | null | undefined,
) {
  if (!narrative) {
    return "本环节将根据当天生成的剧情承接展示，这里不预置固定正文。";
  }

  if (step.title.includes("晚餐") || step.title.includes("合作晚餐")) {
    return narrative.taskEvent?.description || narrative.dailyStory;
  }

  if (
    step.title.includes("任务") ||
    step.title.includes("约会") ||
    step.title.includes("告白") ||
    step.title.includes("介绍信") ||
    step.title.includes("线索")
  ) {
    return narrative.taskEvent?.description || narrative.dailyStory;
  }

  return narrative.dailyStory;
}

export function isSummarySegment(title: string) {
  return (
    title.includes("日终总结") ||
    title.includes("夜间总结") ||
    title.includes("节目总结")
  );
}
