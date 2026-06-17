"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Heart,
  Sparkles,
  RotateCcw,
  TrendingUp,
  TrendingDown,
  MessageSquare,
  Star,
  Calendar,
  Quote,
  BookOpen,
  Minus,
  Lock,
  LoaderCircle,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import {
  PostShowData,
  loadPostShowData,
  setRomanceAccountEnabled,
  type AttributeSnapshot,
} from "@/lib/postShowStorage";
import {
  POST_SHOW_EXTRA_DEFS,
  POST_SHOW_PHASE_DEFS,
  PostShowExtraId,
  PostShowPhaseId,
  isExtraUnlockable,
  isPhaseComplete,
  isPhaseUnlockable,
  migrateLegacyEpilogue,
} from "@/lib/postShowPhases";
import { GameSave } from "@/types/game";
import { downloadSave } from "@/lib/saveManager";

interface PostGameEpilogueProps {
  game: GameSave;
  onRestart?: () => void;
  onGeneratePhase: (phaseId: PostShowPhaseId) => Promise<boolean>;
  onGenerateExtra: (extraId: PostShowExtraId) => Promise<boolean>;
  postShowBusy?: boolean;
  error?: string;
}

/* ---------- Attribute trend chart ---------- */

function AttributeTrendChart({ history }: { history: AttributeSnapshot[] }) {
  if (history.length < 2) return null;

  const attributes = [
    { key: "topHeart" as const, label: "最高心动值", color: "#ec4899" },
    { key: "trust" as const, label: "信任值", color: "#8b5cf6" },
    { key: "emotionalEnergy" as const, label: "情感能量", color: "#06b6d4" },
    { key: "audienceAffinity" as const, label: "观众缘", color: "#f59e0b" },
  ];

  const maxVal = 100;

  return (
    <div className="rounded-lg bg-white p-4">
      <h4 className="font-semibold text-[#5f5566] mb-3">属性变化趋势</h4>
      <div className="space-y-3">
        {attributes.map((attr) => {
          const first = history[0][attr.key];
          const last = history[history.length - 1][attr.key];
          const delta = last - first;
          const trend =
            delta > 0 ? "up" : delta < 0 ? "down" : "flat";

          return (
            <div key={attr.key}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#5f5566]">
                  {attr.label}
                </span>
                <span className="flex items-center gap-1 text-xs">
                  <span className="text-[#8b7a8c]">{first}</span>
                  <Minus className="h-3 w-3 text-[#d1d5db]" />
                  <span className="font-medium text-[#312938]">{last}</span>
                  {trend === "up" && (
                    <TrendingUp className="h-3 w-3 text-green-500" />
                  )}
                  {trend === "down" && (
                    <TrendingDown className="h-3 w-3 text-red-500" />
                  )}
                </span>
              </div>
              <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded-full transition-all duration-500"
                  style={{
                    width: `${(last / maxVal) * 100}%`,
                    backgroundColor: attr.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Timeline milestone ---------- */

function MilestoneItem({
  day,
  title,
  icon,
}: {
  day: number;
  title: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <div className="flex-shrink-0">
        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-white">
          {icon}
        </div>
      </div>
      <div className="flex-1 pb-4">
        <p className="text-xs text-[#8b7a8c] mb-0.5">Day{day}</p>
        <p className="text-sm text-[#4c4252]">{title}</p>
      </div>
    </div>
  );
}

/* ---------- Main component ---------- */

export function PostGameEpilogue({
  game,
  onRestart,
  onGeneratePhase,
  onGenerateExtra,
  postShowBusy = false,
  error,
}: PostGameEpilogueProps) {
  const [data, setData] = useState<PostShowData | null>(null);
  const [activeSection, setActiveSection] = useState<
    "timeline" | "ending" | "journey" | "highlights" | "growth"
  >("timeline");

  const refreshData = useCallback(() => {
    const raw = loadPostShowData();
    const phases = migrateLegacyEpilogue(
      raw.epilogueNarrative,
      raw.postShowPhases ?? [],
    );
    setData({ ...raw, postShowPhases: phases });
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleGeneratePhase = async (phaseId: PostShowPhaseId) => {
    const ok = await onGeneratePhase(phaseId);
    if (ok) refreshData();
  };

  const handleGenerateExtra = async (extraId: PostShowExtraId) => {
    const ok = await onGenerateExtra(extraId);
    if (ok) refreshData();
  };

  const handleRomanceToggle = (enabled: boolean) => {
    setRomanceAccountEnabled(enabled);
    refreshData();
  };

  const milestones = useMemo(() => {
    if (!data) return [];
    const items: { day: number; title: string; icon: React.ReactNode }[] = [];

    // First heart signal
    const firstSms = data.playerChoices.find((c) => c.type === "message");
    if (firstSms) {
      items.push({
        day: firstSms.day,
        title: firstSms.description,
        icon: <Heart className="h-4 w-4" />,
      });
    }

    // X reveal
    if (data.xRevealResult) {
      items.push({
        day: data.xRevealResult.revealedDay,
        title: `X身份公开：你的X是${data.xRevealResult.playerX}`,
        icon: <Sparkles className="h-4 w-4" />,
      });
    }

    // Key actions (non-message, non-interview)
    const keyActions = data.playerChoices.filter(
      (c) => c.type === "action" || c.type === "date",
    );
    for (const action of keyActions) {
      if (items.some((m) => m.day === action.day && m.title === action.description)) continue;
      items.push({
        day: action.day,
        title: action.description,
        icon:
          action.type === "date" ? (
            <Calendar className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4" />
          ),
      });
    }

    // Final choice
    if (data.finalCouple) {
      items.push({
        day: 21,
        title: `最终选择：${data.finalCouple.playerChoice}`,
        icon: <Heart className="h-4 w-4" />,
      });
    }

    items.sort((a, b) => a.day - b.day);
    return items;
  }, [data]);

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Sparkles className="h-8 w-8 text-purple-500 animate-spin" />
      </div>
    );
  }

  const sections = [
    { id: "timeline" as const, label: "后日谈时间线", icon: Calendar },
    { id: "ending" as const, label: "结局回顾", icon: Heart },
    { id: "journey" as const, label: "旅程", icon: BookOpen },
    { id: "highlights" as const, label: "名场面", icon: Star },
    { id: "growth" as const, label: "成长", icon: TrendingUp },
  ];

  const renderSection = () => {
    const phases = data.postShowPhases ?? [];
    const extras = data.postShowExtras ?? [];

    switch (activeSection) {
      case "timeline":
        return (
          <div className="space-y-6">
            <p className="text-sm text-[#7a6b7d] leading-relaxed">
              节目收官后，人生仍在继续。点击下方各阶段按钮，逐段解锁后日谈叙事。
            </p>

            {error && (
              <div className="flex items-start gap-2 rounded-lg bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            <div className="space-y-4">
              {POST_SHOW_PHASE_DEFS.map((def) => {
                const entry = phases.find((p) => p.id === def.id);
                const complete = isPhaseComplete(def.id, phases);
                const unlockable = isPhaseUnlockable(def.id, phases);
                const locked = !complete && !unlockable;

                return (
                  <div
                    key={def.id}
                    className={`rounded-xl border p-5 transition-all ${
                      complete
                        ? "border-pink-200 bg-gradient-to-r from-pink-50/80 to-purple-50/80"
                        : unlockable
                          ? "border-purple-200 bg-white shadow-sm"
                          : "border-gray-100 bg-gray-50/80 opacity-75"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div>
                        <p className="text-xs font-medium text-[#a89aa9]">
                          {def.timeLabel}
                        </p>
                        <h3 className="text-lg font-semibold text-[#312938]">
                          {def.title}
                        </h3>
                        <p className="text-sm text-[#7a6b7d] mt-1">
                          {def.description}
                        </p>
                      </div>
                      {locked && (
                        <Lock className="h-5 w-5 text-[#c4b5c9] flex-shrink-0" />
                      )}
                    </div>

                    {complete && entry ? (
                      <p className="text-sm text-[#4c4252] leading-relaxed whitespace-pre-line mt-3 border-t border-purple-100 pt-3">
                        {entry.narrative}
                      </p>
                    ) : unlockable ? (
                      <button
                        type="button"
                        onClick={() => void handleGeneratePhase(def.id)}
                        disabled={postShowBusy}
                        className="press-feedback mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-3 text-sm font-semibold text-white shadow-md disabled:opacity-60"
                      >
                        {postShowBusy ? (
                          <>
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                            正在撰写…
                          </>
                        ) : (
                          <>
                            <ChevronRight className="h-4 w-4" />
                            解锁本阶段
                          </>
                        )}
                      </button>
                    ) : (
                      <p className="text-xs text-[#a89aa9] mt-3">
                        完成上一阶段后解锁
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-purple-100 bg-white/80 p-5 space-y-4">
              <h3 className="text-lg font-semibold text-[#312938]">番外环节</h3>
              {POST_SHOW_EXTRA_DEFS.map((def) => {
                const entry = extras.find((e) => e.id === def.id);
                const done = Boolean(entry?.content.trim());
                const unlockable = isExtraUnlockable(
                  def.id,
                  extras,
                  data.romanceAccountEnabled,
                );

                return (
                  <div key={def.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="font-medium text-[#5f5566]">
                          {def.title}
                        </h4>
                        <p className="text-xs text-[#8b7a8c]">
                          {def.description}
                        </p>
                      </div>
                      {def.id === "romanceAccount" && !done && (
                        <label className="flex items-center gap-2 text-xs text-[#7a6b7d]">
                          <input
                            type="checkbox"
                            checked={Boolean(data.romanceAccountEnabled)}
                            onChange={(e) =>
                              handleRomanceToggle(e.target.checked)
                            }
                            className="rounded border-purple-300"
                          />
                          开通账号
                        </label>
                      )}
                    </div>
                    {done && entry ? (
                      <p className="text-sm text-[#4c4252] leading-relaxed whitespace-pre-line rounded-lg bg-purple-50/50 p-3">
                        {entry.content}
                      </p>
                    ) : unlockable ? (
                      <button
                        type="button"
                        onClick={() => void handleGenerateExtra(def.id)}
                        disabled={postShowBusy}
                        className="press-feedback flex w-full items-center justify-center gap-2 rounded-lg border border-purple-200 bg-white px-4 py-2 text-sm font-medium text-[#5f5566] hover:bg-purple-50 disabled:opacity-60"
                      >
                        {postShowBusy ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : (
                          "生成番外"
                        )}
                      </button>
                    ) : def.id === "romanceAccount" &&
                      !data.romanceAccountEnabled ? (
                      <p className="text-xs text-[#a89aa9]">
                        勾选「开通账号」后可生成
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        );

      case "ending":
        return (
          <div className="space-y-6">
            {/* Hero */}
            <div className="rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-8 text-center">
              <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 mb-4">
                <Heart className="h-12 w-12 text-white" />
              </div>
              <h2 className="text-3xl font-bold text-[#312938] mb-2">
                后日谈
              </h2>
              <p className="text-[#7a6b7d]">
                《换乘恋爱》· {game.player.name}的旅程
              </p>
            </div>

            {/* Final couple */}
            {data.finalCouple && (
              <div className="rounded-lg bg-gradient-to-r from-red-50 to-pink-50 p-6">
                <h3 className="font-semibold text-[#c53030] mb-3 flex items-center gap-2">
                  <Heart className="h-5 w-5" />
                  最终配对
                </h3>
                <div className="text-center">
                  <p className="text-2xl font-bold text-[#312938] mb-2">
                    {data.finalCouple.playerChoice}
                  </p>
                  <p
                    className={`text-sm font-medium ${data.finalCouple.mutualChoice ? "text-green-600" : "text-orange-600"}`}
                  >
                    {data.finalCouple.mutualChoice
                      ? "❤️ 双向奔赴"
                      : "💔 遗憾错过"}
                  </p>
                </div>
              </div>
            )}

            {/* AI Narrative — 优先展示 finale1y 阶段，兼容旧 epilogueNarrative */}
            <div className="rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 p-6">
              <h3 className="font-semibold text-[#5f5566] mb-3 flex items-center gap-2">
                <Quote className="h-5 w-5" />
                你的故事
              </h3>
              {(() => {
                const finale = (data.postShowPhases ?? []).find(
                  (p) => p.id === "finale1y",
                );
                const text =
                  finale?.narrative.trim() || data.epilogueNarrative.trim();
                return text ? (
                  <p className="text-sm text-[#4c4252] leading-relaxed whitespace-pre-line">
                    {text}
                  </p>
                ) : (
                  <p className="text-sm text-[#a89aa9] italic">
                    在「后日谈时间线」中逐段解锁，最终后日谈将在此汇总…
                  </p>
                );
              })()}
            </div>

            {/* X reveal */}
            {data.xRevealResult && (
              <div className="rounded-lg bg-gradient-to-r from-purple-50 to-indigo-50 p-6">
                <h3 className="font-semibold text-[#5f5566] mb-3">
                  X身份回顾
                </h3>
                <p className="text-sm text-[#7a6b7d] mb-1">你的X是</p>
                <p className="text-xl font-bold text-purple-600">
                  {data.xRevealResult.playerX}
                </p>
                <p className="text-xs text-[#a89aa9] mt-2">
                  在Day{data.xRevealResult.revealedDay}公开
                </p>
              </div>
            )}

            {/* Relationship summary */}
            <div className="rounded-lg bg-white p-6">
              <h3 className="font-semibold text-[#5f5566] mb-3">
                关系总结
              </h3>
              <p className="text-sm text-[#4c4252] leading-relaxed">
                {data.relationshipSummary}
              </p>
            </div>
          </div>
        );

      case "journey":
        return (
          <div className="space-y-4">
            <h3 className="font-semibold text-[#5f5566]">旅程里程碑</h3>
            {milestones.length === 0 ? (
              <p className="text-sm text-[#a89aa9] text-center py-8">
                暂无旅程记录
              </p>
            ) : (
              <div className="relative">
                <div className="absolute left-[15px] top-0 bottom-0 w-0.5 bg-gradient-to-b from-purple-500 to-pink-500" />
                {milestones.map((m, i) => (
                  <MilestoneItem
                    key={`${m.day}-${i}`}
                    day={m.day}
                    title={m.title}
                    icon={m.icon}
                  />
                ))}
              </div>
            )}

            {/* All heart signals */}
            {data.playerChoices.filter((c) => c.type === "message").length >
              0 && (
              <div className="mt-6">
                <h3 className="font-semibold text-[#5f5566] mb-3">
                  心动短信记录
                </h3>
                <div className="space-y-2">
                  {data.playerChoices
                    .filter((c) => c.type === "message")
                    .map((c, i) => (
                      <div
                        key={i}
                        className="rounded-lg bg-pink-50 p-3 flex items-center gap-2"
                      >
                        <Heart className="h-4 w-4 text-pink-400 flex-shrink-0" />
                        <p className="text-sm text-[#4c4252]">
                          <span className="font-medium">Day{c.day}</span>{" "}
                          {c.description}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        );

      case "highlights":
        return (
          <div className="space-y-6">
            {/* Top observation comments */}
            {data.observationHighlights.length > 0 && (
              <div>
                <h3 className="font-semibold text-[#5f5566] mb-3 flex items-center gap-2">
                  <Star className="h-5 w-5 text-yellow-500" />
                  观察室名场面
                </h3>
                <div className="space-y-3">
                  {data.observationHighlights.slice(0, 5).map((obs, i) => (
                    <div
                      key={i}
                      className="rounded-lg bg-gradient-to-r from-yellow-50 to-orange-50 p-4"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-[#5f5566] text-sm">
                          {obs.guestName}
                        </span>
                        <span className="text-xs text-[#8b7a8c]">
                          Day{obs.day}
                        </span>
                      </div>
                      <p className="text-sm text-[#4c4252] italic">
                        &ldquo;{obs.comment}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top forum posts */}
            {data.forumHighlights.length > 0 && (
              <div>
                <h3 className="font-semibold text-[#5f5566] mb-3 flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-purple-500" />
                  论坛热议
                </h3>
                <div className="space-y-3">
                  {data.forumHighlights.slice(0, 5).map((post, i) => (
                    <div
                      key={i}
                      className="rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold text-[#312938] text-sm">
                            {post.title}
                          </h4>
                          <p className="text-xs text-[#8b7a8c] mt-0.5">
                            Day{post.day}
                          </p>
                        </div>
                        <span className="text-xs text-pink-500 font-medium">
                          {post.likes} 赞
                        </span>
                      </div>
                      <p className="text-sm text-[#4c4252] mt-2">
                        {post.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case "growth":
        return (
          <div className="space-y-6">
            <AttributeTrendChart history={data.attributeHistory} />

            {/* Stats summary */}
            {data.attributeHistory.length > 0 && (
              <div className="rounded-lg bg-white p-4">
                <h4 className="font-semibold text-[#5f5566] mb-3">
                  最终属性
                </h4>
                {(() => {
                  const last =
                    data.attributeHistory[data.attributeHistory.length - 1];
                  const stats = [
                    { label: "信任值", value: last.trust, icon: "🤝" },
                    { label: "情感能量", value: last.emotionalEnergy, icon: "⚡" },
                    { label: "观众缘", value: last.audienceAffinity, icon: "🌟" },
                    {
                      label: `最高心动${last.topHeartTarget ? `·${last.topHeartTarget}` : ""}`,
                      value: last.topHeart,
                      icon: "💕",
                    },
                    { label: "X线索", value: last.xIntel, icon: "🔍" },
                    { label: "嫉妒心", value: last.jealousy, icon: "🔥" },
                  ];
                  return (
                    <div className="grid grid-cols-2 gap-3">
                      {stats.map((s) => (
                        <div
                          key={s.label}
                          className="flex items-center gap-2 bg-gray-50 rounded-lg p-3"
                        >
                          <span className="text-lg">{s.icon}</span>
                          <div>
                            <p className="text-xs text-[#8b7a8c]">{s.label}</p>
                            <p className="text-sm font-bold text-[#312938]">
                              {s.value}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            {data.attributeHistory.length < 2 && (
              <p className="text-sm text-[#a89aa9] text-center py-4">
                属性变化数据将在游戏过程中逐步收集
              </p>
            )}
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
      <div className="mx-auto max-w-4xl px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 mb-4">
            <Sparkles className="h-10 w-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-[#312938] mb-2">
            换乘恋爱 · 后日谈
          </h1>
          <p className="text-[#7a6b7d]">{game.player.name}的故事</p>
        </div>

        {/* Section tabs */}
        <div className="glass-panel anim-fade-in-up rounded-xl p-6">
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => setActiveSection(section.id)}
                className={`press-feedback flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeSection === section.id
                    ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg"
                    : "bg-white text-[#7a6b7d] hover:bg-purple-50"
                }`}
              >
                <section.icon className="h-4 w-4" />
                {section.label}
              </button>
            ))}
          </div>

          <div key={activeSection} className="anim-fade-in">
            {renderSection()}
          </div>

          {/* Footer */}
          <div className="mt-8 pt-6 border-t border-purple-100">
            <div className="flex gap-4">
              <button
                onClick={onRestart}
                className="press-feedback flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl"
              >
                <RotateCcw className="h-5 w-5" />
                重新开始
              </button>
              <button
                onClick={downloadSave}
                className="press-feedback flex-1 flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-4 font-semibold text-[#5f5566] shadow-lg transition-all hover:bg-purple-50"
              >
                <Sparkles className="h-5 w-5" />
                导出结局
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
