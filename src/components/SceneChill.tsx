"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface SceneChillProps {
  /** 是否进入"失温"状态（撞见 / 被拒 / 修罗场）。由 false→true 触发一次性刺痛脉冲。 */
  active: boolean;
  children: ReactNode;
  className?: string;
}

const PULSE_MS = 300;

/**
 * 情绪暗面"失温处理"包装器（docs/08 §十二，UX 评审定稿）。
 * 进入失温：整屏轻去饱和 + 冷色温偏移（.scene-chill）+ 光斑减速凝滞（.is-chilling）
 * + 由 false→true 触发一次性 ≤300ms 虚焦刺痛脉冲（.is-heartbreak）；
 * 退出失温：移除 .scene-chill 后由 CSS 过渡缓慢回暖。
 * 全程仅动 filter/opacity/transform，停留在粉蓝紫色域内（不引入红黑警报），尊重 reduced-motion。
 * 独立组件：供撞见 / 约会拒绝等强情绪节点包裹场景容器使用。
 */
export function SceneChill({ active, children, className = "" }: SceneChillProps) {
  const [pulsing, setPulsing] = useState(false);
  const prevActive = useRef(false);

  useEffect(() => {
    if (active && !prevActive.current) {
      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!reduceMotion) {
        setPulsing(true);
        const t = window.setTimeout(() => setPulsing(false), PULSE_MS);
        prevActive.current = active;
        return () => window.clearTimeout(t);
      }
    }
    prevActive.current = active;
  }, [active]);

  return (
    <div
      className={[
        className,
        active ? "scene-chill is-chilling" : "",
        pulsing ? "is-heartbreak" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}
