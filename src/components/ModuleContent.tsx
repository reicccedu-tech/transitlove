"use client";

import { Heart, Mail, RefreshCcw, Sparkles } from "lucide-react";
import { deriveAffection } from "@/core/GameState";
import { flagsToPromptText } from "@/core/attributeFlags";
import { XPerspectiveEntry } from "@/lib/xPerspective";
import { GeneratingPlaceholder } from "./GeneratingPlaceholder";
import { DaySave, HeartSignalHistoryItem } from "@/types/dayTypes";

/**
 * C2 二阶段：底部抽屉内的模块展示内容（短信/数据面板/X视角/弹幕占位）。
 * 观察室/论坛复用既有 ObservationRoomPanel/ForumPanel；
 * 本文件组件保持 props 极简，便于后续被组长的内容组件替换。
 */

/* ---------------- 短信（查看类） ---------------- */

export function MessagesContent({ day }: { day: DaySave }) {
  const sent: HeartSignalHistoryItem[] = day.heartSignalHistory ?? [];
  const round = day.heartSignalRound;

  return (
    <div className="space-y-4">
      {round && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-[color:var(--color-text-secondary,#5f5566)]">
            今晚收到的匿名短信
          </h3>
          <ul className="space-y-2 stagger-parent">
            {round.received.map((msg, i) => (
              <li
                key={i}
                className="glass-quiet-card anim-fade-in-up rounded-lg p-3 text-sm leading-relaxed"
                style={{ "--i": i } as React.CSSProperties}
              >
                <span className="mr-2 inline-flex items-center gap-1 rounded-full bg-pink-100 px-2 py-0.5 text-xs font-semibold text-pink-600">
                  <Mail className="h-3 w-3" aria-hidden="true" />
                  匿名
                </span>
                {msg.content}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 text-sm font-semibold text-[color:var(--color-text-secondary,#5f5566)]">
          我发出的心动短信
        </h3>
        {sent.length === 0 ? (
          <p className="text-sm text-[color:var(--color-text-muted,#8b7a8c)]">
            还没有发出过心动短信。
          </p>
        ) : (
          <ul className="space-y-2">
            {sent
              .slice()
              .reverse()
              .map((item, i) => (
                <li
                  key={`${item.day}-${i}`}
                  className="glass-quiet-card rounded-lg p-3 text-sm leading-relaxed"
                >
                  <p className="mb-1 text-xs font-semibold text-[color:var(--color-text-muted,#8b7a8c)]">
                    Day{item.day} · 致 {item.recipient}
                  </p>
                  {item.content}
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------------- 数据面板（查看类，docs/04 全部属性明细） ---------------- */

function StatRow({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-white/55 px-3 py-2">
      <span className="text-xs font-medium text-[color:var(--color-text-muted,#7a6b7d)]">
        {label}
      </span>
      <span className="text-sm font-semibold text-[color:var(--color-text-primary,#312938)]">
        {value}
      </span>
    </div>
  );
}

export function StatsContent({ day }: { day: DaySave }) {
  const stats = day.stats;
  const hearts = Object.entries(stats.heart ?? {}).sort((a, b) => b[1] - a[1]);
  const flagsText = day.flags ? flagsToPromptText(day.flags) : "";

  return (
    <div className="space-y-4">
      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[color:var(--color-text-secondary,#5f5566)]">
          <Heart className="h-4 w-4 text-pink-400" aria-hidden="true" />
          心动值（按人记录）
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {hearts.map(([name, value]) => (
            <StatRow key={name} label={name} value={value} />
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-[color:var(--color-text-secondary,#5f5566)]">
          <Sparkles className="h-4 w-4 text-purple-400" aria-hidden="true" />
          状态明细
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <StatRow label="最高心动值" value={deriveAffection(stats.heart)} />
          <StatRow
            label="最高心动对象"
            value={stats.highestAffectionTarget || "-"}
          />
          <StatRow label="情感能量" value={stats.emotionalEnergy} />
          <StatRow label="X情报值" value={stats.xIntel} />
          <StatRow label="观众缘" value={stats.audienceAffinity} />
          <StatRow label="信任值" value={stats.trust} />
          <StatRow label="嫉妒值" value={stats.jealousy} />
          <StatRow label="录制日" value={`Day${stats.currentDay}`} />
        </div>
      </section>

      {flagsText && (
        <section className="glass-quiet-card rounded-lg p-3">
          <p className="text-xs font-semibold text-[color:var(--color-text-muted,#8b7a8c)] mb-1">
            节目组观察备注
          </p>
          <p className="text-sm leading-relaxed">{flagsText}</p>
        </section>
      )}
    </div>
  );
}

/* ---------------- X视角（生成类·暗场抽屉） ---------------- */

export function XPerspectiveContent({
  entry,
  loading,
  onGenerate,
}: {
  entry: XPerspectiveEntry | null;
  loading: boolean;
  onGenerate: () => void;
}) {
  if (loading) {
    return (
      <GeneratingPlaceholder
        lines={6}
        messages={[
          "未公开跟拍素材调取中…",
          "导演正在剪辑 TA 的镜头…",
          "这一段，只放给屏幕前的你看…",
        ]}
      />
    );
  }

  if (!entry) {
    return (
      <div className="py-8 text-center">
        <p className="mb-4 text-sm text-[color:var(--color-text-muted)]">
          这一天的未公开跟拍素材尚未调取。
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="press-feedback primary-button inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-lg"
        >
          <RefreshCcw className="h-4 w-4" aria-hidden="true" />
          调取 TA 的今日素材
        </button>
      </div>
    );
  }

  return (
    <article className="anim-fade-in space-y-3 narrative-text">
      {entry.mood && (
        <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-text-muted)]">
          今日情绪基调 · {entry.mood}
        </p>
      )}
      <p className="whitespace-pre-line leading-7">{entry.content}</p>
      <div className="pt-2">
        <button
          type="button"
          onClick={onGenerate}
          className="press-feedback secondary-button inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
          重新调取
        </button>
      </div>
    </article>
  );
}

/* ---------------- 弹幕（生成类·占位，待内容组件接入） ---------------- */

export function DanmakuPlaceholder() {
  return (
    <div className="py-10 text-center">
      <p className="text-sm text-[color:var(--color-text-muted,#9a8fa0)]">
        本期弹幕素材节目组仍在整理中，稍后开放。
      </p>
    </div>
  );
}
