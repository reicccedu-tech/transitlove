"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import {
  Mail,
  BarChart3,
  Eye,
  MessageSquare,
  LayoutList,
  UserSearch,
} from "lucide-react";

export type ModuleKey =
  | "messages"
  | "stats"
  | "observation"
  | "danmaku"
  | "forum"
  | "xperspective";

interface ActionDef {
  key: ModuleKey;
  label: string;
  icon: ComponentType<{ className?: string }>;
  group: "view" | "generate";
}

/** 六按钮分两组：查看类（不消耗 API）/ 生成类（点击触发生成、消耗玩家 API）。
 *  结构性图标一律 SVG（Lucide），禁用 emoji 充当功能图标（docs/08 §4）。 */
const VIEW_ACTIONS: ActionDef[] = [
  { key: "messages", label: "短信", icon: Mail, group: "view" },
  { key: "stats", label: "数据面板", icon: BarChart3, group: "view" },
];

const GENERATE_ACTIONS: ActionDef[] = [
  { key: "observation", label: "观察室", icon: Eye, group: "generate" },
  { key: "danmaku", label: "弹幕", icon: MessageSquare, group: "generate" },
  { key: "forum", label: "论坛", icon: LayoutList, group: "generate" },
  { key: "xperspective", label: "X视角", icon: UserSearch, group: "generate" },
];

interface BottomActionBarProps {
  /** 当前激活（已打开抽屉）的模块 */
  activeModule?: ModuleKey | null;
  /** 各模块的未读/新内容徽标：true=圆点，number=数字徽标 */
  badges?: Partial<Record<ModuleKey, number | boolean>>;
  /** 正在生成内容的模块（显示脉冲 + 禁用重复点击） */
  generatingModule?: ModuleKey | null;
  /** 点击模块按钮 */
  onSelect: (key: ModuleKey) => void;
  /** 关闭"长文阅读时上滑收起"行为（默认开启） */
  disableAutoHide?: boolean;
}

function Badge({ value }: { value: number | boolean }) {
  if (!value) return null;
  if (value === true) return <span className="action-badge" aria-hidden="true" />;
  return (
    <span className="action-badge action-badge--count" aria-hidden="true">
      {value > 99 ? "99+" : value}
    </span>
  );
}

function ActionButton({
  def,
  active,
  generating,
  badge,
  onSelect,
}: {
  def: ActionDef;
  active: boolean;
  generating: boolean;
  badge?: number | boolean;
  onSelect: (key: ModuleKey) => void;
}) {
  const Icon = def.icon;
  const isGenerate = def.group === "generate";
  const unread =
    typeof badge === "number" ? badge > 0 : Boolean(badge);
  return (
    <button
      type="button"
      onClick={() => onSelect(def.key)}
      disabled={generating}
      aria-pressed={active}
      aria-label={
        isGenerate ? `${def.label}（点击生成新内容）` : def.label
      }
      title={
        isGenerate ? "点击生成新内容 · 节目素材整理中…" : undefined
      }
      className={[
        "action-btn",
        "press-feedback",
        isGenerate ? "action-btn--generate" : "action-btn--view",
        active ? "is-active" : "",
        generating ? "is-generating" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="action-btn__icon">
        <Icon className="h-5 w-5" />
      </span>
      <span>{def.label}</span>
      {unread && <Badge value={badge ?? false} />}
    </button>
  );
}

/**
 * 底部功能按钮区（核心交互，docs/08 §4）。
 * 独立组件：通过 onSelect 通知上层打开对应模块（一般搭配 BottomSheet）。
 * 本批为 C2 第一阶段（独立可编译），待 #3 的 C1/E1a hooks 就绪后接入 DailyFlow。
 */
export function BottomActionBar({
  activeModule,
  badges = {},
  generatingModule,
  onSelect,
  disableAutoHide,
}: BottomActionBarProps) {
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);

  // 长文阅读上滑收起：向下滚动收起、向上/触顶/触底浮现（§4 / §7.4）
  useEffect(() => {
    if (disableAutoHide) {
      setHidden(false);
      return;
    }
    lastScrollY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      const atBottom =
        window.innerHeight + y >=
        document.documentElement.scrollHeight - 24;
      if (y < 80 || atBottom || delta < -6) {
        setHidden(false);
      } else if (delta > 6) {
        setHidden(true);
      }
      lastScrollY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [disableAutoHide]);

  const renderGroup = (defs: ActionDef[]) => (
    <div className="action-bar__group">
      {defs.map((def) => (
        <ActionButton
          key={def.key}
          def={def}
          active={activeModule === def.key}
          generating={generatingModule === def.key}
          badge={badges[def.key]}
          onSelect={onSelect}
        />
      ))}
    </div>
  );

  return (
    <nav
      className={`action-bar ${hidden ? "is-hidden" : ""}`}
      aria-label="功能模块"
    >
      <div className="action-bar__inner">
        {renderGroup(VIEW_ACTIONS)}
        {renderGroup(GENERATE_ACTIONS)}
      </div>
    </nav>
  );
}
