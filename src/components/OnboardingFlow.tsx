"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardPenLine,
  Eye,
  EyeOff,
  FileHeart,
  Heart,
  KeyRound,
  LoaderCircle,
  MessageCircleQuestion,
  Save,
  Sparkles,
  TestTube2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DailyFlow } from "@/components/DailyFlow";
import { Day0Flow } from "@/components/Day0Flow";
import { testOpenAIConnection } from "@/lib/ai";
import {
  createEmptyGameSave,
  loadLocalSave,
  saveLocalSave,
} from "@/lib/storage";
import {
  GameSave,
  MALE_CAST,
  PRE_MEETING_QUESTIONS,
  StepId,
} from "@/types/game";

const FLOW_STEPS: Array<{
  id: Exclude<StepId, "landing" | "complete" | "day0" | "day1">;
  label: string;
  eyebrow: string;
}> = [
  { id: "api", label: "API配置", eyebrow: "Step 1" },
  { id: "player", label: "出演者资料", eyebrow: "Step 2" },
  { id: "ex", label: "选择X", eyebrow: "Step 3" },
  { id: "breakup", label: "分手故事", eyebrow: "Step 4" },
  { id: "letter", label: "未寄出信", eyebrow: "Step 4.5" },
  { id: "xIntro", label: "X介绍信素材", eyebrow: "Step 5" },
  { id: "interview", label: "见面前采访", eyebrow: "Step 6" },
];

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  multiline?: boolean;
  rows?: number;
  required?: boolean;
  error?: string;
  onBlur?: () => void;
  revealable?: boolean;
};

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function isFilled(value: string) {
  return value.trim().length > 0;
}

function areAllFilled(values: string[]) {
  return values.every(isFilled);
}

export function OnboardingFlow() {
  const [hydrated, setHydrated] = useState(false);
  const [currentStep, setCurrentStep] = useState<StepId>("landing");
  const [game, setGame] = useState<GameSave>(() => createEmptyGameSave());
  const [testState, setTestState] = useState<{
    loading: boolean;
    message: string;
    ok: boolean | null;
  }>({
    loading: false,
    message: "",
    ok: null,
  });
  const [modelOptions, setModelOptions] = useState<string[]>([]);

  useEffect(() => {
    const saved = loadLocalSave();
    if (saved) {
      setGame(saved.data);
      setCurrentStep(saved.currentStep);
      if (saved.data.api.model) {
        setModelOptions([saved.data.api.model]);
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    saveLocalSave({
      version: 1,
      currentStep,
      updatedAt: new Date().toISOString(),
      data: game,
    });
  }, [currentStep, game, hydrated]);

  const activeIndex = FLOW_STEPS.findIndex((step) => step.id === currentStep);
  const activeStep = FLOW_STEPS.find((step) => step.id === currentStep);
  const progress =
    currentStep === "complete" || currentStep === "day0" || currentStep === "day1"
      ? 100
      : activeIndex >= 0
        ? ((activeIndex + 1) / FLOW_STEPS.length) * 100
        : 0;

  const canContinue = useMemo(() => {
    switch (currentStep) {
      case "landing":
        return true;
      case "api":
        return areAllFilled([
          game.api.baseUrl,
          game.api.apiKey,
          game.api.model,
        ]);
      case "player":
        return (
          areAllFilled([
            game.player.name,
            game.player.age,
            game.player.job,
            game.player.mbti,
          ]) &&
          game.player.appearanceKeywords.length > 0 &&
          game.player.personalityTags.length > 0
        );
      case "ex":
        return areAllFilled([
          game.ex.selectedMaleCast,
          game.ex.relationshipDuration,
          game.ex.breakupTime,
          game.ex.breakupReason,
          game.ex.currentRelationshipState,
        ]);
      case "breakup":
        return areAllFilled(Object.values(game.breakupStory));
      case "letter":
        return areAllFilled(Object.values(game.unsentLetter));
      case "xIntro":
        return areAllFilled(Object.values(game.xIntroLetterMaterial));
      case "interview":
        return game.preMeetingInterview.answers.every((item) =>
          isFilled(item.answer),
        );
      case "complete":
      case "day0":
      case "day1":
        return true;
      default:
        return false;
    }
  }, [currentStep, game]);

  function updateSection<Section extends keyof GameSave, Field extends keyof GameSave[Section]>(
    section: Section,
    field: Field,
    value: GameSave[Section][Field],
  ) {
    setGame((previous) => ({
      ...previous,
      [section]: {
        ...previous[section],
        [field]: value,
      },
    }));
  }

  function goNext() {
    if (currentStep === "landing") {
      setCurrentStep("api");
      return;
    }

    const index = FLOW_STEPS.findIndex((step) => step.id === currentStep);
    const next = FLOW_STEPS[index + 1]?.id ?? "complete";
    setCurrentStep(next);
  }

  function goBack() {
    if (currentStep === "day1") {
      setCurrentStep("day0");
      return;
    }

    if (currentStep === "day0") {
      setCurrentStep("complete");
      return;
    }

    if (currentStep === "complete") {
      setCurrentStep("interview");
      return;
    }

    const index = FLOW_STEPS.findIndex((step) => step.id === currentStep);
    if (index <= 0) {
      setCurrentStep("landing");
      return;
    }

    setCurrentStep(FLOW_STEPS[index - 1].id);
  }

  async function handleConnectionTest() {
    setTestState({ loading: true, message: "", ok: null });
    const result = await testOpenAIConnection(game.api);
    setTestState({ loading: false, message: result.message, ok: result.ok });

    if (!result.ok) {
      setModelOptions([]);
      setGame((previous) => ({
        ...previous,
        api: {
          ...previous.api,
          model: "",
        },
      }));
      return;
    }

    setModelOptions(result.models);
    setGame((previous) => ({
      ...previous,
      api: {
        ...previous.api,
        model: result.models.includes(previous.api.model)
          ? previous.api.model
          : "",
      },
    }));
  }

  function handleApiCredentialChange(
    field: "baseUrl" | "apiKey",
    value: string,
  ) {
    setModelOptions([]);
    setTestState({ loading: false, message: "", ok: null });
    setGame((previous) => ({
      ...previous,
      api: {
        ...previous.api,
        [field]: value,
        model: "",
      },
    }));
  }

  function handleModelChange(model: string) {
    updateSection("api", "model", model);
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <div className="studio-backdrop" aria-hidden="true" />

      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4 py-2">
          <button
            type="button"
            onClick={() => setCurrentStep("landing")}
            className="secondary-button inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
            换乘恋爱
          </button>
          <div className="hidden items-center gap-2 rounded-full bg-white/55 px-4 py-2 text-sm text-[#5d5364] shadow-soft backdrop-blur md:flex">
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{hydrated ? "已保存" : "读取中"}</span>
          </div>
        </header>

        {currentStep === "landing" ? (
          <LandingScreen onStart={goNext} />
        ) : (
          <div className="grid flex-1 gap-5 py-4 lg:grid-cols-[280px_minmax(0,1fr)] lg:py-7">
            <aside className="glass-panel rounded-xl p-4 lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
              <div className="mb-5">
                <p className="text-sm font-semibold text-[#776579]">
                  录制准备
                </p>
                <h2 className="mt-1 text-xl font-semibold text-ink">
                  {currentStep === "day0"
                    ? "Day0剧情"
                    : currentStep === "day1"
                      ? "Day1循环"
                    : currentStep === "complete"
                      ? "报名完成"
                      : activeStep?.label}
                </h2>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/58">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blush via-skyglass to-lavender"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <nav className="stagger-parent mt-5 space-y-2" aria-label="报名流程">
                {FLOW_STEPS.map((step, index) => {
                  const isActive = step.id === currentStep;
                  const isDone =
                    currentStep === "complete" ||
                    (activeIndex >= 0 && index < activeIndex);

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setCurrentStep(step.id)}
                      style={{ ["--i" as string]: index }}
                      className={cx(
                        "press-feedback flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition",
                        isActive
                          ? "bg-white/78 shadow-soft"
                          : "hover:bg-white/48",
                      )}
                    >
                      <span
                        className={cx(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                          isActive || isDone
                            ? "step-dot text-[#2f2936]"
                            : "bg-white/62 text-[#7c7182]",
                        )}
                      >
                        {isDone ? <Check className="h-4 w-4" /> : index + 1}
                      </span>
                      <span>
                        <span className="block text-xs text-[#7a6b82]">
                          {step.eyebrow}
                        </span>
                        <span className="block text-sm font-semibold text-ink">
                          {step.label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </nav>
            </aside>

            <section
              key={currentStep}
              className="glass-panel scrollbar-soft anim-fade-in min-h-[680px] rounded-xl p-5 sm:p-7 lg:p-8"
            >
              {currentStep === "api" && (
                <ApiStep
                  game={game}
                  testState={testState}
                  modelOptions={modelOptions}
                  onApiCredentialChange={handleApiCredentialChange}
                  onModelChange={handleModelChange}
                  onTest={handleConnectionTest}
                />
              )}
              {currentStep === "player" && (
                <PlayerStep game={game} updateSection={updateSection} />
              )}
              {currentStep === "ex" && (
                <ExStep game={game} updateSection={updateSection} />
              )}
              {currentStep === "breakup" && (
                <BreakupStep game={game} updateSection={updateSection} />
              )}
              {currentStep === "letter" && (
                <LetterStep game={game} updateSection={updateSection} />
              )}
              {currentStep === "xIntro" && (
                <XIntroStep game={game} updateSection={updateSection} />
              )}
              {currentStep === "interview" && (
                <InterviewStep game={game} setGame={setGame} />
              )}
              {currentStep === "complete" && (
                <CompleteStep onEnterDay0={() => setCurrentStep("day0")} />
              )}
              {currentStep === "day0" && (
                <Day0Flow
                  onBackToOnboarding={() => setCurrentStep("complete")}
                  onEnterDay1={() => setCurrentStep("day1")}
                />
              )}
              {currentStep === "day1" && (
                <DailyFlow onBackToDay0={() => setCurrentStep("day0")} />
              )}

              {currentStep !== "day0" && currentStep !== "day1" && (
              <div className="mt-8 flex flex-col-reverse gap-3 border-t border-white/50 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={goBack}
                  className="secondary-button press-feedback inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  返回
                </button>
                {currentStep !== "complete" && (
                  <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
                    <button
                      type="button"
                      onClick={goNext}
                      disabled={!canContinue}
                      className="primary-button press-feedback inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
                    >
                      保存并继续
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {!canContinue && (
                      <span
                        role="status"
                        className="text-xs font-medium text-[#8a7d92]"
                      >
                        请完成本步全部必填项后继续
                      </span>
                    )}
                  </div>
                )}
              </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}

function LandingScreen({ onStart }: { onStart: () => void }) {
  return (
    <section className="grid flex-1 items-end gap-6 pb-8 pt-12 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:pb-12 lg:pt-8">
      <div className="anim-fade-in-up max-w-3xl pb-4">
        <p className="mb-4 inline-flex rounded-full bg-white/62 px-4 py-2 text-sm font-semibold text-[#6a5a70] shadow-soft backdrop-blur">
          Pre-recording Day
        </p>
        <h1 className="text-4xl font-semibold leading-tight text-[#312938] sm:text-5xl lg:text-6xl">
          换乘恋爱
        </h1>
        <p className="mt-3 text-xl font-medium text-[#5f5566]">
          Transit Love
        </p>
      </div>

      <div className="glass-panel anim-fade-in-up rounded-xl p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
        <div className="flex items-start gap-3">
          <span className="step-dot flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
            <ClipboardPenLine className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#776579]">节目报名处</p>
            <h2 className="mt-1 text-2xl font-semibold text-ink">
              开始录制准备
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onStart}
          className="primary-button press-feedback mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold"
        >
          开始报名
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function StepHeader({
  icon,
  eyebrow,
  title,
}: {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <span className="step-dot flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
        {icon}
      </span>
      <div>
        <p className="text-sm font-semibold text-[#776579]">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink sm:text-3xl">
          {title}
        </h1>
      </div>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  multiline = false,
  rows = 4,
  required = false,
  error,
  onBlur,
  revealable = false,
}: TextFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const hasError = Boolean(error);
  const effectiveType = revealable && revealed ? "text" : type;
  const inputClass = cx(
    "soft-input min-h-11 rounded-lg px-4 text-sm",
    revealable && "pr-12",
    hasError && "input-invalid",
  );

  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-[#4c4252]">
        {label}
        {required && <span className="ml-1 text-[#c0698a]" aria-hidden="true">*</span>}
      </span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          rows={rows}
          aria-invalid={hasError}
          className={cx(
            "soft-input min-h-28 resize-y rounded-lg px-4 py-3 text-sm leading-6",
            hasError && "input-invalid",
          )}
        />
      ) : revealable ? (
        <span className="relative block">
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
            placeholder={placeholder}
            type={effectiveType}
            aria-invalid={hasError}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? "隐藏" : "显示"}
            aria-pressed={revealed}
            className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#7c7182] transition hover:bg-white/60"
          >
            {revealed ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </span>
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          type={effectiveType}
          aria-invalid={hasError}
          className={inputClass}
        />
      )}
      {hasError && (
        <span className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#a24b68]">
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          {error}
        </span>
      )}
    </label>
  );
}

function TagInput({
  label,
  values,
  onChange,
  placeholder,
  max = 5,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  max?: number;
}) {
  const [draft, setDraft] = useState("");

  function addTag() {
    const value = draft.trim();
    if (!value || values.includes(value) || values.length >= max) {
      setDraft("");
      return;
    }
    onChange([...values, value]);
    setDraft("");
  }

  return (
    <div>
      <span className="mb-2 block text-sm font-semibold text-[#4c4252]">
        {label}
      </span>
      <div className="soft-input rounded-lg px-3 py-3">
        <div className="flex flex-wrap gap-2">
          {values.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onChange(values.filter((item) => item !== value))}
              className="rounded-full bg-white/82 px-3 py-1 text-sm font-medium text-[#51465a] shadow-soft"
              title="移除"
            >
              {value}
            </button>
          ))}
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addTag();
              }
            }}
            onBlur={addTag}
            placeholder={values.length >= max ? "已达上限" : placeholder}
            className="min-h-8 min-w-[160px] flex-1 border-0 bg-transparent text-sm outline-none"
          />
        </div>
      </div>
      <p className="mt-2 text-xs italic text-[#786c80]">
        {values.length}/{max}
      </p>
    </div>
  );
}

type UpdateSection = <
  Section extends keyof GameSave,
  Field extends keyof GameSave[Section],
>(
  section: Section,
  field: Field,
  value: GameSave[Section][Field],
) => void;

function ApiStep({
  game,
  testState,
  modelOptions,
  onApiCredentialChange,
  onModelChange,
  onTest,
}: {
  game: GameSave;
  testState: { loading: boolean; message: string; ok: boolean | null };
  modelOptions: string[];
  onApiCredentialChange: (field: "baseUrl" | "apiKey", value: string) => void;
  onModelChange: (model: string) => void;
  onTest: () => void;
}) {
  const canTest = Boolean(game.api.baseUrl.trim() && game.api.apiKey.trim());
  const [touched, setTouched] = useState<{ baseUrl: boolean; apiKey: boolean }>({
    baseUrl: false,
    apiKey: false,
  });

  return (
    <div>
      <StepHeader
        icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 1"
        title="API配置"
      />
      <div className="grid gap-5">
        <TextField
          label="API Base URL"
          value={game.api.baseUrl}
          onChange={(value) => onApiCredentialChange("baseUrl", value)}
          placeholder="https://api.openai.com/v1"
          required
          onBlur={() => setTouched((prev) => ({ ...prev, baseUrl: true }))}
          error={
            touched.baseUrl && !isFilled(game.api.baseUrl)
              ? "请填写 API Base URL"
              : undefined
          }
        />
        <TextField
          label="API Key"
          value={game.api.apiKey}
          onChange={(value) => onApiCredentialChange("apiKey", value)}
          placeholder="sk-..."
          type="password"
          revealable
          required
          onBlur={() => setTouched((prev) => ({ ...prev, apiKey: true }))}
          error={
            touched.apiKey && !isFilled(game.api.apiKey)
              ? "请填写 API Key"
              : undefined
          }
        />
        {modelOptions.length > 0 && (
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#4c4252]">
              Model
            </span>
            <select
              value={game.api.model}
              onChange={(event) => onModelChange(event.target.value)}
              className="soft-input min-h-11 rounded-lg px-4 text-sm"
            >
              <option value="">请选择模型</option>
              {modelOptions.map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onTest}
          disabled={testState.loading || !canTest}
          className="secondary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
        >
          {testState.loading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <TestTube2 className="h-4 w-4" aria-hidden="true" />
          )}
          测试连接
        </button>
        {testState.message && (
          <p
            className={cx(
              "whitespace-pre-wrap text-sm font-medium",
              testState.ok ? "text-[#337a67]" : "text-[#a24b68]",
            )}
          >
            {testState.message}
          </p>
        )}
      </div>
      <p className="mt-4 text-xs italic text-[#74697c]">
        API Key 仅写入本地浏览器存档；测试连接只会从浏览器请求你的 Base URL。
      </p>
    </div>
  );
}

function PlayerStep({
  game,
  updateSection,
}: {
  game: GameSave;
  updateSection: UpdateSection;
}) {
  return (
    <div>
      <StepHeader
        icon={<UserRound className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 2"
        title="出演者资料"
      />
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          label="姓名"
          value={game.player.name}
          onChange={(value) => updateSection("player", "name", value)}
          placeholder="你的出演名"
        />
        <TextField
          label="年龄"
          value={game.player.age}
          onChange={(value) => updateSection("player", "age", value)}
          placeholder="例如 25"
          type="number"
        />
        <TextField
          label="职业"
          value={game.player.job}
          onChange={(value) => updateSection("player", "job", value)}
          placeholder="例如 摄影师"
        />
        <TextField
          label="MBTI"
          value={game.player.mbti}
          onChange={(value) => updateSection("player", "mbti", value)}
          placeholder="例如 INFJ"
        />
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <TagInput
          label="外貌关键词"
          values={game.player.appearanceKeywords}
          onChange={(values) =>
            updateSection("player", "appearanceKeywords", values)
          }
          placeholder="输入后回车"
        />
        <TagInput
          label="性格标签"
          values={game.player.personalityTags}
          onChange={(values) =>
            updateSection("player", "personalityTags", values)
          }
          placeholder="输入后回车"
        />
      </div>
      <div className="mt-5">
        <TextField
          label="补充描述"
          value={game.player.extraDescription}
          onChange={(value) =>
            updateSection("player", "extraDescription", value)
          }
          placeholder="家庭背景、兴趣爱好、穿搭风格、恋爱经历、雷点等"
          multiline
          rows={6}
        />
      </div>
    </div>
  );
}

function ExStep({
  game,
  updateSection,
}: {
  game: GameSave;
  updateSection: UpdateSection;
}) {
  return (
    <div>
      <StepHeader
        icon={<Heart className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 3"
        title="选择X"
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {MALE_CAST.map((cast) => {
          const selected = game.ex.selectedMaleCast === cast.name;
          return (
            <button
              key={cast.name}
              type="button"
              onClick={() =>
                updateSection("ex", "selectedMaleCast", cast.name)
              }
              className={cx(
                "min-h-[156px] rounded-lg border p-4 text-left transition",
                selected
                  ? "border-skyglass bg-white/84 shadow-soft"
                  : "border-white/52 bg-white/42 hover:bg-white/64",
              )}
            >
              <span className="block text-lg font-semibold text-ink">
                {cast.name}
              </span>
              <span className="mt-1 block text-sm text-[#6d6274]">
                {cast.mbti} · {cast.attachmentStyle}
              </span>
              <span className="mt-3 flex flex-wrap gap-2">
                {cast.labels.map((label) => (
                  <span
                    key={label}
                    className="rounded-full bg-white/74 px-2.5 py-1 text-xs font-medium text-[#5f5367]"
                  >
                    {label}
                  </span>
                ))}
              </span>
              <span className="mt-3 block text-sm text-[#655a6e]">
                {cast.expression}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <TextField
          label="恋爱时长"
          value={game.ex.relationshipDuration}
          onChange={(value) =>
            updateSection("ex", "relationshipDuration", value)
          }
          placeholder="例如 两年三个月"
        />
        <TextField
          label="分手时间"
          value={game.ex.breakupTime}
          onChange={(value) => updateSection("ex", "breakupTime", value)}
          placeholder="例如 半年前"
        />
        <TextField
          label="分手原因"
          value={game.ex.breakupReason}
          onChange={(value) => updateSection("ex", "breakupReason", value)}
          placeholder="节目组问卷记录"
        />
        <TextField
          label="当前关系状态"
          value={game.ex.currentRelationshipState}
          onChange={(value) =>
            updateSection("ex", "currentRelationshipState", value)
          }
          placeholder="例如 偶尔联系、完全断联"
        />
      </div>
    </div>
  );
}

function BreakupStep({
  game,
  updateSection,
}: {
  game: GameSave;
  updateSection: UpdateSection;
}) {
  return (
    <div>
      <StepHeader
        icon={<FileHeart className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 4"
        title="分手故事"
      />
      <div className="grid gap-5">
        <TextField
          label="相识过程"
          value={game.breakupStory.firstMeeting}
          onChange={(value) =>
            updateSection("breakupStory", "firstMeeting", value)
          }
          placeholder="第一次见面发生了什么"
          multiline
        />
        <TextField
          label="恋爱过程"
          value={game.breakupStory.relationshipProcess}
          onChange={(value) =>
            updateSection("breakupStory", "relationshipProcess", value)
          }
          placeholder="你们如何靠近，又如何相处"
          multiline
        />
        <TextField
          label="分手经过"
          value={game.breakupStory.breakupProcess}
          onChange={(value) =>
            updateSection("breakupStory", "breakupProcess", value)
          }
          placeholder="真正分开的那段过程"
          multiline
        />
        <TextField
          label="分手后的状态"
          value={game.breakupStory.afterBreakup}
          onChange={(value) =>
            updateSection("breakupStory", "afterBreakup", value)
          }
          placeholder="分开后你们如何面对彼此"
          multiline
        />
        <TextField
          label="最遗憾的事情"
          value={game.breakupStory.biggestRegret}
          onChange={(value) =>
            updateSection("breakupStory", "biggestRegret", value)
          }
          placeholder="到现在仍会想起的那件事"
          multiline
        />
      </div>
    </div>
  );
}

function LetterStep({
  game,
  updateSection,
}: {
  game: GameSave;
  updateSection: UpdateSection;
}) {
  return (
    <div>
      <StepHeader
        icon={<MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 4.5"
        title="未寄出信"
      />
      <div className="grid gap-5">
        <TextField
          label="如果还能说一句话"
          value={game.unsentLetter.oneMoreSentence}
          onChange={(value) =>
            updateSection("unsentLetter", "oneMoreSentence", value)
          }
          placeholder="那句话会是什么"
          multiline
        />
        <TextField
          label="如果重来一次"
          value={game.unsentLetter.ifRestart}
          onChange={(value) =>
            updateSection("unsentLetter", "ifRestart", value)
          }
          placeholder="你会改变什么"
          multiline
        />
        <TextField
          label="我最想问你的问题"
          value={game.unsentLetter.question}
          onChange={(value) => updateSection("unsentLetter", "question", value)}
          placeholder="一直没有问出口的问题"
          multiline
        />
        <TextField
          label="至今没说出口的话"
          value={game.unsentLetter.unsaidWords}
          onChange={(value) =>
            updateSection("unsentLetter", "unsaidWords", value)
          }
          placeholder="只留在心里的那一段"
          multiline
        />
      </div>
    </div>
  );
}

function XIntroStep({
  game,
  updateSection,
}: {
  game: GameSave;
  updateSection: UpdateSection;
}) {
  return (
    <div>
      <StepHeader
        icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 5"
        title="X介绍信素材"
      />
      <div className="grid gap-5">
        <TextField
          label="X最喜欢你的地方"
          value={game.xIntroLetterMaterial.favoritePart}
          onChange={(value) =>
            updateSection("xIntroLetterMaterial", "favoritePart", value)
          }
          placeholder="他曾经最容易心软的地方"
          multiline
        />
        <TextField
          label="X最讨厌你的地方"
          value={game.xIntroLetterMaterial.dislikedPart}
          onChange={(value) =>
            updateSection("xIntroLetterMaterial", "dislikedPart", value)
          }
          placeholder="他曾经认真提过的不满"
          multiline
        />
        <TextField
          label="X认为你的优点"
          value={game.xIntroLetterMaterial.strengths}
          onChange={(value) =>
            updateSection("xIntroLetterMaterial", "strengths", value)
          }
          placeholder="如果他说得客观一点"
          multiline
        />
        <TextField
          label="X认为你的缺点"
          value={game.xIntroLetterMaterial.weaknesses}
          onChange={(value) =>
            updateSection("xIntroLetterMaterial", "weaknesses", value)
          }
          placeholder="他可能会避开但仍记得的部分"
          multiline
        />
        <TextField
          label="X觉得最遗憾的事情"
          value={game.xIntroLetterMaterial.regret}
          onChange={(value) =>
            updateSection("xIntroLetterMaterial", "regret", value)
          }
          placeholder="站在他的角度，最难释怀的事"
          multiline
        />
        <TextField
          label="如果向陌生人介绍你，X会怎么说"
          value={game.xIntroLetterMaterial.introduction}
          onChange={(value) =>
            updateSection("xIntroLetterMaterial", "introduction", value)
          }
          placeholder="一句不像告白、却足够暴露关系的话"
          multiline
        />
      </div>
    </div>
  );
}

function InterviewStep({
  game,
  setGame,
}: {
  game: GameSave;
  setGame: React.Dispatch<React.SetStateAction<GameSave>>;
}) {
  function updateAnswer(index: number, answer: string) {
    setGame((previous) => ({
      ...previous,
      preMeetingInterview: {
        answers: previous.preMeetingInterview.answers.map((item, itemIndex) =>
          itemIndex === index ? { ...item, answer } : item,
        ),
      },
    }));
  }

  return (
    <div>
      <StepHeader
        icon={<ClipboardPenLine className="h-5 w-5" aria-hidden="true" />}
        eyebrow="Step 6"
        title="见面前采访"
      />
      <div className="grid gap-5">
        {PRE_MEETING_QUESTIONS.map((question, index) => (
          <TextField
            key={question}
            label={question}
            value={game.preMeetingInterview.answers[index]?.answer ?? ""}
            onChange={(value) => updateAnswer(index, value)}
            placeholder="镜头已经开始录制"
            multiline
            rows={5}
          />
        ))}
      </div>
    </div>
  );
}

function CompleteStep({ onEnterDay0 }: { onEnterDay0: () => void }) {
  return (
    <div className="flex min-h-[560px] items-center">
      <div className="max-w-2xl">
        <span className="step-dot flex h-12 w-12 items-center justify-center rounded-lg">
          <Check className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-5 text-sm font-semibold text-[#776579]">
          Pre-recording Complete
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">
          见面前资料已完成
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-[#5e5366]">
          当前阶段停在 Day0 前置准备，不生成 Day1~Day21、论坛、观察室或后日谈内容。
        </p>
        <button
          type="button"
          onClick={onEnterDay0}
          className="primary-button press-feedback mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold anim-scale-in"
        >
          进入Day0
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
