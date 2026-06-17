"use client";

import { Moon, Sparkles, SunMedium } from "lucide-react";
import { DayNarrative, DayStats } from "@/types/dayTypes";
import { DaySchedule } from "@/core/ProgramSchedule";
import { deriveAffection } from "@/core/GameState";
import { FlowStep, getSegmentNarrativeText } from "@/lib/dailyFlowSteps";

/**
 * DailyFlow 展示型子组件（E1a 抽离：UI 与状态/生成逻辑分离）。
 * 这些组件为纯展示（受控），保留原 D2 动效 className（anim-*）。
 */

function StatusItem({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-[color:var(--color-text-secondary)]">
        {label}
      </span>
      <span
        className="text-sm font-semibold text-[color:var(--color-text-primary)]"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </span>
    </div>
  );
}

export function StatusBar({
  stats,
  schedule,
}: {
  stats: DayStats;
  schedule?: DaySchedule;
}) {
  return (
    <section className="glass-quiet anim-fade-in rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <SunMedium className="h-4 w-4 text-[color:var(--champagne-300)]" />
        <span className="text-sm font-semibold text-[color:var(--color-text-secondary)]">
          晨间状态
        </span>
      </div>
      {schedule && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex rounded-full bg-[color:var(--color-accent-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--color-accent)]">
            {schedule.title}
          </span>
          <span className="inline-flex rounded-full bg-[color:rgba(135,206,250,0.18)] px-3 py-1 text-xs font-semibold text-[color:var(--color-accent-cool)]">
            {schedule.phase}
          </span>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <StatusItem label="Day" value={`Day${stats.currentDay}`} />
        <StatusItem label="最高心动值" value={deriveAffection(stats.heart)} />
        <StatusItem label="情感能量" value={stats.emotionalEnergy} />
        <StatusItem label="X情报值" value={stats.xIntel} />
        <StatusItem label="观众缘" value={stats.audienceAffinity} />
        <StatusItem label="信任值" value={stats.trust} />
        <StatusItem label="嫉妒值" value={stats.jealousy} />
        <StatusItem
          label="当前最高心动对象"
          value={stats.highestAffectionTarget || "-"}
        />
      </div>
    </section>
  );
}

export function StageHeader({ step }: { step: FlowStep }) {
  return (
    <div className="mb-4 glass-quiet-card rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex rounded-full bg-[color:var(--color-accent-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--color-accent)]">
          {step.phaseType}
        </span>
        <span className="inline-flex rounded-full bg-[color:rgba(135,206,250,0.18)] px-3 py-1 text-xs font-semibold text-[color:var(--color-accent-cool)]">
          {step.title}
        </span>
      </div>
      <h2 className="mt-2 text-xl font-semibold text-[color:var(--color-text-primary)]">
        {step.title}
      </h2>
    </div>
  );
}

export function SegmentPlaceholderPanel({
  step,
  narrative,
}: {
  step: FlowStep;
  narrative?: DayNarrative | null;
}) {
  const segmentText = getSegmentNarrativeText(step, narrative);

  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-5">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-1 h-5 w-5 flex-shrink-0 text-[color:var(--color-accent)]" />
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--color-text-muted)]">
            {step.phaseType}
          </p>
          <h3 className="mt-1 text-lg font-semibold text-[color:var(--color-text-primary)]">
            {step.title}
          </h3>
          <p className="mt-3 leading-relaxed whitespace-pre-line narrative-text">
            {segmentText}
          </p>
        </div>
      </div>
    </section>
  );
}

export function NightInterviewPanel({
  answers,
  onChange,
}: {
  answers: { question: string; answer: string }[];
  onChange: (index: number, value: string) => void;
}) {
  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Moon className="h-5 w-5 text-[color:var(--color-accent-cool)]" />
        <h3 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
          夜间采访
        </h3>
      </div>

      {answers.map((answer, index) => (
        <div key={index} className="mb-4">
          <p className="mb-2 text-sm font-semibold text-[color:var(--color-text-primary)]">
            Q{index + 1}. {answer.question}
          </p>
          <textarea
            value={answer.answer}
            onChange={(e) => onChange(index, e.target.value)}
            placeholder="请亲自回答..."
            rows={3}
            className="soft-input w-full resize-y rounded-lg px-4 py-3 text-sm leading-6"
          />
        </div>
      ))}
    </section>
  );
}

export function SummaryPanel({ summary }: { summary: string }) {
  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="h-5 w-5 text-[color:var(--color-accent)]" />
        <h3 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
          日终总结
        </h3>
      </div>
      <p className="leading-relaxed whitespace-pre-line narrative-text">
        {summary}
      </p>
    </section>
  );
}
