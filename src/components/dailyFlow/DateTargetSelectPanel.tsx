"use client";

import { Heart } from "lucide-react";

interface DateTargetSelectPanelProps {
  /** 可选约会对象（已排除玩家自己的 X）。 */
  candidates: string[];
  selected: string;
  playerXName: string;
  onSelect: (name: string) => void;
}

export function DateTargetSelectPanel({
  candidates,
  selected,
  playerXName,
  onSelect,
}: DateTargetSelectPanelProps) {
  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Heart className="h-5 w-5 text-[#f472b6]" />
        <h3 className="text-lg font-semibold text-[#312938]">选择今晚约会对象</h3>
      </div>
      <p className="text-sm leading-relaxed text-[#7a6b7d]">
        节目组公布：每位女嘉宾需选择一位男嘉宾作为今日约会对象。
        <span className="font-medium text-[#5f5566]">
          {" "}
          禁止选择自己的 X（{playerXName}）
        </span>
        ；若多人选择同一位，将由该男生反选。
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {candidates.map((name) => {
          const active = selected === name;
          return (
            <li key={name}>
              <button
                type="button"
                onClick={() => onSelect(name)}
                className={`press-feedback w-full rounded-xl border px-3 py-3 text-sm font-medium transition-all ${
                  active
                    ? "border-pink-300 bg-gradient-to-br from-pink-50 to-purple-50 text-[#312938] shadow-md"
                    : "border-purple-100 bg-white/60 text-[#5f5566] hover:border-pink-200 hover:bg-pink-50/50"
                }`}
              >
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
