"use client";

import { ChevronRight, Heart } from "lucide-react";
import { MALE_CAST } from "@/types/game";

interface DailyFlowFinalChoicePhaseProps {
  onChoose: (name: string) => void;
}

export function DailyFlowFinalChoicePhase({
  onChoose,
}: DailyFlowFinalChoicePhaseProps) {
  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-6">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-red-500 to-pink-500 mb-4">
          <Heart className="h-10 w-10 text-white" />
        </div>
        <h2 className="text-2xl font-bold text-[#312938] mb-2">最终选择</h2>
        <p className="text-[#7a6b7d]">Day21 - 最终告白日</p>
      </div>

      <div className="space-y-4">
        <div className="rounded-lg bg-gradient-to-r from-red-50 to-pink-50 p-4">
          <h3 className="font-semibold text-[#c53030] mb-2">
            现在，是做出最终选择的时候了
          </h3>
          <p className="text-sm text-[#4c4252]">
            在《换乘恋爱》的这段旅程中，你经历了心动、误会、成长和蜕变。
            现在，请做出你的最终选择。
          </p>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold text-[#5f5566]">
            选择你想告白的对象：
          </p>
          {MALE_CAST.map((cast) => (
            <button
              key={cast.name}
              onClick={() => onChoose(cast.name)}
              className="press-feedback w-full flex items-center justify-between rounded-lg bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-white font-bold">
                  {cast.name.charAt(0)}
                </div>
                <div className="text-left">
                  <p className="font-semibold text-[#312938]">{cast.name}</p>
                  <p className="text-xs text-[#7a6b7d]">{cast.mbti}</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-[#d1d5db]" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
