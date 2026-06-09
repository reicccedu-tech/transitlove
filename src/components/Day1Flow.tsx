"use client";

import {
  ArrowLeft,
  Check,
  ClipboardPenLine,
  Heart,
  LoaderCircle,
  MessageSquareHeart,
  Moon,
  Play,
  RefreshCcw,
  Send,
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
} from "@/lib/dayPrompt";
import {
  createEmptyDay1Save,
  loadDay1Save,
  loadLocalSave,
  saveDay1Save,
} from "@/lib/storage";
import {
  DayNarrative,
  DayNarrativeAiResponse,
  DaySave,
  DayStats,
  DaySummaryAiResponse,
} from "@/types/dayTypes";
import { GameSave, MALE_CAST } from "@/types/game";

type BusyState = "narrative" | "summary" | null;

const FALLBACK_INTERVIEW_QUESTIONS = [
  "今天第一次正式录制，你最在意的瞬间是什么？",
  "发送这条短信前，你犹豫过什么？",
  "你觉得自己今天更靠近过去，还是更靠近新的开始？",
];

export function Day1Flow({
  onBackToDay0,
}: {
  onBackToDay0?: () => void;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [game, setGame] = useState<GameSave | null>(null);
  const [day, setDay] = useState<DaySave>(() => createEmptyDay1Save());
  const [busy, setBusy] = useState<BusyState>(null);

  useEffect(() => {
    const localSave = loadLocalSave();
    setGame(localSave?.data ?? null);
    setDay(loadDay1Save() ?? createEmptyDay1Save());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    saveDay1Save(day);
  }, [day, hydrated]);

  const configReady = useMemo(() => {
    if (!game) {
      return false;
    }

    return Boolean(
      game.api.baseUrl.trim() &&
        game.api.apiKey.trim() &&
        game.api.model.trim() &&
        game.player.name.trim() &&
        game.ex.selectedMaleCast.trim(),
    );
  }, [game]);

  const smsReady =
    day.heartSignal.recipient.trim() && day.heartSignal.content.trim();
  const interviewReady =
    day.nightInterviewAnswers.length > 0 &&
    day.nightInterviewAnswers.every((item) => item.answer.trim());
  const playerInputsReady = Boolean(smsReady && interviewReady);

  async function generateNarrative() {
    if (!game || !configReady) {
      return;
    }

    setBusy("narrative");
    setDay((previous) => ({ ...previous, error: undefined }));

    try {
      const response = await createChatCompletion(
        game.api,
        buildDay1NarrativeMessages(game, day),
        {
          temperature: 0.88,
          maxTokens: 5200,
        },
      );
      const text = getChatCompletionContent(response);
      const parsed = parseJsonPayload<DayNarrativeAiResponse>(text);
      const narrative = normalizeNarrative(parsed);

      setDay((previous) => ({
        ...previous,
        phase: "daytime-generated",
        narrative,
        stats: applyStatChanges(previous.stats, narrative.statChanges),
        nightInterviewAnswers: narrative.nightInterviewQuestions.map(
          (question) => ({
            question,
            answer: "",
          }),
        ),
        heartSignal: {
          recipient: "",
          content: "",
        },
        daySummary: "",
        rawNarrativeResponse: text,
        error: undefined,
        updatedAt: new Date().toISOString(),
      }));
    } catch (error) {
      setDay((previous) => ({
        ...previous,
        error:
          error instanceof Error
            ? error.message
            : "Day1剧情生成失败，请检查模型返回。",
      }));
    } finally {
      setBusy(null);
    }
  }

  function updateSms(field: "recipient" | "content", value: string) {
    setDay((previous) => ({
      ...previous,
      phase:
        previous.phase === "summary-generated"
          ? "player-input-complete"
          : previous.phase,
      daySummary:
        previous.phase === "summary-generated" ? "" : previous.daySummary,
      heartSignal: {
        ...previous.heartSignal,
        [field]: value,
      },
    }));
  }

  function updateInterviewAnswer(index: number, answer: string) {
    setDay((previous) => ({
      ...previous,
      phase:
        previous.phase === "summary-generated"
          ? "player-input-complete"
          : previous.phase,
      daySummary:
        previous.phase === "summary-generated" ? "" : previous.daySummary,
      nightInterviewAnswers: previous.nightInterviewAnswers.map(
        (item, itemIndex) =>
          itemIndex === index ? { ...item, answer } : item,
      ),
    }));
  }

  async function generateSummary() {
    if (!game || !day.narrative || !playerInputsReady) {
      return;
    }

    setBusy("summary");
    setDay((previous) => ({ ...previous, error: undefined }));

    try {
      const response = await createChatCompletion(
        game.api,
        buildDay1SummaryMessages(game, {
          ...day,
          phase: "player-input-complete",
        }),
        {
          temperature: 0.84,
          maxTokens: 3200,
        },
      );
      const text = getChatCompletionContent(response);
      const parsed = parseJsonPayload<DaySummaryAiResponse>(text);

      if (!parsed.daySummary?.trim()) {
        throw new Error("模型没有返回Day1总结正文。");
      }

      setDay((previous) => ({
        ...previous,
        phase: "summary-generated",
        stats: applyStatChanges(previous.stats, parsed.statChanges ?? {}),
        daySummary: parsed.daySummary.trim(),
        rawSummaryResponse: text,
        error: undefined,
        updatedAt: new Date().toISOString(),
      }));
    } catch (error) {
      setDay((previous) => ({
        ...previous,
        error:
          error instanceof Error
            ? error.message
            : "Day1总结生成失败，请检查模型返回。",
      }));
    } finally {
      setBusy(null);
    }
  }

  if (!hydrated) {
    return (
      <DayShell eyebrow="Loading" title="Day1正式录制" onBack={onBackToDay0}>
        <div className="glass-quiet rounded-xl p-6 text-sm text-[#675c6e]">
          正在读取本地Day1存档。
        </div>
      </DayShell>
    );
  }

  if (!game || !configReady) {
    return (
      <DayShell
        eyebrow="Day1"
        title="正式录制第一天"
        onBack={onBackToDay0}
      >
        <div className="glass-quiet rounded-xl p-6">
          <p className="text-base font-semibold text-ink">资料还不完整</p>
          <p className="mt-2 text-sm leading-6 text-[#675c6e]">
            请先完成开场配置和API配置，再进入Day1。
          </p>
        </div>
      </DayShell>
    );
  }

  return (
    <DayShell eyebrow="Day1" title="正式录制第一天" onBack={onBackToDay0}>
      <div className="grid gap-5">
        <StatusBar stats={day.stats} />

        <div className="glass-quiet rounded-xl p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#776579]">
                单日循环模板
              </p>
              <h2 className="mt-1 text-xl font-semibold text-ink">
                日常剧情 / 约会或任务事件
              </h2>
            </div>
            <button
              type="button"
              onClick={generateNarrative}
              disabled={busy !== null}
              className="primary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
            >
              {busy === "narrative" ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : day.narrative ? (
                <RefreshCcw className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {day.narrative ? "重新生成Day1白天" : "生成Day1白天剧情"}
            </button>
          </div>
          {day.error && (
            <p className="mt-4 rounded-lg bg-white/72 px-4 py-3 text-sm font-medium text-[#a24b68]">
              {day.error}
            </p>
          )}
        </div>

        {day.narrative && (
          <>
            <SceneCard
              icon={<SunMedium className="h-5 w-5" aria-hidden="true" />}
              eyebrow="Morning / Afternoon"
              title="日常剧情"
              body={day.narrative.dailyStory}
            />
            <EventCard event={day.narrative.taskEvent} />
            <HeartSignalPanel
              selectedX={game.ex.selectedMaleCast}
              recipient={day.heartSignal.recipient}
              content={day.heartSignal.content}
              onChange={updateSms}
            />
            <NightInterviewPanel
              answers={day.nightInterviewAnswers}
              onChange={updateInterviewAnswer}
            />
            <div className="glass-quiet rounded-xl p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#776579]">
                    Night Summary
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-ink">
                    当日总结
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={generateSummary}
                  disabled={!playerInputsReady || busy !== null}
                  className="primary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
                >
                  {busy === "summary" ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  生成Day1总结
                </button>
              </div>
            </div>
          </>
        )}

        {day.daySummary && (
          <SceneCard
            icon={<Check className="h-5 w-5" aria-hidden="true" />}
            eyebrow="Day1 Summary"
            title="Day1当日总结"
            body={day.daySummary}
          />
        )}
      </div>
    </DayShell>
  );
}

function DayShell({
  eyebrow,
  title,
  onBack,
  children,
}: {
  eyebrow: string;
  title: string;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="step-dot flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
            <SunMedium className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#776579]">{eyebrow}</p>
            <h1 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">
              {title}
            </h1>
          </div>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="secondary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Day0
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function StatusBar({ stats }: { stats: DayStats }) {
  return (
    <section className="glass-quiet rounded-xl p-4">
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

function StatusItem({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-lg bg-white/64 px-4 py-3 shadow-soft">
      <p className="text-xs font-semibold text-[#7a6b82]">{label}</p>
      <p className="mt-1 text-lg font-semibold text-ink">{value}</p>
    </div>
  );
}

function SceneCard({
  icon,
  eyebrow,
  title,
  body,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <article className="glass-quiet rounded-xl p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="step-dot flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
          {icon}
        </span>
        <div>
          <p className="text-sm font-semibold text-[#776579]">{eyebrow}</p>
          <h2 className="mt-1 text-xl font-semibold text-ink">{title}</h2>
        </div>
      </div>
      <div className="whitespace-pre-wrap text-[15px] leading-8 text-[#463d4c]">
        {body}
      </div>
    </article>
  );
}

function EventCard({ event }: { event: DayNarrative["taskEvent"] }) {
  return (
    <article className="glass-quiet rounded-xl p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="step-dot flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
          <Heart className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-[#776579]">
            {event.type} / {event.scene}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-ink">
            {event.title}
          </h2>
        </div>
      </div>
      <p className="whitespace-pre-wrap text-[15px] leading-8 text-[#463d4c]">
        {event.description}
      </p>
      <p className="mt-4 rounded-lg bg-white/64 px-4 py-3 text-sm font-medium text-[#675c6e]">
        {event.effectPreview}
      </p>
    </article>
  );
}

function HeartSignalPanel({
  selectedX,
  recipient,
  content,
  onChange,
}: {
  selectedX: string;
  recipient: string;
  content: string;
  onChange: (field: "recipient" | "content", value: string) => void;
}) {
  return (
    <section className="glass-quiet rounded-xl p-5">
      <div className="mb-5 flex items-start gap-3">
        <span className="step-dot flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
          <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-[#776579]">Heart Signal</p>
          <h2 className="mt-1 text-xl font-semibold text-ink">心动短信</h2>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#4c4252]">
            收件人
          </span>
          <select
            value={recipient}
            onChange={(event) => onChange("recipient", event.target.value)}
            className="soft-input min-h-11 rounded-lg px-4 text-sm"
          >
            <option value="">请选择</option>
            {MALE_CAST.map((cast) => (
              <option key={cast.name} value={cast.name}>
                {cast.name}
                {cast.name === selectedX ? "（X）" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[#4c4252]">
            短信内容
          </span>
          <textarea
            value={content}
            onChange={(event) => onChange("content", event.target.value)}
            placeholder="这一条必须由你亲自写"
            rows={4}
            className="soft-input min-h-28 resize-y rounded-lg px-4 py-3 text-sm leading-6"
          />
        </label>
      </div>
      <p className="mt-3 inline-flex items-center gap-2 text-xs italic text-[#786c80]">
        <Send className="h-3.5 w-3.5" aria-hidden="true" />
        AI不会替你选择收件人或撰写短信。
      </p>
    </section>
  );
}

function NightInterviewPanel({
  answers,
  onChange,
}: {
  answers: DaySave["nightInterviewAnswers"];
  onChange: (index: number, answer: string) => void;
}) {
  return (
    <section className="glass-quiet rounded-xl p-5">
      <div className="mb-5 flex items-start gap-3">
        <span className="step-dot flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
          <Moon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-[#776579]">Interview</p>
          <h2 className="mt-1 text-xl font-semibold text-ink">夜间采访</h2>
        </div>
      </div>
      <div className="grid gap-4">
        {answers.map((item, index) => (
          <label key={item.question} className="block">
            <span className="mb-2 block text-sm font-semibold text-[#4c4252]">
              {item.question}
            </span>
            <textarea
              value={item.answer}
              onChange={(event) => onChange(index, event.target.value)}
              placeholder="这一段由你亲自回答"
              rows={5}
              className="soft-input min-h-28 resize-y rounded-lg px-4 py-3 text-sm leading-6"
            />
          </label>
        ))}
      </div>
    </section>
  );
}

function parseJsonPayload<T>(text: string): T {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("模型返回的内容不是JSON对象。");
  }

  return JSON.parse(withoutFence.slice(start, end + 1)) as T;
}

function normalizeNarrative(response: DayNarrativeAiResponse): DayNarrative {
  if (!response.dailyStory?.trim() || !response.taskEvent?.description?.trim()) {
    throw new Error("模型返回缺少日常剧情或任务事件。");
  }

  const questions = response.nightInterviewQuestions
    ?.filter((question) => question.trim())
    .slice(0, 5);

  return {
    dailyStory: response.dailyStory.trim(),
    taskEvent: {
      title: response.taskEvent.title?.trim() || "节目任务",
      type: response.taskEvent.type?.trim() || "节目任务",
      scene: response.taskEvent.scene?.trim() || "换乘小屋",
      description: response.taskEvent.description.trim(),
      effectPreview:
        response.taskEvent.effectPreview?.trim() ||
        "属性可能随剧情产生轻微波动。",
    },
    nightInterviewQuestions:
      questions && questions.length >= 3
        ? questions
        : FALLBACK_INTERVIEW_QUESTIONS,
    statChanges: response.statChanges ?? {},
  };
}

function applyStatChanges(stats: DayStats, changes: Partial<DayStats>) {
  return {
    currentDay: stats.currentDay,
    xAffection: clamp(stats.xAffection + (changes.xAffection ?? 0), 0, 10),
    emotionalEnergy: clamp(
      stats.emotionalEnergy + (changes.emotionalEnergy ?? 0),
      0,
      100,
    ),
    xIntel: clamp(stats.xIntel + (changes.xIntel ?? 0), 0, 100),
    audienceAffinity: clamp(
      stats.audienceAffinity + (changes.audienceAffinity ?? 0),
      0,
      100,
    ),
    trust: clamp(stats.trust + (changes.trust ?? 0), 0, 100),
    vulnerability: clamp(stats.vulnerability + (changes.vulnerability ?? 0), 0, 100),
    jealousy: clamp(stats.jealousy + (changes.jealousy ?? 0), 0, 100),
    highestAffectionTarget: stats.highestAffectionTarget,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)));
}
