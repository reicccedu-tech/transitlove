"use client";

import { loadXSystemState } from "@/core/XSystem";
import {
  setFinalCouple,
  addPlayerChoice,
  setRelationshipSummary,
} from "@/lib/postShowStorage";
import { DebugPanel } from "./DebugPanel";
import {
  PrivilegeCard,
  getUnusedCardCount,
  getCardsObtainedOnDay,
} from "@/core/PrivilegeCards";
import { useEffect, useState } from "react";
import { createEmptyNightStatus } from "./dailyFlow/NightStatusBar";
import { useDayState } from "@/hooks/useDayState";
import { useAiGeneration } from "@/hooks/useAiGeneration";
import { DailyFlowFinalChoicePhase } from "./dailyFlow/DailyFlowFinalChoicePhase";
import { DailyFlowPostShowPhase } from "./dailyFlow/DailyFlowPostShowPhase";
import {
  DailyFlowShell,
  DailyFlowLoadingScreen,
  DailyFlowConfigGate,
} from "./dailyFlow/DailyFlowShell";
import { DailyFlowStepRenderer } from "./dailyFlow/DailyFlowStepRenderer";
import {
  DailyFlowModuleSheet,
  DailyFlowBottomBar,
  useDailyFlowModules,
} from "./dailyFlow/DailyFlowModuleSheet";

/**
 * DailyFlow（E1b 拆分后）：纯 UI 编排层。
 * 存档/导航 → useDayState；AI 生成 → useAiGeneration；
 * 各 phase 渲染 → dailyFlow/* 子组件。
 */
export function DailyFlow({ onBackToDay0 }: { onBackToDay0?: () => void }) {
  const dayState = useDayState();
  const {
    hydrated,
    game,
    day,
    setDay,
    dayManager,
    schedule,
    phase,
    setPhase,
    stepIndex,
    flowSteps,
    activeStep,
    configReady,
    interviewReady,
    xRevealed,
    setXRevealed,
    showEpilogue,
    setShowEpilogue,
    legacySaveDetected,
    dismissLegacyNotice,
    goToNextStep,
    advanceDay,
    loadDay,
    setStats,
    resetAll,
  } = dayState;

  const ai = useAiGeneration({ game, day, setDay, goToNextStep, setPhase });

  const modules = useDailyFlowModules(day, ai);

  const [privilegeCardCount, setPrivilegeCardCount] = useState(0);
  const [cardGrantedTonight, setCardGrantedTonight] =
    useState<PrivilegeCard | null>(null);

  useEffect(() => {
    setPrivilegeCardCount(getUnusedCardCount());
    const granted = getCardsObtainedOnDay(day.stats.currentDay);
    setCardGrantedTonight(
      day.daySummary ? (granted[granted.length - 1] ?? null) : null,
    );
  }, [day.stats.currentDay, day.daySummary]);

  const interviewDone =
    interviewReady || Boolean(day.nightStatus?.aiProxyAnswers);
  const requiresHeartSignal = flowSteps.some((s) => s.kind === "heartSignal");
  const requiresInterview = flowSteps.some((s) => s.kind === "interview");
  const inputsReady =
    (!requiresHeartSignal || dayState.smsReady) &&
    (!requiresInterview || interviewDone);

  const handleSkipInterview = () => {
    setDay((prev) => ({
      ...prev,
      nightStatus: {
        ...(prev.nightStatus ?? createEmptyNightStatus()),
        aiProxyAnswers: true,
      },
    }));
    goToNextStep();
  };

  const handlePhaseAdvance = () => {
    if (activeStep?.kind === "heartSignal" && !dayState.smsReady) return;
    if (activeStep?.kind === "interview" && !interviewDone) return;
    if (activeStep?.kind === "summary" && !day.daySummary) {
      void ai.generateSummary();
      return;
    }
    if (stepIndex >= flowSteps.length - 1) {
      if (ai.isBusy()) return;
      advanceDay();
      return;
    }
    goToNextStep();
  };

  const handleFinalChoice = async (chosenName: string) => {
    const xState = loadXSystemState();
    const playerXEntry = xState.xRelationships.find((r) => r.isPlayerX);
    const playerXName = playerXEntry?.person ?? null;
    const isMutual = playerXName === chosenName;

    setFinalCouple({
      playerChoice: chosenName,
      mutualChoice: isMutual,
      relationshipType: isMutual ? "couple" : "single",
    });

    addPlayerChoice({
      day: day.stats.currentDay,
      type: "action",
      description: `最终选择：${chosenName}`,
      timestamp: new Date().toISOString(),
    });

    setRelationshipSummary(
      `你在《换乘恋爱》中经历了一段难忘的旅程。从初次相遇的紧张，到逐渐熟悉后的心动，再到X身份公开时的震撼，每一步都充满了情感的起伏。最终，你选择了${chosenName}。`,
    );

    dayManager.advanceToPostShow();
    setPhase("postShow");
  };

  const renderPhaseContent = () => {
    if (phase === "finalChoice") {
      return <DailyFlowFinalChoicePhase onChoose={handleFinalChoice} />;
    }

    if (phase === "postShow") {
      return (
        <DailyFlowPostShowPhase
          game={game}
          showEpilogue={showEpilogue}
          error={day.error}
          epilogueGenerating={ai.epilogueGenerating}
          postShowBusy={ai.isBusy("postshow")}
          onRestart={onBackToDay0}
          onViewEpilogue={() => setShowEpilogue(true)}
          onGeneratePhase={ai.generatePostShowPhase}
          onGenerateExtra={ai.generatePostShowExtra}
        />
      );
    }

    if (!activeStep) return null;

    return (
      <DailyFlowStepRenderer
        activeStep={activeStep}
        day={day}
        setDay={setDay}
        game={game}
        schedule={schedule}
        configReady={configReady}
        xRevealed={xRevealed}
        setXRevealed={setXRevealed}
        interviewDone={interviewDone}
        interviewReady={interviewReady}
        inputsReady={inputsReady}
        privilegeCardCount={privilegeCardCount}
        cardGrantedTonight={cardGrantedTonight}
        ai={ai}
        onPhaseAdvance={handlePhaseAdvance}
        onSkipInterview={handleSkipInterview}
        onEnterFinalChoice={() => {
          dayManager.advanceToFinalChoice();
          setPhase("finalChoice");
        }}
      />
    );
  };

  const debugPanel = (
    <DebugPanel
      day={day}
      dayManager={dayManager}
      onDayChange={loadDay}
      onStatChange={setStats}
      onReset={resetAll}
    />
  );

  if (!hydrated) {
    return (
      <>
        <DailyFlowLoadingScreen />
        {debugPanel}
      </>
    );
  }

  if (!configReady) {
    return (
      <>
        <DailyFlowConfigGate onBackToDay0={onBackToDay0} />
        {debugPanel}
      </>
    );
  }

  return (
    <>
      <DailyFlowShell
        day={day}
        flowSteps={flowSteps}
        stepIndex={stepIndex}
        legacySaveDetected={legacySaveDetected}
        dismissLegacyNotice={dismissLegacyNotice}
        onClearError={() => setDay((prev) => ({ ...prev, error: undefined }))}
      >
        {renderPhaseContent()}
      </DailyFlowShell>

      <DailyFlowBottomBar
        day={day}
        activeModule={modules.activeModule}
        generatingModule={modules.generatingModule}
        onSelect={modules.handleModuleSelect}
      />
      <DailyFlowModuleSheet day={day} ai={ai} {...modules} />

      {debugPanel}
    </>
  );
}
