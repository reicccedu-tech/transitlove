"use client";

import { useEffect, useRef, useState } from "react";
import { Heart, MailOpen } from "lucide-react";

interface HeartSignalRevealProps {
  /** 本次心动短信揭示结果：X 是否选择了你 */
  chosen: boolean;
  /** 揭示对象（匿名时可留空） */
  targetName?: string;
  chosenText?: string;
  unchosenText?: string;
  /** 揭示完成回调（用于推进流程） */
  onRevealed?: () => void;
}

type Beat = "breathing" | "waiting" | "revealed";

const BREATHING_MS = 500; // 静默呼吸 300-600ms
const WAITING_MS = 1300; // 等待态 1-1.5s

/**
 * "X 选择了您 / 未选择您" 三拍揭示编排（docs/08 §6 / §7.6 / §十二）。
 * 三拍：静默呼吸 → 未拆封/心跳省略号等待态 → 揭示。
 * 选择了您：暖粉光晕 + 缩放回弹；未选择您：不变红，降饱和冷偏移下沉渐隐（酸涩抽离非报错）。
 * reduced-motion 下直接渐显；结果用 role="status" 通知辅助技术。
 * 独立可复用组件，供心动短信结算场景接入（不依赖 DailyFlow）。
 */
export function HeartSignalReveal({
  chosen,
  targetName,
  chosenText = "在今晚的心动短信里，TA 选择了你。",
  unchosenText = "今晚，TA 没有选择你。心，轻轻沉了一下。",
  onRevealed,
}: HeartSignalRevealProps) {
  const [beat, setBeat] = useState<Beat>("breathing");
  const revealedNotified = useRef(false);

  useEffect(() => {
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      setBeat("revealed");
      return;
    }

    const t1 = window.setTimeout(() => setBeat("waiting"), BREATHING_MS);
    const t2 = window.setTimeout(
      () => setBeat("revealed"),
      BREATHING_MS + WAITING_MS,
    );
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (beat === "revealed" && !revealedNotified.current) {
      revealedNotified.current = true;
      onRevealed?.();
    }
  }, [beat, onRevealed]);

  if (beat !== "revealed") {
    // 第一/二拍：未拆封 + 心跳省略号等待态
    return (
      <div className="reveal-signal reveal-signal--waiting glass-quiet-card p-4">
        <div className="flex items-center justify-center gap-2 py-2">
          <MailOpen
            className="h-5 w-5 text-[color:var(--color-accent-soft)]"
            aria-hidden="true"
          />
          <span
            className={
              beat === "waiting"
                ? "anim-suspense-pulse text-sm font-medium text-[color:var(--color-text-secondary)]"
                : "text-sm font-medium text-[color:var(--color-text-secondary)]"
            }
          >
            心动短信送达中
            <span aria-hidden="true">…</span>
          </span>
        </div>
      </div>
    );
  }

  // 第三拍：揭示
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        chosen
          ? "reveal-signal reveal-signal--chosen anim-reveal-chosen glass-card-strong p-4"
          : "reveal-signal reveal-signal--unchosen anim-reveal-unchosen glass-quiet-card p-4"
      }
    >
      <div className="flex items-center gap-2">
        <Heart
          className={
            chosen
              ? "h-5 w-5 text-[color:var(--color-accent)]"
              : "h-5 w-5 text-[color:var(--color-text-muted)]"
          }
          aria-hidden="true"
        />
        <span
          className={
            chosen
              ? "font-semibold text-[color:var(--color-accent)]"
              : "font-semibold text-[color:var(--color-text-secondary)]"
          }
        >
          {chosen ? "TA 选择了你" : "TA 未选择你"}
          {targetName ? ` · ${targetName}` : ""}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[color:var(--color-text-primary)]">
        {chosen ? chosenText : unchosenText}
      </p>
    </div>
  );
}
