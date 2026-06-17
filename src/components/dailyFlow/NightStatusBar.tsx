"use client";

import { useState } from "react";
import { ChevronDown, Shirt, Ticket } from "lucide-react";
import type { NightStatus } from "@/types/dayTypes";

/**
 * B2 夜间状态栏（docs/06 §⑤ / docs/08 §5）：
 * 采访 Q&A（NightInterviewPanel）之外的两个夜间决定分区——
 *   ① 特权卡：持有数量徽标 + 是否使用 + 用途输入；
 *   ② 明日穿搭：3 预设风格卡片 + 1 自定义卡片（不用下拉框）。
 * 信息密度高 → 分区可折叠呈现；受控组件，数据随 DaySave.nightStatus 持久化。
 * 特权卡持有数量由 B3 特权卡系统提供（未接入前传 0，UI 自动呈现"暂无"态）。
 */

export const OUTFIT_PRESETS = [
  {
    name: "清新日常",
    description: "白T恤＋牛仔裤，舒适自然的邻家感",
  },
  {
    name: "甜美约会",
    description: "碎花连衣裙＋软卷发，心动值拉满",
  },
  {
    name: "干练气场",
    description: "西装外套＋利落马尾，掌控全场",
  },
] as const;

export function createEmptyNightStatus(): NightStatus {
  return { usePrivilegeCard: false, privilegeCardPlan: "", outfit: "" };
}

function SectionHeader({
  icon,
  title,
  hint,
  open,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="press-feedback flex w-full items-center justify-between rounded-lg px-1 py-2"
    >
      <span className="flex items-center gap-2">
        {icon}
        <span className="text-sm font-semibold text-[#312938]">{title}</span>
        {hint && (
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-600">
            {hint}
          </span>
        )}
      </span>
      <ChevronDown
        aria-hidden="true"
        className={`h-4 w-4 text-[#8b7a8c] transition-transform ${open ? "rotate-180" : ""}`}
      />
    </button>
  );
}

export function NightStatusBar({
  privilegeCardCount,
  value,
  onChange,
}: {
  /** 当前持有的特权卡数量（B3 特权卡系统接入前为 0）。 */
  privilegeCardCount: number;
  value: NightStatus;
  onChange: (next: NightStatus) => void;
}) {
  const [cardOpen, setCardOpen] = useState(false);
  const [outfitOpen, setOutfitOpen] = useState(true);

  const hasCards = privilegeCardCount > 0;
  const isCustomOutfit =
    value.outfit !== "" &&
    !OUTFIT_PRESETS.some((p) => p.name === value.outfit);
  const [customMode, setCustomMode] = useState(isCustomOutfit);

  return (
    <section className="glass-panel anim-fade-in-up mt-4 rounded-xl p-5 space-y-3">
      {/* ① 特权卡分区 */}
      <div>
        <SectionHeader
          icon={<Ticket className="h-4 w-4 text-[#a78bfa]" aria-hidden="true" />}
          title="特权卡"
          hint={`持有 ×${privilegeCardCount}`}
          open={cardOpen}
          onToggle={() => setCardOpen((v) => !v)}
        />
        {cardOpen && (
          <div className="anim-fade-in mt-1 space-y-3 px-1">
            {!hasCards ? (
              <p className="text-xs leading-relaxed text-[#8b7a8c]">
                暂未持有特权卡。完成换乘信箱发布的随机任务，有机会获得节目组发放的特权卡。
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-[#4c4252]">
                    今晚是否使用特权卡
                  </span>
                  <div className="flex gap-2" role="group" aria-label="是否使用特权卡">
                    {([true, false] as const).map((use) => (
                      <button
                        key={String(use)}
                        type="button"
                        aria-pressed={value.usePrivilegeCard === use}
                        onClick={() =>
                          onChange({
                            ...value,
                            usePrivilegeCard: use,
                            privilegeCardPlan: use ? value.privilegeCardPlan : "",
                          })
                        }
                        className={`press-feedback rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                          value.usePrivilegeCard === use
                            ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow"
                            : "bg-white/60 text-[#5f5566]"
                        }`}
                      >
                        {use ? "是" : "否"}
                      </button>
                    ))}
                  </div>
                </div>
                {value.usePrivilegeCard && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#5f5566]">
                      想用特权卡做什么
                    </label>
                    <textarea
                      value={value.privilegeCardPlan}
                      onChange={(e) =>
                        onChange({ ...value, privilegeCardPlan: e.target.value })
                      }
                      placeholder="向节目组说明你的用途，例如：指定明天与某人单独约会…"
                      rows={2}
                      className="soft-input w-full resize-y rounded-lg px-4 py-3 text-sm leading-6"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-white/40" />

      {/* ② 明日穿搭分区 */}
      <div>
        <SectionHeader
          icon={<Shirt className="h-4 w-4 text-[#f472b6]" aria-hidden="true" />}
          title="明日穿搭"
          hint={value.outfit ? "已选" : undefined}
          open={outfitOpen}
          onToggle={() => setOutfitOpen((v) => !v)}
        />
        {outfitOpen && (
          <div className="anim-fade-in mt-2 px-1">
            <div className="grid gap-2 sm:grid-cols-2">
              {OUTFIT_PRESETS.map((preset) => {
                const selected = !customMode && value.outfit === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setCustomMode(false);
                      onChange({ ...value, outfit: preset.name });
                    }}
                    className={`press-feedback rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-pink-300 bg-gradient-to-r from-purple-50 to-pink-50 shadow-sm"
                        : "border-white/50 bg-white/55"
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#312938]">
                      {preset.name}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#7a6b7d]">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={customMode}
                onClick={() => {
                  setCustomMode(true);
                  if (OUTFIT_PRESETS.some((p) => p.name === value.outfit)) {
                    onChange({ ...value, outfit: "" });
                  }
                }}
                className={`press-feedback rounded-xl border p-3 text-left transition-colors ${
                  customMode
                    ? "border-purple-300 bg-gradient-to-r from-purple-50 to-pink-50 shadow-sm"
                    : "border-dashed border-white/60 bg-white/40"
                }`}
              >
                <p className="text-sm font-semibold text-[#312938]">自定义</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#7a6b7d]">
                  亲自向造型组描述明天想穿什么
                </p>
              </button>
            </div>
            {customMode && (
              <input
                type="text"
                value={value.outfit}
                onChange={(e) => onChange({ ...value, outfit: e.target.value })}
                placeholder="例如：奶油色针织开衫＋百褶裙，半扎发…"
                className="soft-input mt-2 w-full rounded-lg px-4 py-3 text-sm"
              />
            )}
            {!value.outfit && (
              <p className="mt-2 text-xs text-[#8b7a8c]">
                未选择时，将由造型组沿用你的日常风格代为搭配。
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
