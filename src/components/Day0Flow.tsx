"use client";

import {
  ArrowLeft,
  Check,
  ClipboardPenLine,
  LoaderCircle,
  Play,
  RefreshCcw,
  Sparkles,
  Video,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createChatCompletion, getChatCompletionContent } from "@/lib/ai";
import {
  buildDay0InitialMessages,
  buildDay0SummaryMessages,
} from "@/lib/day0Prompt";
import {
  createEmptyDay0Save,
  ensureFemaleCast,
  loadDay0Save,
  loadLocalSave,
  saveDay0Save,
  saveLocalSave,
} from "@/lib/storage";
import {
  Day0InitialAiResponse,
  Day0InitialContent,
  Day0Save,
  Day0SummaryAiResponse,
} from "@/types/day0Types";
import { GameSave } from "@/types/game";

const FALLBACK_INTERVIEW_QUESTIONS = [
  "刚才见到X的第一瞬间，你最先注意到的是什么？",
  "你觉得你们之间还有没说完的话吗？",
  "如果下一次再见面，你希望自己能做到什么？",
];

type BusyState = "initial" | "summary" | null;

export function Day0Flow({
  onBackToOnboarding,
  onEnterDay1,
}: {
  onBackToOnboarding?: () => void;
  onEnterDay1?: () => void;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [game, setGame] = useState<GameSave | null>(null);
  const [day0, setDay0] = useState<Day0Save>(() => createEmptyDay0Save());
  const [busy, setBusy] = useState<BusyState>(null);

  useEffect(() => {
    const localSave = loadLocalSave();
    if (localSave?.data) {
      // P0-1: 确保女嘉宾名单已初始化
      const updated = ensureFemaleCast(localSave.data);
      if (updated !== localSave.data) {
        saveLocalSave({ ...localSave, data: updated });
      }
      setGame(updated);
    } else {
      setGame(null);
    }
    setDay0(loadDay0Save() ?? createEmptyDay0Save());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    saveDay0Save(day0);
  }, [day0, hydrated]);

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

  const interviewComplete =
    day0.postMeetingInterviewAnswers.length > 0 &&
    day0.postMeetingInterviewAnswers.every((item) => item.answer.trim());

  async function generateInitialDay0() {
    if (!game || !configReady) {
      return;
    }

    setBusy("initial");
    setDay0((previous) => ({ ...previous, error: undefined }));

    try {
      const response = await createChatCompletion(
        game.api,
        buildDay0InitialMessages(game),
        {
          temperature: 0.86,
          maxTokens: 5600,
        },
      );
      const text = getChatCompletionContent(response);
      const parsed = parseJsonPayload<Day0InitialAiResponse>(text);
      const initial = normalizeInitialContent(parsed);

      setDay0({
        version: 1,
        phase: "initial-generated",
        initial,
        postMeetingInterviewAnswers: initial.postMeetingInterviewQuestions.map(
          (question) => ({
            question,
            answer: "",
          }),
        ),
        day0Summary: "",
        rawInitialResponse: text,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      setDay0((previous) => ({
        ...previous,
        error:
          error instanceof Error
            ? "Day0录制素材整理失败，请稍后重试。"
            : "Day0录制素材整理失败，请稍后重试。",
      }));
    } finally {
      setBusy(null);
    }
  }

  function updateInterviewAnswer(index: number, answer: string) {
    setDay0((previous) => ({
      ...previous,
      phase:
        previous.phase === "summary-generated"
          ? "interview-complete"
          : previous.phase,
      day0Summary:
        previous.phase === "summary-generated" ? "" : previous.day0Summary,
      postMeetingInterviewAnswers: previous.postMeetingInterviewAnswers.map(
        (item, itemIndex) => (itemIndex === index ? { ...item, answer } : item),
      ),
    }));
  }

  async function generateSummary() {
    if (!game || !day0.initial || !interviewComplete) {
      return;
    }

    setBusy("summary");
    setDay0((previous) => ({ ...previous, error: undefined }));

    try {
      const response = await createChatCompletion(
        game.api,
        buildDay0SummaryMessages(game, {
          ...day0,
          phase: "interview-complete",
        }),
        {
          temperature: 0.82,
          maxTokens: 2600,
        },
      );
      const text = getChatCompletionContent(response);
      const parsed = parseJsonPayload<Day0SummaryAiResponse>(text);

      if (!parsed.day0Summary?.trim()) {
        throw new Error("Day0总结素材不完整，正在重新整理…");
      }

      setDay0((previous) => ({
        ...previous,
        phase: "summary-generated",
        day0Summary: parsed.day0Summary.trim(),
        rawSummaryResponse: text,
        updatedAt: new Date().toISOString(),
      }));
    } catch (error) {
      setDay0((previous) => ({
        ...previous,
        error:
          error instanceof Error
            ? "Day0总结素材整理失败，请稍后重试。"
            : "Day0总结素材整理失败，请稍后重试。",
      }));
    } finally {
      setBusy(null);
    }
  }

  if (!hydrated) {
    return (
      <ShellHeader
        title="Day0准备日"
        eyebrow="Loading"
        onBackToOnboarding={onBackToOnboarding}
      >
        <div className="glass-quiet rounded-xl p-6 text-sm text-[#675c6e]">
          正在读取本地报名资料。
        </div>
      </ShellHeader>
    );
  }

  if (!game || !configReady) {
    return (
      <ShellHeader
        title="Day0准备日"
        eyebrow="Pre-recording Day"
        onBackToOnboarding={onBackToOnboarding}
      >
        <div className="glass-quiet rounded-xl p-6">
          <p className="text-base font-semibold text-ink">报名资料还不完整</p>
          <p className="mt-2 text-sm leading-6 text-[#675c6e]">
            请先完成API配置、出演者资料和X选择，再进入Day0。
          </p>
          {onBackToOnboarding && (
            <button
              type="button"
              onClick={onBackToOnboarding}
              className="secondary-button mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              返回报名资料
            </button>
          )}
        </div>
      </ShellHeader>
    );
  }

  return (
    <ShellHeader
      title="Day0准备日"
      eyebrow="13:00 - 20:00"
      onBackToOnboarding={onBackToOnboarding}
    >
      <div className="grid gap-5">
        <div className="grid gap-3 md:grid-cols-3">
          <InfoPill label="出演者" value={game.player.name || "未填写"} />
          <InfoPill label="X" value={game.ex.selectedMaleCast || "未选择"} />
          <InfoPill label="模型" value={game.api.model || "未填写"} />
        </div>

        <div className="glass-quiet rounded-xl p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#776579]">
                Day0剧情生成
              </p>
              <h2 className="mt-1 text-xl font-semibold text-ink">
                与X见面前 / 一对一见面
              </h2>
            </div>
            <button
              type="button"
              onClick={generateInitialDay0}
              disabled={busy !== null}
              className="primary-button press-feedback inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
            >
              {busy === "initial" ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : day0.initial ? (
                <RefreshCcw className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {day0.initial ? "重新生成Day0" : "生成Day0剧情"}
            </button>
          </div>
          {day0.error && (
            <p className="mt-4 rounded-lg bg-white/72 px-4 py-3 text-sm font-medium text-[#a24b68]">
              {day0.error}
            </p>
          )}
        </div>

        {day0.initial && (
          <>
            <SceneCard
              icon={<Video className="h-5 w-5" aria-hidden="true" />}
              eyebrow="Scene 1"
              title="与X见面前等待室"
              body={day0.initial.waitingRoom}
            />
            <SceneCard
              icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
              eyebrow="Scene 2"
              title="与X一对一见面"
              body={day0.initial.xMeeting}
            />
            <InterviewPanel
              answers={day0.postMeetingInterviewAnswers}
              busy={busy}
              complete={interviewComplete}
              onChange={updateInterviewAnswer}
              onGenerateSummary={generateSummary}
            />
          </>
        )}

        {day0.day0Summary && (
          <>
            <SceneCard
              icon={<Check className="h-5 w-5" aria-hidden="true" />}
              eyebrow="Day0 Summary"
              title="Day0总结"
              body={day0.day0Summary}
            />
            {onEnterDay1 && (
              <div className="glass-quiet rounded-xl p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#776579]">
                      Next Template
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-ink">
                      进入Day1正式录制
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onEnterDay1}
                    className="primary-button press-feedback inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
                  >
                    进入Day1
                    <Play className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ShellHeader>
  );
}

function ShellHeader({
  title,
  eyebrow,
  onBackToOnboarding,
  children,
}: {
  title: string;
  eyebrow: string;
  onBackToOnboarding?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="step-dot flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
            <Video className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#776579]">{eyebrow}</p>
            <h1 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">
              {title}
            </h1>
          </div>
        </div>
        {onBackToOnboarding && (
          <button
            type="button"
            onClick={onBackToOnboarding}
            className="secondary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            报名资料
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass-quiet rounded-lg p-4">
      <p className="text-xs font-semibold text-[#7a6b82]">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-ink">{value}</p>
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
    <article className="glass-quiet anim-fade-in-up rounded-xl p-5">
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

function InterviewPanel({
  answers,
  busy,
  complete,
  onChange,
  onGenerateSummary,
}: {
  answers: Day0Save["postMeetingInterviewAnswers"];
  busy: BusyState;
  complete: boolean;
  onChange: (index: number, answer: string) => void;
  onGenerateSummary: () => void;
}) {
  return (
    <section className="glass-quiet anim-fade-in-up rounded-xl p-5">
      <div className="mb-5 flex items-start gap-3">
        <span className="step-dot flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
          <ClipboardPenLine className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm font-semibold text-[#776579]">Interview</p>
          <h2 className="mt-1 text-xl font-semibold text-ink">见面后采访</h2>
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
      <button
        type="button"
        onClick={onGenerateSummary}
        disabled={!complete || busy !== null}
        className="primary-button press-feedback mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
      >
        {busy === "summary" ? (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        生成Day0总结
      </button>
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
    throw new Error("节目素材格式异常，正在重新整理…");
  }

  return JSON.parse(withoutFence.slice(start, end + 1)) as T;
}

function normalizeInitialContent(
  response: Day0InitialAiResponse,
): Day0InitialContent {
  if (!response.waitingRoom?.trim() || !response.xMeeting?.trim()) {
    throw new Error("模型返回缺少等待室或见面剧情。");
  }

  const questions = response.postMeetingInterviewQuestions
    ?.filter((question) => question.trim())
    .slice(0, 5);
  const normalizedQuestions =
    questions && questions.length >= 3
      ? questions
      : FALLBACK_INTERVIEW_QUESTIONS;

  return {
    waitingRoom: response.waitingRoom.trim(),
    xMeeting: response.xMeeting.trim(),
    postMeetingInterviewQuestions: normalizedQuestions,
  };
}
