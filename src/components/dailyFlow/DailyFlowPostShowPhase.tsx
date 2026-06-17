"use client";

import { PostGameEpilogue } from "../PostGameEpilogue";
import { PostShowPanel } from "../PostShowPanel";
import type { PostShowExtraId, PostShowPhaseId } from "@/lib/postShowPhases";
import type { GameSave } from "@/types/game";

interface DailyFlowPostShowPhaseProps {
  game: GameSave | null;
  showEpilogue: boolean;
  error?: string;
  epilogueGenerating: boolean;
  postShowBusy: boolean;
  onRestart?: () => void;
  onViewEpilogue: () => void;
  onGeneratePhase: (phaseId: PostShowPhaseId) => Promise<boolean>;
  onGenerateExtra: (extraId: PostShowExtraId) => Promise<boolean>;
}

export function DailyFlowPostShowPhase({
  game,
  showEpilogue,
  error,
  epilogueGenerating,
  postShowBusy,
  onRestart,
  onViewEpilogue,
  onGeneratePhase,
  onGenerateExtra,
}: DailyFlowPostShowPhaseProps) {
  if (showEpilogue && game) {
    return (
      <PostGameEpilogue
        game={game}
        onRestart={onRestart}
        onGeneratePhase={onGeneratePhase}
        onGenerateExtra={onGenerateExtra}
        postShowBusy={postShowBusy}
        error={error}
      />
    );
  }

  return (
    <PostShowPanel
      onRestart={onRestart}
      onViewEpilogue={onViewEpilogue}
      epilogueGenerating={epilogueGenerating}
    />
  );
}
