"use client";

import { useEffect, useState } from "react";
import { Eye, Users, TrendingUp, TrendingDown } from "lucide-react";
import {
  ObservationEntry,
  loadObservationRoom,
} from "@/lib/observationStorage";

interface ObservationRoomPanelProps {
  day: number;
}

function EffectBadge({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  const isPositive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        isPositive
          ? "bg-green-100 text-green-600"
          : "bg-red-100 text-red-600"
      }`}
    >
      {isPositive ? (
        <TrendingUp className="h-3 w-3" />
      ) : (
        <TrendingDown className="h-3 w-3" />
      )}
      {label} {isPositive ? "+" : ""}{value}
    </span>
  );
}

export function ObservationRoomPanel({ day }: ObservationRoomPanelProps) {
  const [entries, setEntries] = useState<ObservationEntry[]>([]);

  useEffect(() => {
    const room = loadObservationRoom();
    const dayEntries = room.entries.filter((entry) => entry.day === day);
    setEntries(dayEntries);
  }, [day]);

  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Eye className="h-5 w-5 text-[#c084fc]" />
        <h3 className="text-lg font-semibold text-[#312938]">观察室点评</h3>
        <span className="inline-flex rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-600">
          Day{day}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Users className="h-12 w-12 text-[#d1d5db] mb-3" />
          <p className="text-sm text-[#8b7a8c]">今日暂无观察室点评</p>
          <p className="text-xs text-[#a89aa9] mt-1">
            观察室嘉宾会在节目结束后进行点评
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {entries.map((entry, index) => (
            <div
              key={index}
              className="rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-4"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-[#5f5566]">
                  {entry.guestName}
                </span>
                <span className="text-xs text-[#8b7a8c]">
                  {new Date(entry.timestamp).toLocaleTimeString("zh-CN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#4c4252]">
                {entry.comment}
              </p>
              {entry.effects && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {entry.effects.audienceAffinity !== undefined && (
                    <EffectBadge
                      label="观众缘"
                      value={entry.effects.audienceAffinity}
                    />
                  )}
                  {entry.effects.emotionalEnergy !== undefined && (
                    <EffectBadge
                      label="情感能量"
                      value={entry.effects.emotionalEnergy}
                    />
                  )}
                  {entry.effects.trust !== undefined && (
                    <EffectBadge
                      label="信任值"
                      value={entry.effects.trust}
                    />
                  )}
                  {entry.effects.vulnerability !== undefined && (
                    <EffectBadge
                      label="脆弱度"
                      value={entry.effects.vulnerability}
                    />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}