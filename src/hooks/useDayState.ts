"use client";

/**
 * useDayState（E1a 状态层抽离）
 *
 * 收敛 DailyFlow 的「存档生命周期 + 当日步骤导航 + 派生只读状态」：
 *   - hydration：载入 game / X 关系 / 当日存档，并**恢复 uiStepIndex**（修复刷新归零）
 *   - persistence：day 变更即写 DayManager + localStorage（uiStepIndex 随 day 持久化）
 *   - navigation：goToStep / goToNextStep / advanceDay / loadDay
 *   - derived：flowSteps / activeStep / 各 ready 标志 / configReady
 *
 * 不含 AI 调用（见 useAiGeneration）。仅做状态搬运，行为与原 DailyFlow 一致。
 */

import { useEffect, useMemo, useState } from "react";
import {
  createEmptyDay1Save,
  loadCurrentDaySave,
  loadLocalSave,
  saveDaySave,
  hasLegacyDaySave,
  wasLegacySaveNotified,
  markLegacySaveNotified,
} from "@/lib/storage";
import { GameState, deriveAffection } from "@/core/GameState";
import { DayManager, DayPhase } from "@/core/DayManager";
import { consumeCard } from "@/core/PrivilegeCards";
import { getDaySchedule, DaySchedule } from "@/core/ProgramSchedule";
import { initializeXRelationships, loadXSystemState } from "@/core/XSystem";
import { addAttributeSnapshot, loadPostShowData } from "@/lib/postShowStorage";
import { DaySave, DayStats } from "@/types/dayTypes";
import { GameSave } from "@/types/game";
import {
  FlowStep,
  buildDailyFlowSteps,
  mapStepToDayPhase,
} from "@/lib/dailyFlowSteps";

export interface UseDayStateResult {
  hydrated: boolean;
  game: GameSave | null;
  day: DaySave;
  setDay: React.Dispatch<React.SetStateAction<DaySave>>;
  dayManager: DayManager;
  schedule: DaySchedule | undefined;
  setSchedule: (s: DaySchedule | undefined) => void;
  phase: DayPhase;
  setPhase: (p: DayPhase) => void;
  stepIndex: number;
  setStepIndex: (i: number) => void;
  flowSteps: FlowStep[];
  activeStep: FlowStep | undefined;
  configReady: boolean;
  smsReady: boolean;
  interviewReady: boolean;
  playerInputsReady: boolean;
  xRevealed: boolean;
  setXRevealed: (b: boolean) => void;
  showEpilogue: boolean;
  setShowEpilogue: (b: boolean) => void;
  legacySaveDetected: boolean;
  dismissLegacyNotice: () => void;
  goToStep: (nextIndex: number) => void;
  goToNextStep: () => void;
  advanceDay: () => void;
  loadDay: (targetDay: number) => void;
  setStats: (stats: DayStats) => void;
  resetAll: () => void;
}

export function useDayState(): UseDayStateResult {
  const [hydrated, setHydrated] = useState(false);
  const [game, setGame] = useState<GameSave | null>(null);
  const [day, setDay] = useState<DaySave>(() => createEmptyDay1Save());
  const [phase, setPhase] = useState<DayPhase>("morning");
  const [stepIndex, setStepIndex] = useState(0);
  const [dayManager] = useState(() => new DayManager());
  const [schedule, setSchedule] = useState<DaySchedule | undefined>(undefined);
  const [xRevealed, setXRevealed] = useState(false);
  const [showEpilogue, setShowEpilogue] = useState(false);
  const [legacySaveDetected, setLegacySaveDetected] = useState(false);

  useEffect(() => {
    setSchedule(getDaySchedule(day.stats.currentDay));
  }, [day.stats.currentDay]);

  useEffect(() => {
    // A2 单轨化：检测旧版本(version!=2)存档，给一次性升级提示（不静默清空）。
    if (hasLegacyDaySave() && !wasLegacySaveNotified()) {
      setLegacySaveDetected(true);
    }

    const localSave = loadLocalSave();
    const loadedGame = localSave?.data ?? null;
    setGame(loadedGame);

    const gameState = GameState.getInstance();
    if (loadedGame) {
      gameState.setGame(loadedGame);
    }

    const existingX = loadXSystemState();
    if (
      existingX.xRelationships.length === 0 &&
      loadedGame?.ex?.selectedMaleCast
    ) {
      initializeXRelationships(loadedGame.ex.selectedMaleCast);
    }

    const savedDay =
      loadCurrentDaySave() ??
      createEmptyDay1Save(1, loadedGame?.ex?.selectedMaleCast);
    setDay(savedDay);
    gameState.setDaySave(savedDay.stats.currentDay, savedDay);
    gameState.setCurrentDay(savedDay.stats.currentDay);
    dayManager.loadDay(savedDay.stats.currentDay);

    // E1a：恢复当日步骤进度（刷新不再从晨间重走）。
    const steps = buildDailyFlowSteps(
      getDaySchedule(savedDay.stats.currentDay),
      savedDay.stats.currentDay,
    );
    const restoredIndex = Math.max(
      0,
      Math.min(savedDay.uiStepIndex ?? 0, steps.length - 1),
    );
    setStepIndex(restoredIndex);
    setPhase(mapStepToDayPhase(steps[restoredIndex]));

    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    dayManager.setDaySave(day.stats.currentDay, day);
    saveDaySave(day);
  }, [day, hydrated, dayManager]);

  const configReady = useMemo(() => {
    if (!game) return false;
    return Boolean(
      game.api.baseUrl.trim() &&
        game.api.apiKey.trim() &&
        game.api.model.trim() &&
        game.player.name.trim(),
    );
  }, [game]);

  const flowSteps = useMemo(
    () => buildDailyFlowSteps(schedule, day.stats.currentDay),
    [schedule, day.stats.currentDay],
  );
  const activeStep = flowSteps[Math.min(stepIndex, flowSteps.length - 1)];

  const smsReady = Boolean(
    day.heartSignal.recipient.trim() && day.heartSignal.content.trim(),
  );
  const interviewReady =
    day.nightInterviewAnswers.length > 0 &&
    day.nightInterviewAnswers.every((item) => item.answer.trim());
  const requiresHeartSignal = flowSteps.some(
    (step) => step.kind === "heartSignal",
  );
  const requiresInterview = flowSteps.some((step) => step.kind === "interview");
  const playerInputsReady = Boolean(
    (!requiresHeartSignal || smsReady) &&
      (!requiresInterview || interviewReady),
  );

  const goToStep = (nextIndex: number) => {
    const normalizedIndex = Math.max(
      0,
      Math.min(nextIndex, flowSteps.length - 1),
    );
    const nextStep = flowSteps[normalizedIndex];
    setStepIndex(normalizedIndex);
    setPhase(mapStepToDayPhase(nextStep));
    // E1a：把步骤进度写进当日存档，刷新后可恢复。
    setDay((prev) => ({ ...prev, uiStepIndex: normalizedIndex }));
  };

  const goToNextStep = () => {
    goToStep(stepIndex + 1);
  };

  const advanceDay = () => {
    dayManager.setDaySave(day.stats.currentDay, day);

    // B3：夜间状态栏声明使用特权卡 → 跨天推进时消耗一张未用卡（FIFO）并记录用途，
    // 次日剧情提示词据此落实特权（dayPrompt.buildPrevNightStatusInstruction）。
    const night = day.nightStatus;
    if (night?.usePrivilegeCard && night.privilegeCardPlan.trim()) {
      consumeCard(day.stats.currentDay, night.privilegeCardPlan.trim());
    }

    // Safety net: 为跳过 handleGenerateSummary 的天（如 Day1）补记属性快照。
    const existingSnapshots = loadPostShowData().attributeHistory;
    if (!existingSnapshots.some((s) => s.day === day.stats.currentDay)) {
      addAttributeSnapshot({
        day: day.stats.currentDay,
        topHeart: deriveAffection(day.stats.heart),
        topHeartTarget: day.stats.highestAffectionTarget,
        emotionalEnergy: day.stats.emotionalEnergy,
        trust: day.stats.trust,
        jealousy: day.stats.jealousy,
        audienceAffinity: day.stats.audienceAffinity,
        xIntel: day.stats.xIntel,
      });
    }

    if (dayManager.advanceDay()) {
      const newDay = dayManager.getCurrentDay();
      const newDaySave =
        dayManager.getDaySave(newDay) ?? createEmptyDay1Save(newDay);
      if (!dayManager.getDaySave(newDay)) {
        dayManager.setDaySave(newDay, newDaySave);
      }
      setDay(newDaySave);
      setSchedule(getDaySchedule(newDay));
      setXRevealed(false);
      setStepIndex(0);
      setPhase("morning");
    }
  };

  const loadDay = (targetDay: number) => {
    dayManager.loadDay(targetDay);
    const newSave =
      dayManager.getDaySave(targetDay) ?? createEmptyDay1Save(targetDay);
    dayManager.setDaySave(targetDay, newSave);
    setDay(newSave);
    setSchedule(getDaySchedule(targetDay));
    setXRevealed(false);
    setStepIndex(newSave.uiStepIndex ?? 0);
    setPhase(dayManager.getCurrentPhase());
  };

  const setStats = (stats: DayStats) => {
    setDay((prev) => ({ ...prev, stats }));
  };

  const resetAll = () => {
    if (typeof window === "undefined") return;
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("ai-transit-love:")) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => window.localStorage.removeItem(key));
    window.location.reload();
  };

  const dismissLegacyNotice = () => {
    markLegacySaveNotified();
    setLegacySaveDetected(false);
  };

  return {
    hydrated,
    game,
    day,
    setDay,
    dayManager,
    schedule,
    setSchedule,
    phase,
    setPhase,
    stepIndex,
    setStepIndex,
    flowSteps,
    activeStep,
    configReady,
    smsReady,
    interviewReady,
    playerInputsReady,
    xRevealed,
    setXRevealed,
    showEpilogue,
    setShowEpilogue,
    legacySaveDetected,
    dismissLegacyNotice,
    goToStep,
    goToNextStep,
    advanceDay,
    loadDay,
    setStats,
    resetAll,
  };
}
