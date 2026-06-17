"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { X } from "lucide-react";

export type BottomSheetVariant = "half" | "fullscreen-dark";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** "half" = 半屏可拖拽（观察室/论坛/同人）；"fullscreen-dark" = 近全屏暗场（X视角，§7/§十二） */
  variant?: BottomSheetVariant;
  children: ReactNode;
}

const CLOSE_DRAG_THRESHOLD = 110;

/**
 * 底部抽屉（Bottom Sheet）—— 模块内容的主呈现容器（docs/08 §4 评审定稿方案）。
 * 从底部滑出、半屏可拖拽、下滑即回主线，不离开剧情上下文。
 * 独立组件，由上层（DailyFlow 等）控制 open/onClose；本批不接入主线，待 C1 hooks 就绪后接线。
 */
export function BottomSheet({
  open,
  onClose,
  title,
  variant = "half",
  children,
}: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragStartY = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);

  const isNight = variant === "fullscreen-dark";

  // Esc 关闭
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // 打开时锁定 body 滚动 + 聚焦面板
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // 打开/关闭时重置拖拽偏移
  useEffect(() => {
    if (open) {
      setDragY(0);
      setDragging(false);
    }
  }, [open]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    dragStartY.current = e.clientY;
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (dragStartY.current === null) return;
    const delta = e.clientY - dragStartY.current;
    // 只允许向下拖拽
    setDragY(delta > 0 ? delta : 0);
  }, []);

  const handlePointerUp = useCallback(() => {
    if (dragStartY.current === null) return;
    const shouldClose = dragY > CLOSE_DRAG_THRESHOLD;
    dragStartY.current = null;
    setDragging(false);
    if (shouldClose) {
      onClose();
    } else {
      setDragY(0);
    }
  }, [dragY, onClose]);

  if (!open) return null;

  return (
    <div
      className="sheet-root"
      role="dialog"
      aria-modal="true"
      aria-label={title || "模块内容"}
      data-scene={isNight ? "night" : undefined}
    >
      <div
        className="sheet-scrim glass-scrim anim-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={[
          "sheet-panel",
          "glass-sheet",
          "anim-slide-up",
          "scrollbar-soft",
          isNight ? "sheet-panel--full" : "",
          dragging ? "is-dragging" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
      >
        <div
          className="sheet-handle"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          role="button"
          aria-label="下滑关闭"
          tabIndex={0}
        />
        <div className="sheet-header">
          {title ? <h2 className="sheet-title">{title}</h2> : <span />}
          <button
            type="button"
            onClick={onClose}
            className="sheet-close press-feedback"
            aria-label="关闭"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
