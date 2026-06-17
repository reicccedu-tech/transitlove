"use client";

import { Ticket } from "lucide-react";
import { HeartMessagePanel } from "../HeartMessagePanel";
import { ObservationRoomPanel } from "../ObservationRoomPanel";
import { ForumPanel } from "../ForumPanel";
import { XRevealPanel } from "../XRevealPanel";
import { HeartSignalReveal } from "../HeartSignalReveal";
import { SceneChill } from "../SceneChill";
import { GeneratingPlaceholder } from "../GeneratingPlaceholder";
import {
  StageHeader,
  StatusBar,
  SegmentPlaceholderPanel,
  NightInterviewPanel,
  SummaryPanel,
} from "./DailyFlowPanels";
import {
  NightStatusBar,
  createEmptyNightStatus,
} from "./NightStatusBar";
import { DateTargetSelectPanel } from "./DateTargetSelectPanel";
import { AnonymousXChatPanel } from "./AnonymousXChatPanel";
import { PhaseContinueButton } from "./PhaseContinueButton";
import { isForcedEncounterDay } from "@/core/ProgramSchedule";
import { mergeHeartSignalHistory } from "@/lib/heartSignal";
import {
  createEmptyAnonymousXChat,
  getEligibleDateTargets,
  isAnonymousXChatComplete,
  isDateTargetSelected,
} from "@/lib/anonymousXChat";
import {
  FALLBACK_INTERVIEW_QUESTIONS,
  type FlowStep,
} from "@/lib/dailyFlowSteps";
import {
  PRIVILEGE_CARD_EFFECTS,
  type PrivilegeCard,
} from "@/core/PrivilegeCards";
import type { DaySave } from "@/types/dayTypes";
import type { GameSave } from "@/types/game";
import type { AiModule } from "@/hooks/useAiGeneration";
import type { DaySchedule } from "@/core/ProgramSchedule";
import type { Dispatch, SetStateAction } from "react";

export interface StepAiHandlers {
  isBusy: (module?: AiModule) => boolean;
  generateNarrative: () => Promise<void>;
  generateSummary: () => Promise<void>;
  generateHeartSignalRound: () => Promise<void>;
  generateAnonymousXReply: () => Promise<void>;
  generateObservationRoom: () => Promise<void>;
  generateForumPosts: () => Promise<void>;
}

export interface DailyFlowStepRendererProps {
  activeStep: FlowStep;
  day: DaySave;
  setDay: Dispatch<SetStateAction<DaySave>>;
  game: GameSave | null;
  schedule: DaySchedule | undefined;
  configReady: boolean;
  xRevealed: boolean;
  setXRevealed: (value: boolean) => void;
  interviewDone: boolean;
  interviewReady: boolean;
  inputsReady: boolean;
  privilegeCardCount: number;
  cardGrantedTonight: PrivilegeCard | null;
  ai: StepAiHandlers;
  onPhaseAdvance: () => void;
  onSkipInterview: () => void;
  onEnterFinalChoice: () => void;
}

export function DailyFlowStepRenderer({
  activeStep,
  day,
  setDay,
  game,
  schedule,
  configReady,
  xRevealed,
  setXRevealed,
  interviewDone,
  interviewReady,
  inputsReady,
  privilegeCardCount,
  cardGrantedTonight,
  ai,
  onPhaseAdvance,
  onSkipInterview,
  onEnterFinalChoice,
}: DailyFlowStepRendererProps) {
  if (activeStep.kind === "morning") {
    return (
      <>
        <StageHeader step={activeStep} />
        <StatusBar stats={day.stats} schedule={schedule} />
        <PhaseContinueButton
          onClick={() => void ai.generateNarrative()}
          disabled={!configReady}
          loading={ai.isBusy("narrative")}
          icon={ai.isBusy("narrative") ? "loader" : "play"}
          loadingLabel="生成剧情中..."
        >
          开始 Day{day.stats.currentDay}
        </PhaseContinueButton>
      </>
    );
  }

  if (activeStep.kind === "story") {
    if (activeStep.title.includes("X公开") && !xRevealed) {
      return (
        <>
          <StageHeader step={activeStep} />
          <XRevealPanel
            day={day.stats.currentDay}
            onComplete={() => setXRevealed(true)}
          />
          {xRevealed && (
            <PhaseContinueButton
              onClick={onPhaseAdvance}
              disabled={ai.isBusy()}
            >
              继续
            </PhaseContinueButton>
          )}
        </>
      );
    }

    if (activeStep.title.includes("女生约会选择") && game) {
      const chat = day.anonymousXChat ?? createEmptyAnonymousXChat();
      const candidates = getEligibleDateTargets(game.ex.selectedMaleCast);
      return (
        <>
          <StageHeader step={activeStep} />
          <DateTargetSelectPanel
            candidates={candidates}
            selected={chat.dateTarget}
            playerXName={game.ex.selectedMaleCast}
            onSelect={(name) =>
              setDay((prev) => ({
                ...prev,
                anonymousXChat: {
                  ...(prev.anonymousXChat ?? createEmptyAnonymousXChat()),
                  dateTarget: name,
                },
              }))
            }
          />
          <PhaseContinueButton
            onClick={onPhaseAdvance}
            disabled={!isDateTargetSelected(chat) || ai.isBusy()}
          >
            确认约会对象
          </PhaseContinueButton>
        </>
      );
    }

    if (activeStep.title.includes("匿名X短信交流") && game) {
      const chat = day.anonymousXChat ?? createEmptyAnonymousXChat();

      if (ai.isBusy("anonymousx")) {
        return (
          <>
            <StageHeader step={activeStep} />
            <GeneratingPlaceholder
              lines={2}
              messages={[
                "匿名短信正在私密通道中传递…",
                "节目组不会透露对方的身份…",
              ]}
            />
          </>
        );
      }

      return (
        <>
          <StageHeader step={activeStep} />
          <AnonymousXChatPanel
            dateTarget={chat.dateTarget}
            question={chat.question}
            reply={chat.reply}
            busy={ai.isBusy("anonymousx")}
            onQuestionChange={(value) =>
              setDay((prev) => ({
                ...prev,
                anonymousXChat: {
                  ...(prev.anonymousXChat ?? createEmptyAnonymousXChat()),
                  question: value,
                },
              }))
            }
            onSend={() => void ai.generateAnonymousXReply()}
          />
          <PhaseContinueButton
            onClick={onPhaseAdvance}
            disabled={!isAnonymousXChatComplete(chat) || ai.isBusy()}
          >
            继续
          </PhaseContinueButton>
        </>
      );
    }

    return (
      <>
        <StageHeader step={activeStep} />
        <SceneChill active={isForcedEncounterDay(day.stats.currentDay)}>
          <SegmentPlaceholderPanel step={activeStep} narrative={day.narrative} />
        </SceneChill>
        <PhaseContinueButton onClick={onPhaseAdvance} disabled={ai.isBusy()}>
          继续
        </PhaseContinueButton>
      </>
    );
  }

  if (activeStep.kind === "heartSignal") {
    const round = day.heartSignalRound;

    if (round) {
      return (
        <>
          <StageHeader step={activeStep} />
          <section className="glass-panel anim-fade-in-up rounded-xl p-5 space-y-3">
            <h3 className="text-lg font-semibold text-[#312938]">
              今晚的心动信箱
            </h3>
            <ul className="space-y-2 stagger-parent">
              {round.received.map((msg, i) => (
                <li
                  key={i}
                  className="glass-quiet-card anim-fade-in-up rounded-lg p-3 text-sm leading-relaxed"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <span className="mr-2 inline-flex rounded-full bg-pink-100 px-2 py-0.5 text-xs font-semibold text-pink-600">
                    匿名
                  </span>
                  {msg.content}
                </li>
              ))}
            </ul>
            <HeartSignalReveal chosen={round.xChoseMe} />
          </section>
          <PhaseContinueButton onClick={onPhaseAdvance} disabled={ai.isBusy()}>
            继续
          </PhaseContinueButton>
        </>
      );
    }

    if (ai.isBusy("heartsignal")) {
      return (
        <>
          <StageHeader step={activeStep} />
          <GeneratingPlaceholder
            lines={3}
            messages={[
              "心动信箱正在分拣今晚的短信…",
              "节目组在核对每一条匿名落款…",
              "你的短信已送达，回音正在路上…",
            ]}
          />
        </>
      );
    }

    return (
      <>
        <StageHeader step={activeStep} />
        <HeartMessagePanel
          recipient={day.heartSignal.recipient}
          content={day.heartSignal.content}
          onRecipientChange={(value) =>
            setDay((prev) => ({
              ...prev,
              heartSignal: { ...prev.heartSignal, recipient: value },
            }))
          }
          onContentChange={(value) =>
            setDay((prev) => ({
              ...prev,
              heartSignal: { ...prev.heartSignal, content: value },
            }))
          }
          onSaveHistory={() => {
            setDay((prev) => ({
              ...prev,
              heartSignalHistory: mergeHeartSignalHistory(
                prev.heartSignalHistory,
                [
                  {
                    day: prev.stats.currentDay,
                    recipient: prev.heartSignal.recipient,
                    content: prev.heartSignal.content,
                    timestamp: new Date().toISOString(),
                  },
                ],
              ),
            }));
          }}
          onComplete={() => void ai.generateHeartSignalRound()}
          currentDay={day.stats.currentDay}
        />
      </>
    );
  }

  if (activeStep.kind === "interview") {
    const interviewAnswers =
      day.nightInterviewAnswers.length > 0
        ? day.nightInterviewAnswers
        : FALLBACK_INTERVIEW_QUESTIONS.map((question) => ({
            question,
            answer: "",
          }));

    return (
      <>
        <StageHeader step={activeStep} />
        <NightInterviewPanel
          answers={interviewAnswers}
          onChange={(index, value) =>
            setDay((prev) => {
              const baseAnswers =
                prev.nightInterviewAnswers.length > 0
                  ? prev.nightInterviewAnswers
                  : interviewAnswers;
              const newAnswers = [...baseAnswers];
              newAnswers[index] = { ...newAnswers[index], answer: value };
              return { ...prev, nightInterviewAnswers: newAnswers };
            })
          }
        />
        <NightStatusBar
          privilegeCardCount={privilegeCardCount}
          value={day.nightStatus ?? createEmptyNightStatus()}
          onChange={(next) =>
            setDay((prev) => ({ ...prev, nightStatus: next }))
          }
        />
        <PhaseContinueButton
          onClick={onPhaseAdvance}
          disabled={!interviewDone || ai.isBusy()}
          icon="moon"
        >
          完成采访
        </PhaseContinueButton>
        {!interviewReady && (
          <div className="mt-2 text-center">
            <button
              type="button"
              onClick={onSkipInterview}
              disabled={ai.isBusy()}
              className="press-feedback text-sm font-medium text-[#7a6b7d] underline underline-offset-4 hover:text-[#5f5566] disabled:opacity-50"
            >
              凭直觉替我应答
            </button>
            <p className="mt-1 text-xs text-[#9a8fa0]">
              将由节目组依你的状态代为作答
            </p>
          </div>
        )}
      </>
    );
  }

  if (activeStep.kind === "observation") {
    return (
      <>
        <StageHeader step={activeStep} />
        <ObservationRoomPanel
          day={day.stats.currentDay}
          onRegenerate={ai.generateObservationRoom}
        />
        <PhaseContinueButton onClick={onPhaseAdvance} disabled={ai.isBusy()}>
          进入观众论坛
        </PhaseContinueButton>
      </>
    );
  }

  if (activeStep.kind === "forum") {
    return (
      <>
        <StageHeader step={activeStep} />
        <ForumPanel
          day={day.stats.currentDay}
          onComplete={onPhaseAdvance}
          onRefreshAI={ai.generateForumPosts}
        />
      </>
    );
  }

  return (
    <>
      <StageHeader step={activeStep} />
      {day.daySummary ? (
        <>
          <SummaryPanel summary={day.daySummary} />
          {cardGrantedTonight && (
            <section className="glass-panel anim-fade-in-up mt-4 rounded-xl border border-purple-200/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-[#312938]">
                <Ticket className="h-4 w-4 text-[#a78bfa]" aria-hidden="true" />
                换乘信箱 · 节目组通知
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4c4252]">
                今日随机任务完成出色，节目组向你发放特权卡「
                {cardGrantedTonight.type}」——
                {PRIVILEGE_CARD_EFFECTS[cardGrantedTonight.type]}
                。之后任意一晚都可以在夜间状态栏申请使用。
              </p>
            </section>
          )}
          {day.stats.currentDay >= 21 ? (
            <PhaseContinueButton
              onClick={onEnterFinalChoice}
              variant="final"
              icon="heart"
            >
              进入最终选择
            </PhaseContinueButton>
          ) : (
            <PhaseContinueButton
              onClick={onPhaseAdvance}
              disabled={ai.isBusy()}
            >
              进入 Day{day.stats.currentDay + 1}
            </PhaseContinueButton>
          )}
        </>
      ) : (
        <PhaseContinueButton
          onClick={() => void ai.generateSummary()}
          disabled={!inputsReady || ai.isBusy()}
          loading={ai.isBusy("summary")}
          icon={ai.isBusy("summary") ? "loader" : "sparkles"}
          loadingLabel="生成日终总结..."
          className=""
        >
          生成日终总结
        </PhaseContinueButton>
      )}
    </>
  );
}
