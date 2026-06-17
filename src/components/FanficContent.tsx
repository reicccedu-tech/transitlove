"use client";

import { BookHeart, Heart, RefreshCcw, Repeat2 } from "lucide-react";
import { GeneratingPlaceholder } from "./GeneratingPlaceholder";
import type { FanficPost } from "@/lib/fanfic";

/**
 * C4 同人论坛内容组件（底部抽屉复用）。
 * 纯展示：接收 posts + loading + onGenerate，由 DailyFlow 持有者接线生成。
 * 风格保持在粉蓝紫色域内（docs/08）；同人为观众脑补，不影响主线。
 */

function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function FanficCard({ post, index }: { post: FanficPost; index: number }) {
  return (
    <article
      className="anim-fade-in-up glass-quiet-card rounded-xl p-4"
      style={{ "--i": index } as React.CSSProperties}
    >
      <header className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className="font-semibold text-[color:var(--color-text-secondary,#5f5566)]">
          {post.author}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-pink-100/80 px-2 py-0.5 font-semibold text-pink-600">
          <BookHeart className="h-3 w-3" aria-hidden="true" />
          {post.cpName}
        </span>
      </header>

      <p className="whitespace-pre-line text-sm leading-7 text-[color:var(--color-text-primary,#312938)]">
        {post.body}
      </p>

      <div className="mt-3 flex items-center gap-4 text-xs text-[color:var(--color-text-muted,#8b7a8c)]">
        <span className="inline-flex items-center gap-1">
          <Heart className="h-3.5 w-3.5 text-pink-400" aria-hidden="true" />
          {formatCount(post.likes)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Repeat2 className="h-3.5 w-3.5 text-purple-400" aria-hidden="true" />
          {formatCount(post.reposts)}
        </span>
      </div>

      {post.comments.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-white/30 pt-3">
          {post.comments.map((c, i) => (
            <div key={i} className="flex items-start gap-2 text-xs">
              <span className="shrink-0 font-medium text-[color:var(--color-text-muted,#7a6b7d)]">
                {c.user}：
              </span>
              <span className="text-[color:var(--color-text-primary,#4c4252)]">
                {c.content}
              </span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

export function FanficContent({
  posts,
  loading,
  onGenerate,
}: {
  posts: FanficPost[];
  loading: boolean;
  onGenerate: () => void;
}) {
  if (loading) {
    return (
      <GeneratingPlaceholder
        lines={8}
        messages={[
          "太太们正在赶稿…",
          "同人论坛热度飙升中…",
          "这一篇，专门写给嗑这对的你…",
        ]}
      />
    );
  }

  if (posts.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="mb-4 text-sm text-[color:var(--color-text-muted,#9a8fa0)]">
          还没有调出这一天的同人二创。
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="press-feedback inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 px-5 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <BookHeart className="h-4 w-4" aria-hidden="true" />
          翻翻今日同人
        </button>
      </div>
    );
  }

  return (
    <div className="anim-fade-in space-y-3">
      <ul className="stagger-parent space-y-3">
        {posts.map((post, i) => (
          <li key={i}>
            <FanficCard post={post} index={i} />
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
          再翻几篇
        </button>
      </div>
    </div>
  );
}
