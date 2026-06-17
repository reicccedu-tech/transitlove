"use client";

import { useState } from "react";
import { Heart, Lock, Unlock, Sparkles } from "lucide-react";
import { XSystemState, loadXSystemState, isPlayerX } from "@/core/XSystem";
import { AttributeUpdater } from "@/core/AttributeUpdater";
interface XRevealPanelProps {
  day: number;
  onComplete: () => void;
}
interface RevealStep {
  step: number;
  title: string;
  content: string;
}
export function XRevealPanel({ day, onComplete }: XRevealPanelProps) {
  const [state] = useState<XSystemState>(() => loadXSystemState());
  const [currentStep, setCurrentStep] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [playerXName, setPlayerXName] = useState<string | null>(null);
  const revealSteps: RevealStep[] = [
    {
      step: 1,
      title: "X公开日",
      content:
        "今天是《换乘恋爱》最令人期待的日子——X公开日。所有出演者的前任关系即将揭晓。",
    },
    {
      step: 2,
      title: "紧张的氛围",
      content:
        "小屋内的空气仿佛凝固了。每个人的表情都带着紧张和期待，不知道接下来会发生什么。",
    },
    {
      step: 3,
      title: "X身份揭晓",
      content: "节目组开始依次公布每位出演者的X身份...",
    },
  ];
  const handleReveal = () => {
    const xForPlayer = state.xRelationships.find((r) => r.isPlayerX);
    if (xForPlayer) {
      setPlayerXName(xForPlayer.person);
    }
    setIsRevealed(true);
    const attributeUpdater = new AttributeUpdater();
    attributeUpdater.updateDayStats(day, {
      xIntel: 100,
      trust: state.xRelationships.length * 15,
      emotionalEnergy: 40,
    });
  };
  const handleNextStep = () => {
    if (currentStep < revealSteps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleReveal();
    }
  };
  const handleComplete = () => {
    onComplete();
  };
  return (
    <section
      data-scene={isRevealed ? "night" : undefined}
      className="glass-panel reveal-stage anim-fade-in-up rounded-xl p-6"
    >
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 mb-4">
          {isRevealed ? (
            <Unlock className="h-8 w-8 text-white anim-scale-in" />
          ) : (
            <Lock className="h-8 w-8 text-white" />
          )}
        </div>
        <h2
          className={`text-2xl font-bold mb-2 ${isRevealed ? "text-[color:var(--night-text-primary)]" : "text-[color:var(--color-text-primary)]"}`}
        >
          {isRevealed ? "X身份已公开" : "X公开日"}
        </h2>
        <p
          className={
            isRevealed
              ? "text-[color:var(--night-text-secondary)]"
              : "text-[color:var(--color-text-secondary)]"
          }
        >
          Day{day}
        </p>
      </div>

      {!isRevealed ? (
        <div className="space-y-4">
          {/* 每个阶段重新挂载触发逐拍入场（key 绑定 currentStep） */}
          <div
            key={currentStep}
            className="anim-fade-in-up rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-[#5f5566]">
                第 {revealSteps[currentStep].step} / {revealSteps.length} 阶段
              </span>
            </div>
            <h3 className="text-lg font-semibold text-[#312938] mb-2">
              {revealSteps[currentStep].title}
            </h3>
            <p className="text-sm text-[#4c4252]">
              {revealSteps[currentStep].content}
            </p>
          </div>

          <button
            onClick={handleNextStep}
            className="press-feedback primary-button w-full flex items-center justify-center gap-2 rounded-xl px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl"
          >
            {currentStep < revealSteps.length - 1 ? <>继续</> : <>揭晓X身份</>}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 三拍延迟揭示编排：暖光揭示 → 关系列表 → 属性变化（§7.6 / §十二，暖调非红黑警报） */}
          <div className="reveal-card-night anim-reveal-chosen p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="h-5 w-5 text-[color:var(--pink-300)]" />
              <span className="font-semibold text-[color:var(--night-text-secondary)]">
                你的X身份
              </span>
            </div>
            <p className="text-lg font-bold text-[color:var(--night-text-primary)]">
              {playerXName ? (
                <span className="text-[color:var(--pink-300)]">
                  {playerXName}
                </span>
              ) : (
                "未知"
              )}
            </p>
            <p className="text-sm text-[color:var(--night-text-secondary)] mt-2">
              你们曾有过一段难忘的恋情，现在在《换乘恋爱》的舞台上再次相遇。
            </p>
          </div>

          <div
            className="reveal-card-night anim-fade-in-up p-4"
            style={{ animationDelay: "200ms" }}
          >
            <div className="flex items-center gap-2 mb-3">
              <Heart className="h-5 w-5 text-[color:var(--purple-200)]" />
              <span className="font-semibold text-[color:var(--purple-200)]">
                所有X关系
              </span>
            </div>
            <div className="space-y-2">
              {state.xRelationships.map((relation, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-lg"
                  style={{ background: "rgba(255,255,255,0.06)" }}
                >
                  <span className="font-medium text-[color:var(--night-text-primary)]">
                    {relation.person}
                  </span>
                  <span
                    className={`text-sm ${isPlayerX(relation.person) ? "text-[color:var(--pink-300)] font-semibold" : "text-[color:var(--night-text-secondary)]"}`}
                  >
                    X: {relation.xName}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            className="reveal-card-night anim-fade-in-up p-4"
            style={{ animationDelay: "400ms" }}
          >
            <h4 className="font-semibold text-[color:var(--purple-200)] mb-2">
              属性变化
            </h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[color:var(--night-text-secondary)]">
                  X情报值
                </span>
                <span className="font-semibold text-[color:var(--mint-300)]">
                  +100
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--night-text-secondary)]">
                  信任值
                </span>
                <span className="font-semibold text-[color:var(--mint-300)]">
                  +{state.xRelationships.length * 15}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--night-text-secondary)]">
                  脆弱度
                </span>
                <span className="font-semibold text-[color:var(--champagne-300)]">
                  +60
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[color:var(--night-text-secondary)]">
                  情感能量
                </span>
                <span className="font-semibold text-[color:var(--champagne-300)]">
                  -40
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={handleComplete}
            className="press-feedback primary-button w-full flex items-center justify-center gap-2 rounded-xl px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl anim-fade-in-up"
            style={{ animationDelay: "560ms" }}
          >
            继续节目
          </button>
        </div>
      )}
    </section>
  );
}
