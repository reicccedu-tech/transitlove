"use client";

/**
 * useAiGeneration（E1a 状态层抽离）
 *
 * 收敛 DailyFlow 的全部 AI 生成器（剧情/总结/论坛/观察室/后日谈）与忙碌态：
 *   - **per-module busy**：`Record<module, boolean>` 替代原单一字符串锁，
 *     支持 C2 底部多按钮并发点击各自显示 loading，互不阻塞。
 *   - A3 接线保留：剧情/总结的 statChanges 走 applyAiStatChanges 五步防御管线，
 *     日终 settleSwing 结算摇摆；changeLedger/flags 持久化进 DaySave。
 *   - A6 接线保留：总结顺带产出 memoryDigest 回填存档。
 *
 * 仅做逻辑搬运，行为与原 DailyFlow 一致。
 */

import { useState } from "react";
import { createChatCompletion, getChatCompletionContent } from "@/lib/ai";
import {
  buildDay1NarrativeMessages,
  buildDay1SummaryMessages,
  buildObservationRoomMessages,
  buildForumMessages,
} from "@/lib/dayPrompt";
import { parseJsonArrayPayload, parseJsonPayload } from "@/lib/aiJson";
import {
  XPERSPECTIVE_MAX_TOKENS,
  XPerspectiveAiResponse,
  XPerspectiveEntry,
  addXPerspectiveEntry,
  buildXPerspectiveMessages,
  toXPerspectiveEntry,
} from "@/lib/xPerspective";
import {
  buildHeartSignalSpec,
  decideXChoseMe,
  HeartSignalRound,
} from "@/lib/heartSignal";
import {
  DANMAKU_MAX_TOKENS,
  DanmakuAiResponse,
  DanmakuEntry,
  addDanmakuEntry,
  buildDanmakuMessages,
  toDanmakuEntry,
} from "@/lib/danmaku";
import {
  FANFIC_MAX_TOKENS,
  FanficAiResponse,
  FanficEntry,
  addFanficEntry,
  buildFanficMessages,
  toFanficEntry,
} from "@/lib/fanfic";
import {
  RECEIVED_SIGNALS_MAX_TOKENS,
  ReceivedSignalAiItem,
  buildReceivedSignalsMessages,
} from "@/lib/heartSignalPrompt";
import { ANONYMOUS_X_REPLY_MAX_TOKENS } from "@/lib/anonymousXChat";
import {
  AnonymousXReplyAiResponse,
  buildAnonymousXReplyMessages,
} from "@/lib/anonymousXChatPrompt";
import {
  POST_SHOW_PHASE_MAX_TOKENS,
  buildPostShowExtraMessages,
  buildPostShowPhaseMessages,
} from "@/lib/postShowPhasePrompt";
import {
  PostShowExtraId,
  PostShowPhaseId,
  isExtraUnlockable,
  isPhaseUnlockable,
  getPhaseDef,
} from "@/lib/postShowPhases";
import { GameState, deriveAffection } from "@/core/GameState";
import { DayPhase } from "@/core/DayManager";
import { AttributeUpdater } from "@/core/AttributeUpdater";
import { rollDailyCardGrant } from "@/core/PrivilegeCards";
import {
  isForcedEncounterDay,
  rollEncounterEnergyPenalty,
} from "@/core/ProgramSchedule";
import { addPost, createPost } from "@/lib/forumStorage";
import { addObservationEntry } from "@/lib/observationStorage";
import {
  addAttributeSnapshot,
  setEpilogueNarrative,
  loadPostShowData,
  setPostShowPhaseEntry,
  setPostShowExtraEntry,
} from "@/lib/postShowStorage";
import { buildEpilogueMessages } from "@/lib/epiloguePrompt";
import {
  generateXClues,
  collectPostShowDataFromDay,
} from "@/lib/dailyCollectors";
import {
  DayNarrativeAiResponse,
  DaySave,
  DaySummaryAiResponse,
} from "@/types/dayTypes";
import { GameSave } from "@/types/game";

export type AiModule =
  | "narrative"
  | "summary"
  | "forum"
  | "observation"
  | "epilogue"
  | "xperspective"
  | "heartsignal"
  | "danmaku"
  | "fanfic"
  | "anonymousx"
  | "postshow";

interface UseAiGenerationOptions {
  game: GameSave | null;
  day: DaySave;
  setDay: React.Dispatch<React.SetStateAction<DaySave>>;
  goToNextStep: () => void;
  setPhase: (p: DayPhase) => void;
}

export interface UseAiGenerationResult {
  busy: Record<string, boolean>;
  isBusy: (module?: AiModule) => boolean;
  epilogueGenerating: boolean;
  generateNarrative: () => Promise<void>;
  generateSummary: () => Promise<void>;
  generateForumPosts: () => Promise<void>;
  generateObservationRoom: () => Promise<void>;
  generateEpilogue: () => Promise<void>;
  generateXPerspective: () => Promise<XPerspectiveEntry | null>;
  generateHeartSignalRound: () => Promise<void>;
  generateDanmaku: () => Promise<DanmakuEntry | null>;
  generateFanfic: () => Promise<FanficEntry | null>;
  generateAnonymousXReply: () => Promise<void>;
  generatePostShowPhase: (phaseId: PostShowPhaseId) => Promise<boolean>;
  generatePostShowExtra: (extraId: PostShowExtraId) => Promise<boolean>;
}

function isTimeoutError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes("timed out") || msg.includes("timeout");
}

export function useAiGeneration({
  game,
  day,
  setDay,
  goToNextStep,
  setPhase,
}: UseAiGenerationOptions): UseAiGenerationResult {
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [epilogueGenerating, setEpilogueGenerating] = useState(false);

  const setBusyModule = (module: AiModule, value: boolean) => {
    setBusy((prev) => ({ ...prev, [module]: value }));
  };
  const isBusy = (module?: AiModule) =>
    module ? Boolean(busy[module]) : Object.values(busy).some(Boolean);

  const generateNarrative = async () => {
    if (!game || busy.narrative) return;

    setBusyModule("narrative", true);
    setDay((prev) => ({ ...prev, error: undefined }));
    try {
      const messages = buildDay1NarrativeMessages(game, day);

      let parsed: DayNarrativeAiResponse | null = null;
      let lastContent = "";
      for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
        const response = await createChatCompletion(game.api, messages, {
          maxTokens: 4000,
          scenario: "narrative",
        });
        lastContent = getChatCompletionContent(response);
        try {
          parsed = parseJsonPayload<DayNarrativeAiResponse>(lastContent);
        } catch (parseError) {
          console.error(
            `Failed to parse narrative JSON (attempt ${attempt + 1}):`,
            parseError,
          );
        }
      }

      if (!parsed) {
        setDay((prev) => ({
          ...prev,
          error: "节目素材正在重新整理中，请稍候",
        }));
        return;
      }
      const narrativeResult = parsed;
      const attributeUpdater = new AttributeUpdater();
      const currentDay = day.stats.currentDay;
      const gameState = GameState.getInstance();
      gameState.setDaySave(currentDay, { ...day });
      const defended = attributeUpdater.applyAiStatChanges(
        currentDay,
        narrativeResult.statChanges ?? {},
      );

      let finalStats = defended?.stats;
      let finalLedger = defended?.ledger;
      let finalFlags = defended?.flags;
      if (isForcedEncounterDay(currentDay)) {
        const encounter = attributeUpdater.applyAiStatChanges(
          currentDay,
          { emotionalEnergy: rollEncounterEnergyPenalty() },
          { forced: true },
        );
        if (encounter) {
          finalStats = encounter.stats;
          finalLedger = encounter.ledger;
          finalFlags = encounter.flags;
        }
      }

      setDay((prev) => ({
        ...prev,
        narrative: narrativeResult,
        stats: finalStats ?? prev.stats,
        changeLedger: finalLedger ?? prev.changeLedger,
        flags: finalFlags ?? prev.flags,
        nightInterviewAnswers:
          prev.nightInterviewAnswers.length > 0
            ? prev.nightInterviewAnswers
            : (narrativeResult.nightInterviewQuestions ?? []).map(
                (q: string) => ({
                  question: q,
                  answer: "",
                }),
              ),
      }));

      goToNextStep();
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "剧情生成超时，请检查网络连接后点击重试"
          : `剧情生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
    } finally {
      setBusyModule("narrative", false);
    }
  };

  const generateSummary = async () => {
    if (!game || busy.summary) return;

    setBusyModule("summary", true);
    setDay((prev) => ({ ...prev, error: undefined }));
    try {
      const messages = buildDay1SummaryMessages(game, day);

      let parsed: DaySummaryAiResponse | null = null;
      let lastContent = "";
      for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
        const response = await createChatCompletion(game.api, messages, {
          maxTokens: 4000,
          scenario: "summary",
        });
        lastContent = getChatCompletionContent(response);
        try {
          parsed = parseJsonPayload<DaySummaryAiResponse>(lastContent);
        } catch (parseError) {
          console.error(
            `Failed to parse summary JSON (attempt ${attempt + 1}):`,
            parseError,
          );
        }
      }

      if (!parsed) {
        setDay((prev) => ({
          ...prev,
          error: "节目素材正在重新整理中，请稍候",
        }));
        return;
      }
      const summaryResult = parsed;
      const attributeUpdater = new AttributeUpdater();

      const currentDay = day.stats.currentDay;
      const gameState = GameState.getInstance();
      gameState.setDaySave(currentDay, { ...day });
      attributeUpdater.applyAiStatChanges(
        currentDay,
        summaryResult.statChanges ?? {},
      );
      attributeUpdater.settleSwing(currentDay);

      const finalSave = gameState.getDaySave(currentDay);
      const updatedStats = finalSave?.stats ?? day.stats;
      const finalLedger = finalSave?.changeLedger;
      const finalFlags = finalSave?.flags;

      const memoryDigest = summaryResult.memoryDigest
        ? { day: updatedStats.currentDay, ...summaryResult.memoryDigest }
        : undefined;

      setDay((prev) => ({
        ...prev,
        daySummary: summaryResult.daySummary,
        stats: updatedStats,
        changeLedger: finalLedger ?? prev.changeLedger,
        flags: finalFlags ?? prev.flags,
        memoryDigest: memoryDigest ?? prev.memoryDigest,
      }));

      setPhase("summary");

      addAttributeSnapshot({
        day: updatedStats.currentDay,
        topHeart: deriveAffection(updatedStats.heart),
        topHeartTarget: updatedStats.highestAffectionTarget,
        emotionalEnergy: updatedStats.emotionalEnergy,
        trust: updatedStats.trust,
        jealousy: updatedStats.jealousy,
        audienceAffinity: updatedStats.audienceAffinity,
        xIntel: updatedStats.xIntel,
      });

      generateXClues(day);
      collectPostShowDataFromDay(day);
      rollDailyCardGrant(currentDay);
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "日终总结生成超时，请检查网络连接后点击重试"
          : `日终总结生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
    } finally {
      setBusyModule("summary", false);
    }
  };

  const generateForumPosts = async () => {
    if (!game || busy.forum) return;

    setBusyModule("forum", true);
    try {
      const messages = buildForumMessages(game, day);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: 1500,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let posts: Array<{
        title?: string;
        content?: string;
        author?: string;
        effects?: Record<string, number>;
      }>;
      try {
        posts = parseJsonArrayPayload<{
          title?: string;
          content?: string;
          author?: string;
          effects?: Record<string, number>;
        }>(content);
      } catch (parseError) {
        console.error("Failed to parse forum JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "论坛内容生成失败：返回格式异常，请点击刷新重试",
        }));
        return;
      }

      if (!Array.isArray(posts)) return;

      posts.forEach((post) => {
        if (!post.title || !post.content) return;
        const forumPost = createPost(
          day.stats.currentDay,
          post.title,
          post.content,
          post.author || "热心观众",
          {
            audienceAffinity: post.effects?.audienceAffinity,
            affection: post.effects?.affection,
            trust: post.effects?.trust,
          },
        );
        addPost(forumPost);
      });
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "论坛生成超时，请稍后重试"
          : `论坛生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
    } finally {
      setBusyModule("forum", false);
    }
  };

  const generateObservationRoom = async () => {
    if (!game || busy.observation) return;

    setBusyModule("observation", true);
    try {
      const messages = buildObservationRoomMessages(game, day);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: 1500,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let observations: Array<{
        guestName?: string;
        comment?: string;
        effects?: Record<string, number>;
      }>;
      try {
        observations = parseJsonArrayPayload<{
          guestName?: string;
          comment?: string;
          effects?: Record<string, number>;
        }>(content);
      } catch (parseError) {
        console.error("Failed to parse observation room JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "观察室内容生成失败：返回格式异常，请点击刷新重试",
        }));
        return;
      }

      if (!Array.isArray(observations)) return;

      observations.forEach((obs) => {
        if (!obs.guestName || !obs.comment) return;
        addObservationEntry({
          day: day.stats.currentDay,
          guestName: obs.guestName,
          comment: obs.comment,
          timestamp: new Date().toISOString(),
          effects: obs.effects,
        });
      });
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "观察室生成超时，请稍后重试"
          : `观察室生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
    } finally {
      setBusyModule("observation", false);
    }
  };

  const generateEpilogue = async () => {
    if (!game) return;
    setEpilogueGenerating(true);
    try {
      const postShowData = loadPostShowData();
      const messages = buildEpilogueMessages(game, postShowData);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: 800,
        scenario: "epilogue",
      });
      const narrative = getChatCompletionContent(response);
      if (narrative.trim()) {
        setEpilogueNarrative(narrative.trim());
      }
    } catch (error) {
      if (isTimeoutError(error)) {
        setDay((prev) => ({
          ...prev,
          error: "后日谈叙事生成超时，请稍后重试",
        }));
      }
    } finally {
      setEpilogueGenerating(false);
    }
  };

  const generateXPerspective = async (): Promise<XPerspectiveEntry | null> => {
    if (!game || busy.xperspective) return null;

    setBusyModule("xperspective", true);
    try {
      const messages = buildXPerspectiveMessages(game, day, "detailed");
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: XPERSPECTIVE_MAX_TOKENS.detailed,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let parsed: XPerspectiveAiResponse;
      try {
        parsed = parseJsonPayload<XPerspectiveAiResponse>(content);
      } catch (parseError) {
        console.error("Failed to parse x-perspective JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "X视角素材整理失败：返回格式异常，请重试",
        }));
        return null;
      }
      if (!parsed.content?.trim()) {
        setDay((prev) => ({
          ...prev,
          error: "X视角素材整理失败：内容为空，请重试",
        }));
        return null;
      }

      const entry = toXPerspectiveEntry(
        parsed,
        day.stats.currentDay,
        "detailed",
      );
      addXPerspectiveEntry(entry);
      return entry;
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "X视角生成超时，请稍后重试"
          : `X视角生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
      return null;
    } finally {
      setBusyModule("xperspective", false);
    }
  };

  const generateDanmaku = async (): Promise<DanmakuEntry | null> => {
    if (!game || busy.danmaku) return null;

    setBusyModule("danmaku", true);
    try {
      const messages = buildDanmakuMessages(game, day);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: DANMAKU_MAX_TOKENS,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let parsed: DanmakuAiResponse;
      try {
        parsed = parseJsonPayload<DanmakuAiResponse>(content);
      } catch (parseError) {
        console.error("Failed to parse danmaku JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "弹幕调取失败：返回格式异常，请重试",
        }));
        return null;
      }

      const entry = toDanmakuEntry(parsed, day.stats.currentDay);
      if (entry.comments.length === 0) {
        setDay((prev) => ({
          ...prev,
          error: "弹幕调取失败：内容为空，请重试",
        }));
        return null;
      }
      addDanmakuEntry(entry);
      return entry;
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "弹幕调取超时，请稍后重试"
          : `弹幕调取失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
      return null;
    } finally {
      setBusyModule("danmaku", false);
    }
  };

  const generateFanfic = async (): Promise<FanficEntry | null> => {
    if (!game || busy.fanfic) return null;

    setBusyModule("fanfic", true);
    try {
      const messages = buildFanficMessages(game, day);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: FANFIC_MAX_TOKENS,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let parsed: FanficAiResponse;
      try {
        parsed = parseJsonPayload<FanficAiResponse>(content);
      } catch (parseError) {
        console.error("Failed to parse fanfic JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "同人二创调取失败：返回格式异常，请重试",
        }));
        return null;
      }

      const entry = toFanficEntry(
        parsed,
        day.stats.currentDay,
        game.player?.name || "玩家",
      );
      if (entry.posts.length === 0) {
        setDay((prev) => ({
          ...prev,
          error: "同人二创调取失败：内容为空，请重试",
        }));
        return null;
      }
      addFanficEntry(entry);
      return entry;
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "同人二创调取超时，请稍后重试"
          : `同人二创调取失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
      return null;
    } finally {
      setBusyModule("fanfic", false);
    }
  };

  const generateHeartSignalRound = async () => {
    if (!game || busy.heartsignal || day.heartSignalRound) return;

    setBusyModule("heartsignal", true);
    try {
      const xName = game.ex.selectedMaleCast;
      const spec = buildHeartSignalSpec({
        day: day.stats.currentDay,
        intel: day.stats.xIntel,
        xName,
      });
      const messages = buildReceivedSignalsMessages(game, day, spec);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: RECEIVED_SIGNALS_MAX_TOKENS,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let items: ReceivedSignalAiItem[];
      try {
        items = parseJsonArrayPayload<ReceivedSignalAiItem>(content);
      } catch (parseError) {
        console.error("Failed to parse heart-signal JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "心动信箱整理失败：返回格式异常，请重新收取",
        }));
        return;
      }

      const received = items
        .map((item) => (item.content ?? "").trim())
        .filter(Boolean)
        .slice(0, spec.receivedCount)
        .map((text) => ({ from: "匿名", content: text, revealed: false }));

      if (received.length === 0) {
        setDay((prev) => ({
          ...prev,
          error: "心动信箱整理失败：内容为空，请重新收取",
        }));
        return;
      }

      const round: HeartSignalRound = {
        day: day.stats.currentDay,
        sentTo: day.heartSignal.recipient,
        sentContent: day.heartSignal.content,
        received,
        xChoseMe: decideXChoseMe(day.stats.heart[xName] ?? 0),
      };

      setDay((prev) => ({ ...prev, heartSignalRound: round }));
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "心动信箱收取超时，请稍后重试"
          : `心动信箱收取失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
    } finally {
      setBusyModule("heartsignal", false);
    }
  };

  const generateAnonymousXReply = async () => {
    const chat = day.anonymousXChat;
    if (
      !game ||
      busy.anonymousx ||
      !chat?.dateTarget?.trim() ||
      !chat.question.trim() ||
      chat.reply.trim()
    ) {
      return;
    }

    setBusyModule("anonymousx", true);
    setDay((prev) => ({ ...prev, error: undefined }));
    try {
      const messages = buildAnonymousXReplyMessages(
        game,
        chat,
        day.stats.currentDay,
      );
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: ANONYMOUS_X_REPLY_MAX_TOKENS,
        scenario: "module",
      });
      const content = getChatCompletionContent(response);

      let parsed: AnonymousXReplyAiResponse;
      try {
        parsed = parseJsonPayload<AnonymousXReplyAiResponse>(content);
      } catch (parseError) {
        console.error("Failed to parse anonymous X reply JSON:", parseError);
        setDay((prev) => ({
          ...prev,
          error: "匿名回复调取失败：返回格式异常，请重试",
        }));
        return;
      }

      const reply = (parsed.reply ?? "").trim();
      if (!reply) {
        setDay((prev) => ({
          ...prev,
          error: "匿名回复调取失败：内容为空，请重试",
        }));
        return;
      }

      setDay((prev) => ({
        ...prev,
        anonymousXChat: {
          ...(prev.anonymousXChat ?? {
            dateTarget: chat.dateTarget,
            question: chat.question,
            reply: "",
          }),
          reply,
        },
      }));
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "匿名回复调取超时，请稍后重试"
          : `匿名回复调取失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
    } finally {
      setBusyModule("anonymousx", false);
    }
  };

  const generatePostShowPhase = async (
    phaseId: PostShowPhaseId,
  ): Promise<boolean> => {
    if (!game || busy.postshow) return false;

    const data = loadPostShowData();
    const phases = data.postShowPhases ?? [];
    if (!isPhaseUnlockable(phaseId, phases)) return false;

    setBusyModule("postshow", true);
    setDay((prev) => ({ ...prev, error: undefined }));
    try {
      const priorPhases = phases
        .filter((p) => p.narrative.trim() && p.id !== phaseId)
        .sort((a, b) => getPhaseDef(a.id).order - getPhaseDef(b.id).order);
      const messages = buildPostShowPhaseMessages(
        game,
        data,
        phaseId,
        priorPhases,
      );
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: POST_SHOW_PHASE_MAX_TOKENS,
        scenario: "epilogue",
      });
      const narrative = getChatCompletionContent(response).trim();
      if (!narrative) {
        setDay((prev) => ({
          ...prev,
          error: "后日谈生成失败：内容为空，请重试",
        }));
        return false;
      }
      setPostShowPhaseEntry({
        id: phaseId,
        narrative,
        generatedAt: new Date().toISOString(),
      });
      return true;
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "后日谈生成超时，请稍后重试"
          : `后日谈生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
      return false;
    } finally {
      setBusyModule("postshow", false);
    }
  };

  const generatePostShowExtra = async (
    extraId: PostShowExtraId,
  ): Promise<boolean> => {
    if (!game || busy.postshow) return false;

    const data = loadPostShowData();
    const extras = data.postShowExtras ?? [];
    if (!isExtraUnlockable(extraId, extras, data.romanceAccountEnabled)) {
      return false;
    }

    setBusyModule("postshow", true);
    setDay((prev) => ({ ...prev, error: undefined }));
    try {
      const messages = buildPostShowExtraMessages(game, data, extraId);
      const response = await createChatCompletion(game.api, messages, {
        maxTokens: POST_SHOW_PHASE_MAX_TOKENS,
        scenario: "epilogue",
      });
      const content = getChatCompletionContent(response).trim();
      if (!content) {
        setDay((prev) => ({
          ...prev,
          error: "番外生成失败：内容为空，请重试",
        }));
        return false;
      }
      setPostShowExtraEntry({
        id: extraId,
        content,
        generatedAt: new Date().toISOString(),
      });
      return true;
    } catch (error) {
      setDay((prev) => ({
        ...prev,
        error: isTimeoutError(error)
          ? "番外生成超时，请稍后重试"
          : `番外生成失败：${(error instanceof Error ? error.message : String(error)).substring(0, 200)}`,
      }));
      return false;
    } finally {
      setBusyModule("postshow", false);
    }
  };

  return {
    busy,
    isBusy,
    epilogueGenerating,
    generateNarrative,
    generateSummary,
    generateForumPosts,
    generateObservationRoom,
    generateEpilogue,
    generateXPerspective,
    generateHeartSignalRound,
    generateDanmaku,
    generateFanfic,
    generateAnonymousXReply,
    generatePostShowPhase,
    generatePostShowExtra,
  };
}
