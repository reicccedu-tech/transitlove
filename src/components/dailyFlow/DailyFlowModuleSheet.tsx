"use client";

import { useState } from "react";
import { BottomSheet } from "../BottomSheet";
import { ForumPanel } from "../ForumPanel";
import { ObservationRoomPanel } from "../ObservationRoomPanel";
import { DanmakuContent } from "../DanmakuContent";
import { FanficContent } from "../FanficContent";
import { BottomActionBar, ModuleKey } from "../BottomActionBar";
import {
  MessagesContent,
  StatsContent,
  XPerspectiveContent,
} from "../ModuleContent";
import type { DaySave } from "@/types/dayTypes";
import type { XPerspectiveEntry } from "@/lib/xPerspective";
import type { DanmakuComment } from "@/lib/danmaku";
import type { FanficPost } from "@/lib/fanfic";
import { getXPerspectivesByDay } from "@/lib/xPerspective";
import { getDanmakuByDay } from "@/lib/danmaku";
import { getFanficByDay } from "@/lib/fanfic";

import type { AiModule } from "@/hooks/useAiGeneration";

export interface ModuleAiHandlers {
  isBusy: (module?: AiModule) => boolean;
  generateObservationRoom: () => Promise<void>;
  generateForumPosts: () => Promise<void>;
  generateXPerspective: () => Promise<XPerspectiveEntry | null>;
  generateDanmaku: () => Promise<{ comments: DanmakuComment[] } | null>;
  generateFanfic: () => Promise<{ posts: FanficPost[] } | null>;
}

interface DailyFlowModuleSheetProps {
  day: DaySave;
  ai: ModuleAiHandlers;
}

export function useDailyFlowModules(day: DaySave, ai: ModuleAiHandlers) {
  const [activeModule, setActiveModule] = useState<ModuleKey | null>(null);
  const [xEntry, setXEntry] = useState<XPerspectiveEntry | null>(null);
  const [danmakuComments, setDanmakuComments] = useState<DanmakuComment[]>([]);
  const [fanficPosts, setFanficPosts] = useState<FanficPost[]>([]);
  const [forumTab, setForumTab] = useState<"posts" | "fanfic">("posts");

  const handleModuleSelect = (key: ModuleKey) => {
    if (activeModule === key) {
      setActiveModule(null);
      return;
    }
    setActiveModule(key);
    if (key === "xperspective") {
      const todays = getXPerspectivesByDay(day.stats.currentDay).filter(
        (e) => e.mode === "detailed",
      );
      setXEntry(todays[todays.length - 1] ?? null);
    }
    if (key === "danmaku") {
      setDanmakuComments(getDanmakuByDay(day.stats.currentDay));
    }
    if (key === "forum") {
      setForumTab("posts");
      setFanficPosts(getFanficByDay(day.stats.currentDay));
    }
  };

  const handleGenerateXPerspective = async () => {
    const entry = await ai.generateXPerspective();
    if (entry) setXEntry(entry);
  };

  const handleGenerateDanmaku = async () => {
    const entry = await ai.generateDanmaku();
    if (entry) setDanmakuComments(entry.comments);
  };

  const handleGenerateFanfic = async () => {
    const entry = await ai.generateFanfic();
    if (entry) setFanficPosts(entry.posts);
  };

  const generatingModule: ModuleKey | null = ai.isBusy("observation")
    ? "observation"
    : ai.isBusy("forum")
      ? "forum"
      : ai.isBusy("xperspective")
        ? "xperspective"
        : ai.isBusy("danmaku")
          ? "danmaku"
          : null;

  return {
    activeModule,
    setActiveModule,
    xEntry,
    danmakuComments,
    fanficPosts,
    forumTab,
    setForumTab,
    handleModuleSelect,
    handleGenerateXPerspective,
    handleGenerateDanmaku,
    handleGenerateFanfic,
    generatingModule,
  };
}

export function DailyFlowModuleSheet({
  day,
  ai,
  activeModule,
  setActiveModule,
  xEntry,
  danmakuComments,
  fanficPosts,
  forumTab,
  setForumTab,
  handleGenerateXPerspective,
  handleGenerateDanmaku,
  handleGenerateFanfic,
}: DailyFlowModuleSheetProps & ReturnType<typeof useDailyFlowModules>) {
  if (!activeModule) return null;
  const close = () => setActiveModule(null);

  if (activeModule === "xperspective") {
    return (
      <BottomSheet
        open
        onClose={close}
        title="X视角 · 未公开素材"
        variant="fullscreen-dark"
      >
        <XPerspectiveContent
          entry={xEntry}
          loading={ai.isBusy("xperspective")}
          onGenerate={handleGenerateXPerspective}
        />
      </BottomSheet>
    );
  }

  const titles: Partial<Record<ModuleKey, string>> = {
    messages: "短信记录",
    stats: "数据面板",
    observation: "观察室",
    forum: "观众论坛",
    danmaku: "弹幕",
  };

  return (
    <BottomSheet open onClose={close} title={titles[activeModule]}>
      {activeModule === "messages" && <MessagesContent day={day} />}
      {activeModule === "stats" && <StatsContent day={day} />}
      {activeModule === "observation" && (
        <ObservationRoomPanel
          day={day.stats.currentDay}
          onRegenerate={ai.generateObservationRoom}
        />
      )}
      {activeModule === "forum" && (
        <>
          <div className="mb-3 flex gap-2" role="tablist" aria-label="论坛分区">
            {(
              [
                { key: "posts", label: "讨论区" },
                { key: "fanfic", label: "同人区" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={forumTab === tab.key}
                onClick={() => setForumTab(tab.key)}
                className={`press-feedback rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  forumTab === tab.key
                    ? "primary-button text-white shadow"
                    : "bg-[color:var(--color-surface-glass)] text-[color:var(--color-text-secondary)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {forumTab === "posts" ? (
            <ForumPanel
              day={day.stats.currentDay}
              onComplete={close}
              onRefreshAI={ai.generateForumPosts}
            />
          ) : (
            <FanficContent
              posts={fanficPosts}
              loading={ai.isBusy("fanfic")}
              onGenerate={handleGenerateFanfic}
            />
          )}
        </>
      )}
      {activeModule === "danmaku" && (
        <DanmakuContent
          comments={danmakuComments}
          loading={ai.isBusy("danmaku")}
          onGenerate={handleGenerateDanmaku}
        />
      )}
    </BottomSheet>
  );
}

export function DailyFlowBottomBar({
  day,
  activeModule,
  generatingModule,
  onSelect,
}: {
  day: DaySave;
  activeModule: ModuleKey | null;
  generatingModule: ModuleKey | null;
  onSelect: (key: ModuleKey) => void;
}) {
  return (
    <BottomActionBar
      activeModule={activeModule}
      generatingModule={generatingModule}
      badges={{
        messages: day.heartSignalRound
          ? day.heartSignalRound.received.length
          : false,
      }}
      onSelect={onSelect}
    />
  );
}
