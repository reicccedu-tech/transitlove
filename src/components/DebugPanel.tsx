"use client";

import { useEffect, useState } from "react";
import {
  Bug,
  Calendar,
  Settings,
  Eye,
  Trash2,
  ChevronDown,
  ChevronUp,
  Heart,
  Shield,
  AlertTriangle,
  FileDown,
} from "lucide-react";
import { SaveManagerPanel } from "./SaveManagerPanel";
import { DaySave, DayStats, HeartMap } from "@/types/dayTypes";
import { deriveHighestHeartTarget } from "@/core/GameState";
import { DayManager } from "@/core/DayManager";
import { loadMessageHistory, MessageHistory } from "@/lib/storage";
import { loadXSystemState, XSystemState } from "@/core/XSystem";
import { loadForumState, ForumState } from "@/lib/forumStorage";
import { loadObservationRoom, ObservationRoom } from "@/lib/observationStorage";
import { MALE_CAST } from "@/types/game";

interface DebugPanelProps {
  day: DaySave;
  dayManager: DayManager;
  onDayChange: (day: number) => void;
  onStatChange: (stats: DayStats) => void;
  onReset: () => void;
}

export function DebugPanel({
  day,
  dayManager,
  onDayChange,
  onStatChange,
  onReset,
}: DebugPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "jump" | "stats" | "view" | "reset" | "save"
  >("jump");
  const [targetDay, setTargetDay] = useState(day.stats.currentDay);
  const [editStats, setEditStats] = useState<{
    heart: HeartMap;
    trust: number;
    jealousy: number;
  }>({
    heart: { ...day.stats.heart },
    trust: day.stats.trust,
    jealousy: day.stats.jealousy,
  });

  const handleJump = () => {
    if (targetDay >= 1 && targetDay <= 21) {
      onDayChange(targetDay);
    }
  };

  const handleSaveStats = () => {
    const clampedHeart: HeartMap = {};
    for (const [name, value] of Object.entries(editStats.heart)) {
      clampedHeart[name] = Math.max(0, Math.min(100, value));
    }
    onStatChange({
      ...day.stats,
      heart: clampedHeart,
      trust: Math.max(0, Math.min(100, editStats.trust)),
      jealousy: Math.max(0, Math.min(100, editStats.jealousy)),
      highestAffectionTarget: deriveHighestHeartTarget(clampedHeart),
    });
  };

  const [messageHistory, setMessageHistory] = useState<MessageHistory>(() => ({
    messages: [],
  }));
  const [xSystem, setXSystem] = useState<XSystemState>({
    xRelationships: [],
    clues: [],
    xClueLevel: 0,
  });
  const [forum, setForum] = useState<ForumState>({ posts: [] });
  const [observation, setObservation] = useState<ObservationRoom>({
    entries: [],
  });

  useEffect(() => {
    if (isOpen) {
      setMessageHistory(loadMessageHistory());
      setXSystem(loadXSystemState());
      setForum(loadForumState());
      setObservation(loadObservationRoom());
    }
  }, [isOpen]);

  const isDevelopment =
    typeof window !== "undefined" &&
    (process.env.NEXT_PUBLIC_NODE_ENV === "development" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.port === "3000");

  if (!isDevelopment) {
    return null;
  }

  const handleTargetDayChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value) || 1;
    setTargetDay(Math.min(21, Math.max(1, val)));
  };

  return (
    <div className="fixed z-[99999]" style={{ right: 20, bottom: 20 }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-2 rounded-full shadow-lg hover:shadow-xl transition-all"
      >
        <Bug className="h-4 w-4" />
        <span className="text-sm font-semibold">DEBUG</span>
        {isOpen ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronUp className="h-4 w-4" />
        )}
      </button>

      {isOpen && (
        <div className="absolute bottom-14 right-0 w-96 max-h-[70vh] overflow-y-auto bg-white rounded-xl shadow-2xl border border-purple-100">
          <div className="flex border-b border-purple-100">
            {[
              { key: "jump", label: "跳转", icon: Calendar },
              { key: "stats", label: "属性", icon: Settings },
              { key: "view", label: "查看", icon: Eye },
              { key: "save", label: "存档", icon: FileDown },
              { key: "reset", label: "重置", icon: Trash2 },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`flex-1 flex items-center justify-center gap-1 py-3 text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? "bg-purple-50 text-purple-700 border-b-2 border-purple-500"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {activeTab === "jump" && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    跳转到 Day
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="21"
                    value={targetDay}
                    onChange={handleTargetDayChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 21 }, (_, i) => i + 1).map((d) => (
                    <button
                      key={d}
                      onClick={() => {
                        setTargetDay(d);
                        onDayChange(d);
                      }}
                      className={`h-8 w-8 rounded-lg text-sm font-medium transition-all ${
                        d === day.stats.currentDay
                          ? "bg-purple-500 text-white"
                          : d === dayManager.getCurrentDay()
                            ? "bg-purple-100 text-purple-700"
                            : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleJump}
                  className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-2 rounded-lg font-medium hover:opacity-90 transition-opacity"
                >
                  跳转
                </button>
              </div>
            )}

            {activeTab === "stats" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="flex items-center gap-1 text-sm font-medium text-gray-700">
                    <Heart className="h-4 w-4 text-pink-500" />
                    心动值 · 按人 (0-100)
                  </p>
                  {MALE_CAST.map((cast) => (
                    <div key={cast.name}>
                      <label className="flex items-center justify-between text-xs font-medium text-gray-600 mb-1">
                        <span>{cast.name}</span>
                        <span className="text-gray-500">
                          {editStats.heart[cast.name] ?? 0}
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={editStats.heart[cast.name] ?? 0}
                        onChange={(e) =>
                          setEditStats((prev) => ({
                            ...prev,
                            heart: {
                              ...prev.heart,
                              [cast.name]: parseInt(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-pink-500"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1 text-sm font-medium text-gray-700 mb-1">
                      <Shield className="h-4 w-4 text-blue-500" />
                      信任值 (0-100)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={editStats.trust}
                      onChange={(e) =>
                        setEditStats((prev) => ({
                          ...prev,
                          trust: parseInt(e.target.value),
                        }))
                      }
                      className="w-full accent-blue-500"
                    />
                    <span className="text-xs text-gray-500 text-right">
                      {editStats.trust}
                    </span>
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-sm font-medium text-gray-700 mb-1">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      嫉妒值 (0-100)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={editStats.jealousy}
                      onChange={(e) =>
                        setEditStats((prev) => ({
                          ...prev,
                          jealousy: parseInt(e.target.value),
                        }))
                      }
                      className="w-full accent-red-500"
                    />
                    <span className="text-xs text-gray-500 text-right">
                      {editStats.jealousy}
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleSaveStats}
                  className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 text-white py-2 rounded-lg font-medium hover:opacity-90 transition-opacity"
                >
                  保存属性
                </button>
              </div>
            )}

            {activeTab === "view" && (
              <div className="space-y-3">
                <div className="bg-purple-50 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-purple-700 mb-2">
                    短信历史 ({messageHistory.messages.length})
                  </h4>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {messageHistory.messages.length === 0 ? (
                      <p className="text-xs text-gray-500">暂无短信</p>
                    ) : (
                      messageHistory.messages
                        .slice()
                        .reverse()
                        .map((msg, i) => (
                          <div key={i} className="text-xs bg-white p-2 rounded">
                            <span className="text-purple-600">
                              Day{msg.day}
                            </span>
                            <span className="text-gray-400">
                              {" "}
                              {msg.from} → {msg.to}
                            </span>
                            <p className="text-gray-600 truncate">
                              {msg.content}
                            </p>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                <div className="bg-pink-50 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-pink-700 mb-2">
                    X线索 ({xSystem.clues.length})
                  </h4>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {xSystem.clues.length === 0 ? (
                      <p className="text-xs text-gray-500">暂无线索</p>
                    ) : (
                      xSystem.clues
                        .slice()
                        .reverse()
                        .map((clue) => (
                          <div
                            key={clue.id}
                            className="text-xs bg-white p-2 rounded"
                          >
                            <span className="text-pink-600">Day{clue.day}</span>
                            <span
                              className={`ml-1 px-1 rounded text-white text-[10px] ${
                                clue.clueType === "weak"
                                  ? "bg-gray-400"
                                  : clue.clueType === "medium"
                                    ? "bg-yellow-500"
                                    : "bg-red-500"
                              }`}
                            >
                              {clue.clueType}
                            </span>
                            <p className="text-gray-600 truncate">
                              {clue.description}
                            </p>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                <div className="bg-blue-50 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-blue-700 mb-2">
                    论坛帖子 ({forum.posts.length})
                  </h4>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {forum.posts.length === 0 ? (
                      <p className="text-xs text-gray-500">暂无帖子</p>
                    ) : (
                      forum.posts
                        .slice()
                        .reverse()
                        .map((post) => (
                          <div
                            key={post.id}
                            className="text-xs bg-white p-2 rounded"
                          >
                            <span className="text-blue-600">Day{post.day}</span>
                            <p className="font-medium text-gray-800 truncate">
                              {post.title}
                            </p>
                            <p className="text-gray-500">{post.likes} 赞</p>
                          </div>
                        ))
                    )}
                  </div>
                </div>

                <div className="bg-green-50 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-green-700 mb-2">
                    观察室点评 ({observation.entries.length})
                  </h4>
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {observation.entries.length === 0 ? (
                      <p className="text-xs text-gray-500">暂无点评</p>
                    ) : (
                      observation.entries
                        .slice()
                        .reverse()
                        .map((entry) => (
                          <div
                            key={entry.timestamp}
                            className="text-xs bg-white p-2 rounded"
                          >
                            <span className="text-green-600">
                              Day{entry.day}
                            </span>
                            <span className="text-gray-600">
                              {" "}
                              · {entry.guestName}
                            </span>
                            <p className="text-gray-600 truncate">
                              {entry.comment}
                            </p>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "reset" && (
              <div className="space-y-3">
                <div className="bg-red-50 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-red-700 mb-2">
                    重置存档
                  </h4>
                  <p className="text-xs text-gray-600 mb-3">
                    此操作将清除所有游戏数据，包括：当前进度、短信历史、X线索、论坛帖子、观察室点评。
                  </p>
                  <button
                    onClick={onReset}
                    className="w-full bg-red-500 text-white py-2 rounded-lg font-medium hover:bg-red-600 transition-colors"
                  >
                    重置所有存档
                  </button>
                </div>

                <div className="bg-gray-50 rounded-lg p-3">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">
                    当前状态
                  </h4>
                  <div className="text-xs space-y-1">
                    <p>
                      当前天数:{" "}
                      <span className="font-medium">
                        Day{day.stats.currentDay}
                      </span>
                    </p>
                    <p>
                      当前阶段:{" "}
                      <span className="font-medium">
                        {dayManager.getPhaseName(dayManager.getCurrentPhase())}
                      </span>
                    </p>
                    <p>
                      男嘉宾:{" "}
                      <span className="font-medium">{MALE_CAST.length} 人</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "save" && (
              <div className="space-y-3">
                <SaveManagerPanel />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
