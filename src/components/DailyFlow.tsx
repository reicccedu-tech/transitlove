"use client";

import {
  ArrowLeft,
  ChevronRight,
  Heart,
  LoaderCircle,
  Moon,
  Play,
  Sparkles,
  SunMedium,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  createChatCompletion,
  getChatCompletionContent,
} from "@/lib/ai";
import {
  buildDay1NarrativeMessages,
  buildDay1SummaryMessages,
  buildObservationRoomMessages,
} from "@/lib/dayPrompt";
import {
  createEmptyDay1Save,
  loadCurrentDaySave,
  loadLocalSave,
  saveDaySave,
} from "@/lib/storage";
import { GameState } from "@/core/GameState";
import { DayManager, DayPhase } from "@/core/DayManager";
import { AttributeUpdater } from "@/core/AttributeUpdater";
import { getDaySchedule, DaySchedule } from "@/core/ProgramSchedule";
import { addXClue } from "@/core/XSystem";
import { addPost, createPost } from "@/lib/forumStorage";
import { addObservationEntry } from "@/lib/observationStorage";
import { HeartMessagePanel } from "./HeartMessagePanel";
import { ObservationRoomPanel } from "./ObservationRoomPanel";
import { XRevealPanel } from "./XRevealPanel";
import { PostShowPanel } from "./PostShowPanel";
import { DebugPanel } from "./DebugPanel";
import {
  DayNarrative,
  DayNarrativeAiResponse,
  DaySave,
  DayStats,
  DaySummaryAiResponse,
} from "@/types/dayTypes";
import { GameSave, MALE_CAST } from "@/types/game";

const FALLBACK_INTERVIEW_QUESTIONS = [
  "今天的录制中，你最在意的瞬间是什么？",
  "发送这条短信前，你犹豫过什么？",
  "你觉得自己今天更靠近过去，还是更靠近新的开始？",
];

type FlowStepKind =
  | "morning"
  | "story"
  | "heartSignal"
  | "interview"
  | "observation"
  | "summary";

interface FlowStep {
  id: string;
  title: string;
  phaseType: string;
  kind: FlowStepKind;
}

interface StatusItemProps {
  label: string;
  value: number | string;
}

function StatusItem({ label, value }: StatusItemProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-[#7a6b7d]">{label}</span>
      <span className="text-sm font-semibold text-[#312938]">{value}</span>
    </div>
  );
}

function StatusBar({ stats, schedule }: { stats: DayStats; schedule?: DaySchedule }) {
  return (
    <section className="glass-quiet rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <SunMedium className="h-4 w-4 text-[#f5a623]" />
        <span className="text-sm font-semibold text-[#5f5566]">晨间状态</span>
      </div>
      {schedule && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-600">
            {schedule.title}
          </span>
          <span className="inline-flex rounded-full bg-pink-100 px-3 py-1 text-xs font-semibold text-pink-600">
            {schedule.phase}
          </span>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <StatusItem label="Day" value={`Day${stats.currentDay}`} />
        <StatusItem label="对X心动值" value={stats.xAffection} />
        <StatusItem label="情感能量" value={stats.emotionalEnergy} />
        <StatusItem label="X情报值" value={stats.xIntel} />
        <StatusItem label="观众缘" value={stats.audienceAffinity} />
        <StatusItem label="信任值" value={stats.trust} />
        <StatusItem label="脆弱度" value={stats.vulnerability} />
        <StatusItem
          label="当前最高心动对象"
          value={stats.highestAffectionTarget || "-"}
        />
      </div>
    </section>
  );
}

function StageHeader({ step }: { step: FlowStep }) {
  return (
    <div className="mb-4 rounded-xl border border-white/60 bg-white/55 p-4 shadow-sm backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex rounded-full bg-purple-100 px-3 py-1 text-xs font-semibold text-purple-600">
          {step.phaseType}
        </span>
        <span className="inline-flex rounded-full bg-pink-100 px-3 py-1 text-xs font-semibold text-pink-600">
          {step.title}
        </span>
      </div>
      <h2 className="mt-2 text-xl font-semibold text-[#312938]">
        {step.title}
      </h2>
    </div>
  );
}

function SegmentPlaceholderPanel({
  step,
  narrative,
}: {
  step: FlowStep;
  narrative?: DayNarrative | null;
}) {
  const segmentText = getSegmentNarrativeText(step, narrative);

  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-1 h-5 w-5 flex-shrink-0 text-[#c084fc]" />
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8b7a8c]">
            {step.phaseType}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[#312938]">
            {step.title}
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[#4c4252] whitespace-pre-line">
            {segmentText}
          </p>
        </div>
      </div>
    </section>
  );
}

function NarrativePanel({ narrative }: { narrative: DayNarrative }) {
  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <Sparkles className="h-5 w-5 text-[#c084fc]" />
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-[#312938] mb-2">
            {narrative.taskEvent.scene}
          </h3>
          <p className="text-sm leading-relaxed text-[#4c4252] whitespace-pre-line">
            {narrative.dailyStory}
          </p>
          {narrative.taskEvent && (
            <div className="mt-4 p-3 rounded-lg bg-gradient-to-r from-purple-50 to-pink-50">
              <p className="text-xs font-semibold text-[#7a6b7d] mb-1">
                今日任务
              </p>
              <p className="text-sm text-[#4c4252]">
                {narrative.taskEvent.description}
              </p>
              <p className="text-xs text-[#8b7a8c] mt-1">
                预计效果: {narrative.taskEvent.effectPreview}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface HeartSignalPanelProps {
  recipient: string;
  content: string;
  onRecipientChange: (value: string) => void;
  onContentChange: (value: string) => void;
}

function HeartSignalPanel({
  recipient,
  content,
  onRecipientChange,
  onContentChange,
}: HeartSignalPanelProps) {
  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Heart className="h-5 w-5 text-[#f472b6]" />
        <h3 className="text-lg font-semibold text-[#312938]">心动短信</h3>
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium text-[#5f5566] mb-2">
          选择收件人
        </label>
        <select
          value={recipient}
          onChange={(e) => onRecipientChange(e.target.value)}
          className="soft-input w-full rounded-lg px-4 py-3 text-sm"
        >
          <option value="">请选择...</option>
          {MALE_CAST.map((member) => (
            <option key={member.name} value={member.name}>
              {member.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-[#5f5566] mb-2">
          短信内容
        </label>
        <textarea
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          placeholder="这一条必须由你亲自写..."
          rows={4}
          className="soft-input w-full min-h-28 resize-y rounded-lg px-4 py-3 text-sm leading-6"
        />
      </div>
    </section>
  );
}

interface NightInterviewPanelProps {
  answers: { question: string; answer: string }[];
  onChange: (index: number, value: string) => void;
}

function NightInterviewPanel({ answers, onChange }: NightInterviewPanelProps) {
  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Moon className="h-5 w-5 text-[#818cf8]" />
        <h3 className="text-lg font-semibold text-[#312938]">夜间采访</h3>
      </div>

      {answers.map((answer, index) => (
        <div key={index} className="mb-4">
          <p className="mb-2 text-sm font-semibold text-[#4c4252]">
            Q{index + 1}. {answer.question}
          </p>
          <textarea
            value={answer.answer}
            onChange={(e) => onChange(index, e.target.value)}
            placeholder="请亲自回答..."
            rows={3}
            className="soft-input w-full resize-y rounded-lg px-4 py-3 text-sm leading-6"
          />
        </div>
      ))}
    </section>
  );
}

function SummaryPanel({ summary }: { summary: string }) {
  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="h-5 w-5 text-[#c084fc]" />
        <h3 className="text-lg font-semibold text-[#312938]">日终总结</h3>
      </div>
      <p className="text-sm leading-relaxed text-[#4c4252] whitespace-pre-line">
        {summary}
      </p>
    </section>
  );
}

export function DailyFlow({
  onBackToDay0,
}: {
  onBackToDay0?: () => void;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [game, setGame] = useState<GameSave | null>(null);
  const [day, setDay] = useState<DaySave>(() => createEmptyDay1Save());
  const [busy, setBusy] = useState<string | null>(null);
  const [phase, setPhase] = useState<DayPhase>("morning");
  const [stepIndex, setStepIndex] = useState(0);
  const [dayManager] = useState(() => new DayManager());
  const [schedule, setSchedule] = useState<DaySchedule | undefined>(undefined);
  const [xRevealed, setXRevealed] = useState(false);

  useEffect(() => {
    const currentSchedule = getDaySchedule(day.stats.currentDay);
    setSchedule(currentSchedule);
  }, [day.stats.currentDay]);

  useEffect(() => {
    const localSave = loadLocalSave();
    const loadedGame = localSave?.data ?? null;
    setGame(loadedGame);

    const gameState = GameState.getInstance();
    if (loadedGame) {
      gameState.setGame(loadedGame);
    }

    const savedDay = loadCurrentDaySave() ?? createEmptyDay1Save();
    setDay(savedDay);
    gameState.setDaySave(savedDay.stats.currentDay, savedDay);
    gameState.setCurrentDay(savedDay.stats.currentDay);
    dayManager.loadDay(savedDay.stats.currentDay);
    setPhase(dayManager.getCurrentPhase());
    setStepIndex(0);

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    dayManager.setDaySave(day.stats.currentDay, day);
    saveDaySave(day);
  }, [day, hydrated]);

  const configReady = useMemo(() => {
    if (!game) return false;
    return Boolean(
      game.api.baseUrl.trim() &&
        game.api.apiKey.trim() &&
        game.api.model.trim() &&
      game.player.name.trim()
    );
  }, [game]);

  const flowSteps = useMemo(
    () => buildDailyFlowSteps(schedule, day.stats.currentDay),
    [schedule, day.stats.currentDay],
  );
  const activeStep = flowSteps[Math.min(stepIndex, flowSteps.length - 1)];

  const smsReady =
    day.heartSignal.recipient.trim() && day.heartSignal.content.trim();
  const interviewReady =
    day.nightInterviewAnswers.length > 0 &&
    day.nightInterviewAnswers.every((item) => item.answer.trim());
  const requiresHeartSignal = flowSteps.some((step) => step.kind === "heartSignal");
  const requiresInterview = flowSteps.some((step) => step.kind === "interview");
  const playerInputsReady = Boolean(
    (!requiresHeartSignal || smsReady) && (!requiresInterview || interviewReady),
  );

  const goToStep = (nextIndex: number) => {
    const normalizedIndex = Math.max(0, Math.min(nextIndex, flowSteps.length - 1));
    const nextStep = flowSteps[normalizedIndex];
    setStepIndex(normalizedIndex);
    setPhase(mapStepToDayPhase(nextStep));
  };

  const goToNextStep = () => {
    goToStep(stepIndex + 1);
  };

  const handleGenerateNarrative = async () => {
    if (!game || busy) return;

    setBusy("narrative");
    try {
      const messages = buildDay1NarrativeMessages(game, day);
      const response = await createChatCompletion(
        game.api,
        messages,
        { maxTokens: 3000 }
      );
      const content = getChatCompletionContent(response);

      const parsed: DayNarrativeAiResponse = JSON.parse(content);
      const attributeUpdater = new AttributeUpdater();

      setDay((prev) => {
        const updatedStats = attributeUpdater.applyStatChanges(
          prev.stats,
          parsed.statChanges ?? {}
        );
        return {
          ...prev,
          narrative: parsed,
          stats: updatedStats,
        };
      });

      if (!day.nightInterviewAnswers.length) {
        setDay((prev) => ({
          ...prev,
          nightInterviewAnswers: parsed.nightInterviewQuestions.map((q: string) => ({
            question: q,
            answer: "",
          })),
        }));
      }

      goToNextStep();
    } catch (error) {
      console.error("Failed to generate narrative:", error);
    } finally {
      setBusy(null);
    }
  };

  const handleGenerateSummary = async () => {
    if (!game || busy) return;

    setBusy("summary");
    try {
      const messages = buildDay1SummaryMessages(game, day);
      const response = await createChatCompletion(
        game.api,
        messages,
        { maxTokens: 2000 }
      );
      const content = getChatCompletionContent(response);

      const parsed: DaySummaryAiResponse = JSON.parse(content);
      const attributeUpdater = new AttributeUpdater();

      setDay((prev) => {
        const updatedStats = attributeUpdater.applyStatChanges(
          prev.stats,
          parsed.statChanges ?? {}
        );
        return {
          ...prev,
          daySummary: parsed.daySummary,
          stats: updatedStats,
        };
      });

      setPhase("summary");

      await generateForumPost();
      await generateObservationRoom();
      generateXClues();
    } catch (error) {
      console.error("Failed to generate summary:", error);
    } finally {
      setBusy(null);
    }
  };

  const generateForumPost = async () => {
    const post = createPost(
      day.stats.currentDay,
      `Day${day.stats.currentDay} 精彩瞬间`,
      day.daySummary?.substring(0, 200) + "...",
      "热心观众",
      {
        audienceAffinity: Math.floor(Math.random() * 10) - 3,
      }
    );
    addPost(post);
  };

  const generateObservationRoom = async () => {
    if (!game) return;
    
    try {
      const messages = buildObservationRoomMessages(game, day);
      const response = await createChatCompletion(
        game.api,
        messages,
        { maxTokens: 1500 }
      );
      const content = getChatCompletionContent(response);
      const observations = JSON.parse(content);
      
      observations.forEach((obs: any) => {
        addObservationEntry({
          day: day.stats.currentDay,
          guestName: obs.guestName,
          comment: obs.comment,
          timestamp: new Date().toISOString(),
          effects: obs.effects,
        });
      });
    } catch (error) {
      console.error("Failed to generate observation room:", error);
    }
  };

  const generateXClues = () => {
    const schedule = getDaySchedule(day.stats.currentDay);
    if (!schedule || schedule.xClueWeight < 10) return;

    const castNames = MALE_CAST.map((c) => c.name);
    const randomSource = castNames[Math.floor(Math.random() * castNames.length)];
    const randomTarget = castNames[Math.floor(Math.random() * castNames.length)];
    
    const clueType = schedule.xClueWeight < 40 ? "weak" : 
                     schedule.xClueWeight < 70 ? "medium" : "strong";
    
    addXClue(
      day.stats.currentDay,
      randomSource,
      randomTarget,
      getRandomClueDescription(clueType),
      clueType
    );
  };

  const getRandomClueDescription = (type: "weak" | "medium" | "strong") => {
    const descriptions: Record<string, string[]> = {
      weak: [
        "不经意间流露出熟悉的眼神",
        "提到了某个共同经历的地方",
        "使用了对方习惯的表达方式",
        "对某个话题表现出特别的反应",
      ],
      medium: [
        "回忆起过去一起做过的事情",
        "使用了只有彼此才知道的昵称",
        "展现出对对方喜好的了解",
        "在关键时刻保护了对方",
      ],
      strong: [
        "直接提到了两人的过去关系",
        "展现出只有前任才知道的细节",
        "情绪激动地回忆起分手原因",
        "公开承认了两人的特殊关系",
      ],
    };
    const list = descriptions[type];
    return list[Math.floor(Math.random() * list.length)];
  };

  const handleAdvanceDay = () => {
    if (busy) return;
    
    setBusy("advanceDay");
    dayManager.setDaySave(day.stats.currentDay, day);

    if (dayManager.advanceDay()) {
      const newDay = dayManager.getCurrentDay();
      const newDaySave = dayManager.getDaySave(newDay);
      if (newDaySave) {
        setDay(newDaySave);
      } else {
        const emptySave = createEmptyDay1Save(newDay);
        dayManager.setDaySave(newDay, emptySave);
        setDay(emptySave);
      }
      setSchedule(getDaySchedule(newDay));
      setXRevealed(false);
      setStepIndex(0);
      setPhase("morning");
    }
    setBusy(null);
  };

  const handlePhaseAdvance = () => {
    if (activeStep?.kind === "heartSignal" && !smsReady) return;
    if (activeStep?.kind === "interview" && !interviewReady) return;
    if (activeStep?.kind === "summary") {
      handleGenerateSummary();
      return;
    }

    goToNextStep();
  };

  const renderPhaseContent = () => {
    if (phase === "finalChoice") {
      return (
        <section className="glass-panel rounded-xl p-6">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-red-500 to-pink-500 mb-4">
              <Heart className="h-10 w-10 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-[#312938] mb-2">
              最终选择
            </h2>
            <p className="text-[#7a6b7d]">Day21 - 最终告白日</p>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg bg-gradient-to-r from-red-50 to-pink-50 p-4">
              <h3 className="font-semibold text-[#c53030] mb-2">
                现在，是做出最终选择的时候了
              </h3>
              <p className="text-sm text-[#4c4252]">
                在《换乘恋爱》的这段旅程中，你经历了心动、误会、成长和蜕变。
                现在，请做出你的最终选择。
              </p>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#5f5566]">
                选择你想告白的对象：
              </p>
              {MALE_CAST.map((cast) => (
                <button
                  key={cast.name}
                  onClick={() => {
                    dayManager.advanceToPostShow();
                    setPhase("postShow");
                  }}
                  className="w-full flex items-center justify-between rounded-lg bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold">
                      {cast.name.charAt(0)}
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-[#312938]">{cast.name}</p>
                      <p className="text-xs text-[#7a6b7d]">{cast.mbti}</p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[#d1d5db]" />
                </button>
              ))}
            </div>
          </div>
        </section>
      );
    }

    if (phase === "postShow") {
      return <PostShowPanel onRestart={onBackToDay0} />;
    }

    if (!activeStep) {
      return null;
    }

    if (activeStep.kind === "morning") {
      return (
        <>
          <StageHeader step={activeStep} />
          <StatusBar stats={day.stats} schedule={schedule} />
          <button
            onClick={handleGenerateNarrative}
            disabled={!configReady || !!busy}
            className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy === "narrative" ? (
              <>
                <LoaderCircle className="h-5 w-5 animate-spin" />
                生成剧情中...
              </>
            ) : (
              <>
                <Play className="h-5 w-5" />
                开始 Day{day.stats.currentDay}
              </>
            )}
          </button>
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
              <button
                onClick={handlePhaseAdvance}
                disabled={!!busy}
                className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-5 w-5" />
                继续
              </button>
            )}
          </>
        );
      }

      return (
        <>
          <StageHeader step={activeStep} />
          <SegmentPlaceholderPanel step={activeStep} narrative={day.narrative} />
          <button
            onClick={handlePhaseAdvance}
            disabled={!!busy}
            className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-5 w-5" />
            继续
          </button>
        </>
      );
    }

    if (activeStep.kind === "heartSignal") {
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
                heartSignalHistory: [
                  ...prev.heartSignalHistory,
                  {
                    day: prev.stats.currentDay,
                    recipient: prev.heartSignal.recipient,
                    content: prev.heartSignal.content,
                    timestamp: new Date().toISOString(),
                  },
                ],
              }));
            }}
            onComplete={handlePhaseAdvance}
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
                newAnswers[index] = {
                  ...newAnswers[index],
                  answer: value,
                };
                return { ...prev, nightInterviewAnswers: newAnswers };
              })
            }
          />
          <button
            onClick={handlePhaseAdvance}
            disabled={!interviewReady || !!busy}
            className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Moon className="h-5 w-5" />
            完成采访
          </button>
        </>
      );
    }

    if (activeStep.kind === "observation") {
      return (
        <>
          <StageHeader step={activeStep} />
          <ObservationRoomPanel day={day.stats.currentDay} />
          <button
            onClick={handlePhaseAdvance}
            disabled={!!busy}
            className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-5 w-5" />
            进入日终总结
          </button>
        </>
      );
    }

    return (
      <>
        <StageHeader step={activeStep} />
        {day.daySummary ? (
          <>
            <SummaryPanel summary={day.daySummary} />
            {day.stats.currentDay >= 21 ? (
              <button
                onClick={() => {
                  dayManager.advanceToFinalChoice();
                  setPhase("finalChoice");
                }}
                className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl"
              >
                <Heart className="h-5 w-5" />
                进入最终选择
              </button>
            ) : (
              <button
                onClick={handleAdvanceDay}
                className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl"
              >
                <ChevronRight className="h-5 w-5" />
                进入下一天
              </button>
            )}
          </>
        ) : (
          <button
            onClick={handleGenerateSummary}
            disabled={!playerInputsReady || !!busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy === "summary" ? (
              <>
                <LoaderCircle className="h-5 w-5 animate-spin" />
                生成日终总结...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                生成日终总结
              </>
            )}
          </button>
        )}
      </>
    );
  };

  const renderDebugPanel = () => (
    <DebugPanel
      day={day}
      dayManager={dayManager}
      onDayChange={(targetDay) => {
        dayManager.loadDay(targetDay);
        const newSave = dayManager.getDaySave(targetDay) ?? createEmptyDay1Save(targetDay);
        dayManager.setDaySave(targetDay, newSave);
        setDay(newSave);
        setSchedule(getDaySchedule(targetDay));
        setXRevealed(false);
        setStepIndex(0);
        setPhase(dayManager.getCurrentPhase());
      }}
      onStatChange={(stats) => {
        setDay((prev) => ({ ...prev, stats }));
      }}
      onReset={() => {
        if (typeof window !== "undefined") {
          window.localStorage.clear();
          window.location.reload();
        }
      }}
    />
  );

  if (!hydrated) {
    return (
      <>
        <div className="flex items-center justify-center min-h-screen">
          <LoaderCircle className="h-8 w-8 text-purple-500 animate-spin" />
        </div>
        {renderDebugPanel()}
      </>
    );
  }

  if (!configReady) {
    return (
      <>
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-[#5f5566]">配置未完成</p>
            {onBackToDay0 && (
              <button
                onClick={onBackToDay0}
                className="mt-4 flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 font-semibold text-white shadow-lg"
              >
                <ArrowLeft className="h-4 w-4" />
                返回配置
              </button>
            )}
          </div>
        </div>
        {renderDebugPanel()}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
      <div className="mx-auto max-w-4xl px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Heart className="h-6 w-6 text-[#f472b6]" />
            <h1 className="text-xl font-semibold text-[#312938]">
              {getDayDisplayTitle(day.stats.currentDay)}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {flowSteps.map((step, index) => (
              <div
                key={step.id}
                title={`${step.phaseType}：${step.title}`}
                className={`w-3 h-3 rounded-full ${
                  index < stepIndex
                    ? "bg-green-500"
                    : index === stepIndex
                    ? "bg-purple-500"
                    : "bg-gray-300"
                }`}
              />
            ))}
          </div>
        </div>

        {renderPhaseContent()}
      </div>

      {renderDebugPanel()}
    </div>
  );
}

function getDayDisplayTitle(day: number) {
  if (day === 1) {
    return "正式录制第一天";
  }

  return `正式录制第${day}天`;
}

function buildDailyFlowSteps(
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
      : schedule?.requiredSegments ?? [
          "晨间状态",
          "日常互动",
          "节目任务",
          "约会环节",
          "晚餐环节",
          "心动短信",
          "采访",
        ];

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

  const summaryIndex = nextSegments.findIndex((segment) =>
    isSummarySegment(segment),
  );
  if (!nextSegments.some((segment) => segment.includes("观察室点评"))) {
    if (summaryIndex >= 0) {
      nextSegments.splice(summaryIndex, 0, "观察室点评");
    } else {
      nextSegments.push("观察室点评");
    }
  }

  if (!nextSegments.some((segment) => isSummarySegment(segment))) {
    nextSegments.push(currentDay >= 21 ? "节目总结" : "日终总结");
  }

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

function getStepKindForSegment(title: string): FlowStepKind {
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
  if (isSummarySegment(title)) {
    return "summary";
  }

  return "story";
}

function getPhaseTypeForSegment(title: string) {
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
    return "下午 / 观察室点评";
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

function mapStepToDayPhase(step: FlowStep | undefined): DayPhase {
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

function getSegmentNarrativeText(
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

function isSummarySegment(title: string) {
  return title.includes("日终总结") || title.includes("夜间总结") || title.includes("节目总结");
}
