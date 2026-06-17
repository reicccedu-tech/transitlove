import type { ChangeLedger } from "@/core/attributeLedger";
import type { AttrFlags } from "@/core/attributeFlags";
import type { HeartSignalRound } from "@/lib/heartSignal";

export type DayNumber = number;

export type HeartSignalHistoryItem = {
  day: number;
  recipient: string;
  content: string;
  timestamp: string;
};

/**
 * 按人记录的心动值表（A2 单轨化）。
 * key = 男嘉宾规范名（src/lib/characterRegistry.ts 的 maleCast[].name），
 * value = 该对象当前心动值，统一 0-100 单轨。
 */
export type HeartMap = Record<string, number>;

export type DayStats = {
  currentDay: number;
  /** 按人记录的心动值（0-100 单轨，替代旧的 0-10 标量 xAffection）。 */
  heart: HeartMap;
  emotionalEnergy: number;
  xIntel: number;
  audienceAffinity: number;
  trust: number;
  jealousy: number;
  /** 派生字段：当前心动值最高的男嘉宾规范名（由 heart 计算，空表为 ""）。 */
  highestAffectionTarget: string;
};

export type DayPhase =
  | "idle"
  | "daytime-generated"
  | "player-input-complete"
  | "summary-generated";

export type DayNarrative = {
  dailyStory: string;
  taskEvent: {
    title: string;
    type: string;
    scene: string;
    description: string;
    effectPreview: string;
  };
  nightInterviewQuestions: string[];
  statChanges: Partial<DayStats>;
};

export type HeartSignalMessage = {
  recipient: string;
  content: string;
};

export type NightInterviewAnswer = {
  question: string;
  answer: string;
};

/**
 * B2 夜间状态栏（docs/06 §⑤）：采访环节随附的玩家夜间决定。
 * additive 字段，新一天自然缺省；随 DaySave 持久化，刷新不丢。
 * 特权卡持有数量由 B3 特权卡系统负责（未建前 UI 以 0 展示），
 * 此处只记录玩家"是否使用 + 用途"的当晚输入。
 */
export type NightStatus = {
  /** 是否选择使用特权卡（持有数为 0 时恒为 false）。 */
  usePrivilegeCard: boolean;
  /** 想用特权卡做什么（玩家输入，使用时必填）。 */
  privilegeCardPlan: string;
  /** 明日穿搭：预设风格名或玩家自定义描述；空 = 交由节目组依玩家风格代为搭配。 */
  outfit: string;
  /** 「凭直觉替我应答」：true = 采访回答由节目组依玩家状态代为生成（docs/07 例外条款）。 */
  aiProxyAnswers?: boolean;
};

/**
 * B4 Day2 匿名X短信交流（docs/05 Day2 / docs/12）。
 * additive 字段，仅 Day2 产生；随 DaySave 持久化，刷新不丢。
 */
export type AnonymousXChat = {
  /** 第一次约会对象（玩家晨间亲自选定，节目规则禁选自己的X）。 */
  dateTarget: string;
  /** 玩家向"约会对象的前任X"发出的匿名提问（未发送为 ""）。 */
  question: string;
  /** 对方的匿名回复（未收到为 ""）。 */
  reply: string;
};

/**
 * 每日纪要（A6 记忆压缩 · L1）。
 * 随当日总结调用顺带产出（零额外 API 请求），单日 300-500 token，
 * 作为"慢变中段"按时间序列注入次日及之后的提示词，补足跨天连贯性。
 * 只记录"已发生"的软记忆；硬事实（属性/X配对/玩家原话）由程序从存档直注，不经此结构。
 */
export type MemoryDigest = {
  /** 该纪要对应的天（程序回填，AI 不需输出）。 */
  day: number;
  /** 当日关键事件（3-6 条短句）。 */
  keyEvents: string[];
  /** 关系变化（谁与谁靠近/疏远/误会，按人）。 */
  relationChanges: string[];
  /** 悬而未决的线头（留待后续呼应）。 */
  openThreads: string[];
  /** 全体出演者当日情绪基调一句话。 */
  castMood: string;
  /** 当日 X 情报进展的一句话描述。 */
  xIntelDelta: string;
};

export type DaySave = {
  version: 2;
  day: DayNumber;
  phase: DayPhase;
  stats: DayStats;
  narrative: DayNarrative | null;
  heartSignal: HeartSignalMessage;
  heartSignalHistory: HeartSignalHistoryItem[];
  nightInterviewAnswers: NightInterviewAnswer[];
  daySummary: string;
  /** A6 每日纪要（L1 记忆压缩，随 summary 顺带产出，注入后续提示词）。 */
  memoryDigest?: MemoryDigest;
  /** A3 当日属性变化账本（各属性{次数,绝对值累计}），跨调用累计、跨天重置（新档自然为空）。 */
  changeLedger?: ChangeLedger;
  /** A3 结算后派生的只读阈值标志（随存档保存、注入次日提示词、供 UI 读取）。 */
  flags?: AttrFlags;
  /**
   * E1a：当日主线 UI 步骤进度（flowSteps 下标），随存档持久化。
   * 修复"刷新页面当日步骤归零、玩家从晨间重走"的问题；新一天自然缺省为 0。
   */
  uiStepIndex?: number;
  /**
   * B1 二阶段：当晚心动短信收发闭环（发送内容 + 收到的 2-3 条匿名短信 +
   * "X 选择了/未选择您"判定）。随存档持久化；新一天自然缺省。
   */
  heartSignalRound?: HeartSignalRound;
  /** B2 夜间状态栏：特权卡使用决定 + 明日穿搭 + 代答标记。随存档持久化；新一天自然缺省。 */
  nightStatus?: NightStatus;
  /** B4 Day2 专属：约会对象选择 + 匿名X短信交流。随存档持久化；其余天数自然缺省。 */
  anonymousXChat?: AnonymousXChat;
  rawNarrativeResponse?: string;
  rawSummaryResponse?: string;
  error?: string;
  updatedAt: string;
};

export type DayNarrativeAiResponse = DayNarrative;

export type DaySummaryAiResponse = {
  daySummary: string;
  statChanges?: Partial<DayStats>;
  /** A6：随总结顺带产出的每日纪要（不含 day，由程序回填）。 */
  memoryDigest?: Omit<MemoryDigest, "day">;
};
