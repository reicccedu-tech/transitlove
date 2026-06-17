"use client";

import { useState, useEffect, type CSSProperties } from "react";
import {
  Heart,
  Calendar,
  MessageSquare,
  Star,
  Sparkles,
  Play,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";
import { PostShowData, loadPostShowData } from "@/lib/postShowStorage";
import { downloadSave } from "@/lib/saveManager";

interface PostShowPanelProps {
  onRestart?: () => void;
  onViewEpilogue?: () => void;
  epilogueGenerating?: boolean;
}

function TimelineItem({
  day,
  description,
  type,
}: {
  day: number;
  description: string;
  type: string;
}) {
  const typeColors: Record<string, string> = {
    message: "bg-pink-100 text-pink-600",
    date: "bg-purple-100 text-purple-600",
    interview: "bg-blue-100 text-blue-600",
    action: "bg-green-100 text-green-600",
  };

  const typeLabels: Record<string, string> = {
    message: "短信",
    date: "约会",
    interview: "采访",
    action: "行动",
  };

  return (
    <div className="flex gap-3">
      <div className="flex-shrink-0">
        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-white text-sm font-bold">
          {day}
        </div>
      </div>
      <div className="flex-1 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${typeColors[type] || typeColors.action}`}
          >
            {typeLabels[type] || type}
          </span>
          <span className="text-xs text-[#8b7a8c]">Day{day}</span>
        </div>
        <p className="text-sm text-[#4c4252]">{description}</p>
      </div>
    </div>
  );
}

export function PostShowPanel({
  onRestart,
  onViewEpilogue,
  epilogueGenerating,
}: PostShowPanelProps) {
  const [data, setData] = useState<PostShowData | null>(null);
  const [activeTab, setActiveTab] = useState("summary");

  useEffect(() => {
    const postShowData = loadPostShowData();
    setData(postShowData);
  }, []);

  if (!data) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Sparkles className="h-8 w-8 text-purple-500 animate-spin" />
      </div>
    );
  }

  const tabs = [
    { id: "summary", label: "关系总结", icon: Heart },
    { id: "timeline", label: "时光轴", icon: Calendar },
    { id: "forum", label: "粉丝互动", icon: MessageSquare },
    { id: "observation", label: "观察室点评", icon: Star },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case "summary":
        return (
          <div className="space-y-6">
            <div className="rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-6 text-center">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 mb-4">
                <Heart className="h-10 w-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-[#312938] mb-2">后日谈</h3>
              <p className="text-[#7a6b7d]">《换乘恋爱》录制结束</p>
            </div>

            {data.finalCouple && (
              <div className="rounded-lg bg-gradient-to-r from-red-50 to-pink-50 p-6">
                <h4 className="font-semibold text-[#c53030] mb-3 flex items-center gap-2">
                  <Heart className="h-5 w-5" />
                  最终选择
                </h4>
                <div className="text-center">
                  <p className="text-xl font-bold text-[#312938] mb-2">
                    {data.finalCouple.playerChoice}
                  </p>
                  <p
                    className={`text-sm ${data.finalCouple.mutualChoice ? "text-green-600" : "text-orange-600"}`}
                  >
                    {data.finalCouple.mutualChoice
                      ? "❤️ 双向奔赴！"
                      : "💔 遗憾错过"}
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-lg bg-gradient-to-r from-blue-50 to-purple-50 p-6">
              <h4 className="font-semibold text-[#5f5566] mb-3">关系总结</h4>
              <p className="text-sm text-[#4c4252] leading-relaxed">
                {data.relationshipSummary}
              </p>
            </div>

            {data.xRevealResult && (
              <div className="rounded-lg bg-gradient-to-r from-purple-50 to-indigo-50 p-6">
                <h4 className="font-semibold text-[#5f5566] mb-3">X身份回顾</h4>
                <p className="text-sm text-[#7a6b7d] mb-2">你的X是：</p>
                <p className="text-lg font-bold text-purple-600">
                  {data.xRevealResult.playerX}
                </p>
              </div>
            )}
          </div>
        );

      case "timeline":
        return (
          <div className="space-y-4">
            <h4 className="font-semibold text-[#5f5566]">你的旅程</h4>
            <div className="relative">
              <div className="absolute left-[15px] top-0 bottom-0 w-0.5 bg-gradient-to-b from-purple-500 to-pink-500" />
              {data.playerChoices.map((choice) => (
                <TimelineItem
                  key={`${choice.day}-${choice.type}`}
                  day={choice.day}
                  description={choice.description}
                  type={choice.type}
                />
              ))}
            </div>
          </div>
        );

      case "forum":
        return (
          <div className="space-y-4">
            <h4 className="font-semibold text-[#5f5566]">热门帖子</h4>
            <div className="stagger-parent space-y-4">
            {data.forumHighlights.map((post, index) => (
              <div
                key={index}
                className="rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-4"
                style={{ "--i": index } as CSSProperties}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h5 className="font-semibold text-[#312938]">
                      {post.title}
                    </h5>
                    <p className="text-sm text-[#7a6b7d] mt-1">Day{post.day}</p>
                  </div>
                  <span className="text-xs text-[#8b7a8c]">
                    {post.likes} 点赞
                  </span>
                </div>
                <p className="text-sm text-[#4c4252] mt-2">{post.content}</p>
              </div>
            ))}
            </div>

            <div className="mt-6">
              <h4 className="font-semibold text-[#5f5566] mb-3">粉丝反应</h4>
              <div className="stagger-parent space-y-2">
                {data.fanReactions.map((reaction, index) => (
                  <div
                    key={reaction.id}
                    className="flex items-start gap-2 p-3 bg-white rounded-lg"
                    style={{ "--i": index } as CSSProperties}
                  >
                    <span className="text-lg">
                      {reaction.type === "emoji" ? reaction.content : "💬"}
                    </span>
                    <div>
                      <p className="text-sm text-[#4c4252]">
                        {reaction.type === "emoji" ? "" : reaction.content}
                      </p>
                      <p className="text-xs text-[#8b7a8c]">
                        {new Date(reaction.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case "observation":
        return (
          <div className="space-y-4">
            <h4 className="font-semibold text-[#5f5566]">观察室嘉宾点评</h4>
            <div className="stagger-parent space-y-4">
            {data.observationHighlights.map((highlight, index) => (
              <div
                key={index}
                className="rounded-lg bg-gradient-to-r from-purple-50 to-blue-50 p-4"
                style={{ "--i": index } as CSSProperties}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-[#5f5566]">
                    {highlight.guestName}
                  </span>
                  <span className="text-xs text-[#8b7a8c]">
                    Day{highlight.day}
                  </span>
                </div>
                <p className="text-sm text-[#4c4252]">{highlight.comment}</p>
              </div>
            ))}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 mb-4">
            <Sparkles className="h-10 w-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-[#312938] mb-2">换乘恋爱</h1>
          <p className="text-[#7a6b7d]">后日谈</p>
        </div>

        <div className="glass-panel anim-fade-in-up rounded-xl p-6">
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`press-feedback flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg"
                    : "bg-white text-[#7a6b7d] hover:bg-purple-50"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>

          <div key={activeTab} className="anim-fade-in">
            {renderContent()}
          </div>

          <div className="mt-8 pt-6 border-t border-purple-100">
            <div className="flex gap-4">
              {onViewEpilogue && (
                <button
                  onClick={onViewEpilogue}
                  disabled={epilogueGenerating}
                  className="press-feedback flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {epilogueGenerating ? (
                    <>
                      <LoaderCircle className="h-5 w-5 animate-spin" />
                      正在生成后日谈...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5" />
                      查看后日谈
                    </>
                  )}
                </button>
              )}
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
                <Play className="h-5 w-5" />
                导出存档
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
