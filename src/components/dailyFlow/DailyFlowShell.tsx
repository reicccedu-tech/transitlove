"use client";

import { AlertCircle, ArrowLeft, Heart, LoaderCircle } from "lucide-react";
import { downloadSave } from "@/lib/saveManager";
import { getDayDisplayTitle } from "@/lib/dailyFlowSteps";
import type { FlowStep } from "@/lib/dailyFlowSteps";
import type { DaySave } from "@/types/dayTypes";
import type { ReactNode } from "react";

interface DailyFlowShellProps {
  day: DaySave;
  flowSteps: FlowStep[];
  stepIndex: number;
  legacySaveDetected: boolean;
  dismissLegacyNotice: () => void;
  onClearError: () => void;
  children: ReactNode;
}

export function DailyFlowShell({
  day,
  flowSteps,
  stepIndex,
  legacySaveDetected,
  dismissLegacyNotice,
  onClearError,
  children,
}: DailyFlowShellProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50">
      <div className="mx-auto max-w-4xl px-4 py-6 pb-28">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Heart className="h-6 w-6 text-[#f472b6]" />
            <h1 className="text-xl font-semibold text-[#312938]">
              {getDayDisplayTitle(day.stats.currentDay)}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {flowSteps.map((step, index) => (
              <div
                key={step.id}
                title={`${step.phaseType}：${step.title}`}
                className={`w-3 h-3 rounded-full ${
                  index < stepIndex
                    ? "bg-green-500"
                    : index === stepIndex
                      ? "bg-purple-500"
                      : "bg-gray-300"
                }`}
              />
            ))}
          </div>
        </div>

        {legacySaveDetected && (
          <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <AlertCircle className="h-5 w-5 flex-shrink-0 text-amber-500 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-amber-800">
                检测到旧版本存档
              </p>
              <p className="mt-1 text-xs text-amber-700">
                属性系统已升级为按人记录的心动值（0-100
                单轨），旧存档结构不兼容、已自动隔离，需开新档游玩。建议先导出旧存档备份，再开始新游戏。
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => downloadSave()}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  导出旧存档
                </button>
                <button
                  onClick={dismissLegacyNotice}
                  className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100"
                >
                  我知道了
                </button>
              </div>
            </div>
            <button
              onClick={dismissLegacyNotice}
              className="text-amber-400 hover:text-amber-600 text-sm flex-shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {day.error && (
          <div className="mb-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
            <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-700 whitespace-pre-wrap">
                {day.error}
              </p>
            </div>
            <button
              onClick={onClearError}
              className="text-red-400 hover:text-red-600 text-sm flex-shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}

export function DailyFlowLoadingScreen() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <LoaderCircle className="h-8 w-8 text-purple-500 animate-spin" />
    </div>
  );
}

export function DailyFlowConfigGate({
  onBackToDay0,
}: {
  onBackToDay0?: () => void;
}) {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <p className="text-[#5f5566]">配置未完成</p>
        {onBackToDay0 && (
          <button
            onClick={onBackToDay0}
            className="mt-4 flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 font-semibold text-white shadow-lg"
          >
            <ArrowLeft className="h-4 w-4" />
            返回配置
          </button>
        )}
      </div>
    </div>
  );
}
