"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";

interface GeneratingPlaceholderProps {
  /** "loading" = 骨架屏 + 节目内口径等待文案；"error" = 失败态 + 重试 */
  state?: "loading" | "error";
  /** 骨架行数（模拟剧情长文卡片形状），默认 4 */
  lines?: number;
  /** 自定义等待文案池（轮换显示）；默认用节目内口径文案 */
  messages?: string[];
  /** 失败提示文案 */
  errorText?: string;
  /** 失败重试回调 */
  onRetry?: () => void;
}

/** 节目内口径等待文案（沉浸铁律：禁出现 AI/模型/生成中 等幕后词）。 */
const DEFAULT_MESSAGES = [
  "导演正在剪辑今天的素材…",
  "节目组正在整理现场画面…",
  "后期在为这一段配上字幕…",
  "现场收音正在回放确认…",
  "摄像师在挑选最好的镜头…",
];

const ROTATE_MS = 2600;

/**
 * AI 生成等待体验（docs/08 §5，本作最高频场景）。
 * 骨架屏 shimmer + 节目内口径等待文案轮换；失败态给重试，杜绝裸转圈。
 * 独立组件：供 E1a 完成后各生成场景（剧情/总结/观察室/论坛/X视角）统一接入。
 */
export function GeneratingPlaceholder({
  state = "loading",
  lines = 4,
  messages = DEFAULT_MESSAGES,
  errorText = "这一段素材整理时出了点状况，要不要再试一次？",
  onRetry,
}: GeneratingPlaceholderProps) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (state !== "loading" || messages.length <= 1) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setMsgIndex((i) => (i + 1) % messages.length);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [state, messages.length]);

  if (state === "error") {
    return (
      <section
        className="glass-quiet-card anim-fade-in p-5 text-center"
        role="alert"
      >
        <p className="text-sm leading-relaxed text-[color:var(--color-text-secondary)]">
          {errorText}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="press-feedback mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 px-5 text-sm font-semibold text-white shadow-lg transition-all hover:shadow-xl"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            再试一次
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      className="glass-card-strong anim-fade-in p-5"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      {/* 骨架屏：模拟剧情卡片形状的 shimmer 占位（§5） */}
      <div className="flex items-center gap-3">
        <div className="skeleton h-9 w-9 rounded-full" aria-hidden="true" />
        <div className="skeleton h-4 w-32 rounded" aria-hidden="true" />
      </div>
      <div className="mt-4 space-y-2.5" aria-hidden="true">
        {Array.from({ length: Math.max(1, lines) }).map((_, i) => (
          <div
            key={i}
            className="skeleton h-3.5 rounded"
            style={{ width: i === lines - 1 ? "62%" : "100%" }}
          />
        ))}
      </div>
      {/* 节目内口径等待文案（轮换） */}
      <p className="mt-5 text-center text-sm font-medium text-[color:var(--color-text-secondary)]">
        {messages[msgIndex]}
      </p>
    </section>
  );
}
