"use client";

import { MessageSquare, RefreshCcw } from "lucide-react";
import { GeneratingPlaceholder } from "./GeneratingPlaceholder";
import type { DanmakuComment, DanmakuTone } from "@/lib/danmaku";

/**
 * C3 弹幕内容组件（底部抽屉 / 顶部轻量条均可复用）。
 * 纯展示：接收 comments + loading + onGenerate，由 DailyFlow 持有者接线生成。
 * 情绪基调着色保持在粉蓝紫色域内做明暗调制（docs/08 §12）。
 */

const TONE_STYLE: Record<DanmakuTone, string> = {
  甜: "text-pink-600 bg-pink-50/80",
  酸: "text-slate-500 bg-slate-100/70",
  紧张: "text-purple-600 bg-purple-50/80",
  吃瓜: "text-violet-500 bg-violet-50/70",
  心疼: "text-indigo-500 bg-indigo-50/80",
};

const DEFAULT_TONE_STYLE = "text-violet-500 bg-violet-50/70";

export function DanmakuContent({
  comments,
  loading,
  onGenerate,
}: {
  comments: DanmakuComment[];
  loading: boolean;
  onGenerate: () => void;
}) {
  if (loading) {
    return (
      <GeneratingPlaceholder
        lines={6}
        messages={[
          "直播弹幕飞速刷新中…",
          "观众们正在屏幕前嗑生嗑死…",
          "正在汇集今晚的实时热评…",
        ]}
      />
    );
  }

  if (comments.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="mb-4 text-sm text-[color:var(--color-text-muted,#9a8fa0)]">
          还没有调出这一天的直播弹幕。
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="press-feedback inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 px-5 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          调出今日弹幕
        </button>
      </div>
    );
  }

  return (
    <div className="anim-fade-in space-y-2">
      <ul className="stagger-parent space-y-1.5">
        {comments.map((c, i) => (
          <li
            key={i}
            className="anim-fade-in-up flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm leading-relaxed"
            style={{ "--i": i } as React.CSSProperties}
          >
            <span
              className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                c.tone ? TONE_STYLE[c.tone] : DEFAULT_TONE_STYLE
              }`}
            >
              {c.user}
            </span>
            <span className="text-[color:var(--color-text-primary,#312938)]">
              {c.content}
            </span>
          </li>
        ))}
      </ul>
      <div className="pt-1 text-right">
        <button
          type="button"
          onClick={onGenerate}
          className="press-feedback inline-flex items-center gap-1.5 rounded-lg border border-white/30 px-3 py-1.5 text-xs font-medium"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
          刷新弹幕
        </button>
      </div>
    </div>
  );
}
