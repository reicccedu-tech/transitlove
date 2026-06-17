"use client";

import { ChevronRight, Heart, LoaderCircle, Moon, Play, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

type Variant = "primary" | "final" | "narrative" | "summary";

const variantClass: Record<Variant, string> = {
  primary:
    "bg-gradient-to-r from-purple-500 to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed",
  final: "bg-gradient-to-r from-red-500 to-pink-500",
  narrative:
    "bg-gradient-to-r from-purple-500 to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed",
  summary:
    "bg-gradient-to-r from-purple-500 to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed",
};

interface PhaseContinueButtonProps {
  onClick: () => void;
  disabled?: boolean;
  variant?: Variant;
  icon?: "chevron" | "heart" | "moon" | "play" | "sparkles" | "loader";
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
  className?: string;
}

export function PhaseContinueButton({
  onClick,
  disabled,
  variant = "primary",
  icon = "chevron",
  loading,
  loadingLabel,
  children,
  className = "mt-4",
}: PhaseContinueButtonProps) {
  const iconNode =
    loading || icon === "loader" ? (
      <LoaderCircle className="h-5 w-5 animate-spin" />
    ) : icon === "heart" ? (
      <Heart className="h-5 w-5" />
    ) : icon === "moon" ? (
      <Moon className="h-5 w-5" />
    ) : icon === "play" ? (
      <Play className="h-5 w-5" />
    ) : icon === "sparkles" ? (
      <Sparkles className="h-5 w-5" />
    ) : (
      <ChevronRight className="h-5 w-5" />
    );

  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className={`press-feedback w-full flex items-center justify-center gap-2 rounded-xl px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl ${variantClass[variant]} ${className}`}
    >
      {iconNode}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}
