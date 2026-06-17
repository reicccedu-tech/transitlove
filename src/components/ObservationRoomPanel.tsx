"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  Eye,
  Users,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  LoaderCircle,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import {
  ObservationEntry,
  loadObservationRoom,
} from "@/lib/observationStorage";

interface ObservationRoomPanelProps {
  day: number;
  onRegenerate?: () => void;
}

/** 观察室嘉宾配色（头像渐变背景） */
const AVATAR_COLORS = [
  "from-purple-500 to-pink-500",
  "from-pink-400 to-rose-400",
  "from-blue-400 to-indigo-400",
  "from-teal-400 to-emerald-400",
  "from-amber-400 to-orange-400",
  "from-fuchsia-400 to-purple-400",
];

/** 从嘉宾名推断角色定位（docs/11 §3 四固定+二轮换） */
function inferRole(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("MC") || lower.includes("主持")) return "MC";
  if (lower.includes("心理") || lower.includes("专家")) return "心理学家";
  if (lower.includes("恋爱") || lower.includes("咨询")) return "恋爱咨询师";
  if (lower.includes("前季") || lower.includes("成员")) return "前季嘉宾";
  if (lower.includes("综艺")) return "综艺嘉宾";
  return "观察嘉宾";
}

function GuestAvatar({ name, index }: { name: string; index: number }) {
  const colorClass = AVATAR_COLORS[index % AVATAR_COLORS.length];
  const initial = name.charAt(0);
  return (
    <div className="obs-host-card">
      <div
        className={`obs-host-avatar bg-gradient-to-br ${colorClass} anim-scale-in`}
        style={{ "--i": index } as CSSProperties}
      >
        {initial}
      </div>
      <span className="obs-host-name">{name}</span>
      <span className="obs-host-role">{inferRole(name)}</span>
    </div>
  );
}

export function ObservationRoomPanel({
  day,
  onRegenerate,
}: ObservationRoomPanelProps) {
  const [entries, setEntries] = useState<ObservationEntry[]>([]);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    const room = loadObservationRoom();
    const dayEntries = room.entries.filter((entry) => entry.day === day);
    setEntries(dayEntries);
  }, [day]);

  const handleRegenerate = async () => {
    if (!onRegenerate || regenerating) return;
    setRegenerating(true);
    try {
      await onRegenerate();
      const room = loadObservationRoom();
      const dayEntries = room.entries.filter((entry) => entry.day === day);
      setEntries(dayEntries);
    } finally {
      setRegenerating(false);
    }
  };

  // 收集所有唯一嘉宾名
  const uniqueGuests = [...new Set(entries.map((e) => e.guestName))];

  return (
    <section className="glass-panel anim-slide-up rounded-xl p-5">
      {/* 标题行 */}
      <div className="flex items-center gap-2 mb-4">
        <Eye className="h-5 w-5 text-[color:var(--color-accent)]" />
        <h3 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
          观察室点评
        </h3>
        <span className="inline-flex rounded-full bg-[color:var(--color-accent-soft)] px-2 py-0.5 text-xs font-semibold text-[color:var(--color-accent)]">
          Day{day}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Users className="h-12 w-12 text-[color:var(--color-text-muted)] mb-3" />
          <p className="text-sm text-[color:var(--color-text-secondary)]">
            今日暂无观察室点评
          </p>
          <p className="text-xs text-[color:var(--color-text-muted)] mt-1">
            观察室嘉宾会在节目结束后进行点评
          </p>
          {onRegenerate && (
            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              className="press-feedback primary-button mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-all hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {regenerating ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  重新生成中...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  重新生成点评
                </>
              )}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 嘉宾头像横排（docs/08 §7.7：3-6 位嘉宾头像小圆卡片水平排列） */}
          <div className="obs-host-row mb-4">
            {uniqueGuests.map((name, i) => (
              <GuestAvatar key={name} name={name} index={i} />
            ))}
          </div>

          {/* 聊天气泡瀑布流（docs/11 §4：多嘉宾轮番发言/接话/争论） */}
          <div className="obs-chat-flow stagger-parent">
            {entries.map((entry, index) => (
              <div
                key={index}
                className="obs-bubble anim-fade-in-up"
                style={{ "--i": index } as CSSProperties}
              >
                <div className="obs-bubble-header">
                  <span className="obs-bubble-speaker">{entry.guestName}</span>
                  <span className="obs-bubble-role">
                    {inferRole(entry.guestName)}
                  </span>
                </div>
                <p className="obs-bubble-text">{entry.comment}</p>
                <span className="obs-bubble-time">
                  {new Date(entry.timestamp).toLocaleTimeString("zh-CN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 重新生成按钮（有内容时在底部） */}
      {entries.length > 0 && onRegenerate && (
        <div className="mt-4 flex justify-center">
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            className="press-feedback secondary-button inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all hover:shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {regenerating ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                重新生成中...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                重新生成点评
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
