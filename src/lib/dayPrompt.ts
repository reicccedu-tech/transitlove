import { DaySave, MemoryDigest } from "@/types/dayTypes";
import { GameSave, MALE_CAST } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import {
  getDaySchedule,
  buildSchedulePrompt,
  isForcedEncounterDay,
} from "@/core/ProgramSchedule";
import { getCluesByDay } from "@/core/XSystem";
import { getHotPosts, buildNicknamePoolPrompt } from "@/lib/forumStorage";
import { collectPriorDigests, loadDaySave } from "@/lib/storage";
import { flagsToPromptText } from "@/core/attributeFlags";
import {
  PRIVILEGE_CARD_EFFECTS,
  getCardUsedOnDay,
  getCardsObtainedOnDay,
} from "@/core/PrivilegeCards";

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

export const AI_INTERVENTION_RATE = 0.2; // 0.0~1.0 控制抢话概率

const AI_INTERVENTION_POOL = [
  "某位男嘉宾忽然接过话头，用一句短句打破沉默，但不要求你立刻表态。",
  "某位女嘉宾用一个眼神或小动作改变餐桌气氛，让你注意到关系里的暗流。",
  "X在旁边短暂插入一句克制的话，点到即止，不透露X身份。",
  "节目组临时补充一个轻微安排，让当前互动自然转入下一段。",
  "另一位出演者半开玩笑地打断两人的对话，制造一点暧昧或尴尬。",
  "有人递来杯子、拉开椅子或停顿回望，用动作替代长篇解释。",
];

function buildAiInterventionInstruction(): string {
  if (Math.random() < AI_INTERVENTION_RATE) {
    const hint =
      AI_INTERVENTION_POOL[
        Math.floor(Math.random() * AI_INTERVENTION_POOL.length)
      ];

    return [
      "本次正文触发轻量抢话机制：请在dailyStory或taskEvent.description中自然插入1条角色主动短台词或动作。",
      `抢话参考：${hint}`,
      "抢话必须短、克制、贴合当下场景，只增强互动感，不打断主线节奏。",
      "抢话只能来自除玩家以外的角色或节目组；不得替玩家说话、表态、选择、发送短信或回答采访。",
      "如果抢话会影响重大决定，必须停在氛围和反应层面，把决定权留给玩家。",
    ].join("\n");
  }

  return [
    "本次正文不强制抢话，但日常剧情仍应有自然的来回感，不要写成单方面独白。",
    "角色可以用简短台词、停顿、眼神、递物、靠近或退开等小动作参与互动，但不得替玩家做重大决定。",
  ].join("\n");
}

const RANDOM_EVENT_POOL = {
  dailyEvents: [
    {
      id: "event_001",
      type: "日常互动",
      scene: "厨房",
      description: "玩家与角色一起做早餐，角色调侃玩家",
      effect: "affection +1~3, emotional_energy +2~4",
      trigger: "上午",
    },
    {
      id: "event_002",
      type: "日常互动",
      scene: "客厅",
      description: "角色主动与玩家聊天，谈论兴趣爱好",
      effect: "affection +2~4, emotional_energy +1~3",
      trigger: "下午",
    },
    {
      id: "event_003",
      type: "日常互动",
      scene: "花园",
      description: "偶遇角色散步，产生小误会",
      effect: "affection -1~2, emotional_energy +0~2",
      trigger: "傍晚",
    },
    {
      id: "event_004",
      type: "日常互动",
      scene: "阳台",
      description: "角色邀请玩家一起看风景聊天",
      effect: "affection +1~3, emotional_energy +1~2",
      trigger: "下午",
    },
    {
      id: "event_005",
      type: "日常互动",
      scene: "健身房",
      description: "角色与玩家一起运动，产生肢体接触",
      effect: "affection +2~4, emotional_energy +2~4",
      trigger: "上午",
    },
  ],
  dateEvents: [
    {
      id: "date_001",
      type: "约会",
      scene: "海边",
      description: "角色牵手散步，夕阳映照",
      effect: "affection +3~5, emotional_energy +3~5",
      trigger: "主动约会",
    },
    {
      id: "date_002",
      type: "约会",
      scene: "夜市",
      description: "玩游戏摊位互动，角色偷偷给玩家奖励",
      effect: "affection +2~4, emotional_energy +2~3",
      trigger: "主动约会",
    },
    {
      id: "date_003",
      type: "约会",
      scene: "陶艺课",
      description: "玩家与角色一起制作陶艺，角色展示小心机",
      effect: "affection +2~5, emotional_energy +1~4",
      trigger: "主动约会",
    },
    {
      id: "date_004",
      type: "约会",
      scene: "咖啡馆",
      description: "安静的午后咖啡时光，深入聊天",
      effect: "affection +2~4, emotional_energy +1~3",
      trigger: "主动约会",
    },
    {
      id: "date_005",
      type: "约会",
      scene: "电影院",
      description: "看浪漫电影，气氛微妙",
      effect: "affection +2~4, emotional_energy +2~4",
      trigger: "主动约会",
    },
  ],
  conflictEvents: [
    {
      id: "conflict_001",
      type: "修罗场",
      scene: "厨房偶遇",
      description: "两位角色同时靠近玩家，产生尴尬",
      effect: "affection -2~3, jealousy +5~10",
      trigger: "affection_min 50, jealousy_threshold 60",
    },
    {
      id: "conflict_002",
      type: "修罗场",
      scene: "误会短信",
      description: "玩家收到两条内容矛盾的短信，引发误会",
      effect: "affection -1~3, emotional_energy +0~2",
      trigger: "短信",
    },
    {
      id: "conflict_003",
      type: "修罗场",
      scene: "真心话游戏",
      description: "游戏中被追问敏感话题，气氛紧张",
      effect: "affection -1~4, emotional_energy -2~2",
      trigger: "夜间游戏",
    },
    {
      id: "conflict_004",
      type: "误会",
      scene: "走廊撞见",
      description: "玩家撞见角色与其他人亲密互动，产生误会",
      effect: "affection -2~5, trust -3~6",
      trigger: "affection > 40",
    },
  ],
  xEvents: [
    {
      id: "x_event_001",
      type: "X事件",
      scene: "旧照片",
      description: "X送来旧照片，引发回忆",
      effect: "affection +1~3, emotional_energy +1~3",
      trigger: "x_identity true",
    },
    {
      id: "x_event_002",
      type: "X事件",
      scene: "旧礼物",
      description: "发现X遗留礼物",
      effect: "affection +0~2, emotional_energy +1~2",
      trigger: "x_identity true",
    },
    {
      id: "x_event_003",
      type: "X事件",
      scene: "熟悉的动作",
      description: "X做出只有两人知道的习惯性动作，触动回忆",
      effect: "affection +1~4, xIntel +1~2",
      trigger: "x_identity true",
    },
    {
      id: "x_event_004",
      type: "X事件",
      scene: "共同回忆",
      description: "提到过去一起去过的地方或做过的事",
      effect: "affection +1~3, emotional_energy +1~3",
      trigger: "x_identity true",
    },
  ],
  highlightEvents: [
    {
      id: "highlight_001",
      type: "爆点事件",
      scene: "醉酒夜谈",
      description: "角色醉酒吐真心话",
      effect: "affection +2~6, emotional_energy +3~6",
      trigger: "夜晚",
    },
    {
      id: "highlight_002",
      type: "爆点事件",
      scene: "天台暴雨",
      description: "突然暴雨，角色拉玩家一起躲雨，发生亲密互动",
      effect: "affection +3~7, emotional_energy +2~5",
      trigger: "傍晚",
    },
    {
      id: "highlight_003",
      type: "爆点事件",
      scene: "深夜谈心",
      description: "两人在阳台深夜聊天，气氛暧昧",
      effect: "affection +2~5, trust +2~4",
      trigger: "深夜",
    },
  ],
};

/**
 * A5 信息分阶段公开·总则（与具体天数无关 → 进稳定前缀，保证缓存前缀字节不变）。
 */
const INFO_DISCLOSURE_GENERAL = [
  "信息分阶段公开总则（务必遵守，避免提前泄露设定）：",
  "- Day1-7：出演者之间只知道彼此的姓名、MBTI、兴趣爱好；不得提及年龄、职业、居住地等深度个人信息。",
  "- Day8 起：解锁年龄、职业等个人信息，可在剧情中自然出现。",
  "- Day14 前：严禁公开或暗示任何人的 X（前任）真实身份与配对关系，只能有非上帝视角的克制线索。",
  "- Day14 起：X 关系已由节目组公开，可自然提及。",
  "- Day19 起：节目组进一步披露更多 X 相关信息，可更直接展开多角关系。",
].join("\n");

/** A5 信息分阶段公开·当日适用（随 currentDay 变化 → 进动态尾段）。 */
function buildInfoDisclosureForDay(currentDay: number): string {
  if (currentDay <= 7) {
    return "【今日信息可见范围】仅姓名 + MBTI + 兴趣；禁止出现年龄/职业/X身份。";
  }
  if (currentDay < 14) {
    return "【今日信息可见范围】姓名/MBTI/兴趣 + 年龄/职业已解锁；X身份仍未公开，禁止泄露。";
  }
  if (currentDay < 19) {
    return "【今日信息可见范围】个人信息全部可见；X关系已公开，可自然提及。";
  }
  return "【今日信息可见范围】个人信息全部可见；X关系已公开，且节目组已进一步披露更多X信息，可更直接展开。";
}

/**
 * B6 强制撞见指令（动态尾段，仅空闲撞见日注入）。
 * 要求当日自然发生玩家与心动对象/X 的尴尬撞见，走失温情绪、明显消耗情感能量，
 * 保持节目内沉浸口径、正文≥1000字。
 */
function buildEncounterInstruction(currentDay: number): string {
  if (!isForcedEncounterDay(currentDay)) return "";
  return [
    "【今日强制撞见】今天必须自然发生一次玩家与心动对象（或其前任 X）的尴尬撞见：",
    "- 场景克制写实：在公共空间（厨房/走廊/客厅/院子/洗漱间）不期而遇某段亲密或暧昧画面，玩家被动目击；",
    "- 情绪走向失温：写出玩家瞬间的僵硬、退缩、强撑镇定与事后余波，避免狗血对骂与互撕；",
    "- 这是节目录制中的真实偶遇，严禁解释为剧本/安排/系统，保持沉浸；",
    "- 该撞见会明显消耗玩家的情感能量（节目数据口径），请在 effectPreview 与 statChanges.emotionalEnergy 中体现能量下降；",
    "- 撞见正文不少于1000字，作为当日 taskEvent.description 或 dailyStory 的核心张力点。",
  ].join("\n");
}

/**
 * B2 昨日夜间状态栏回注（docs/06 提示词内容第 8 项「昨日穿搭选择」，动态尾段）。
 * 读取前一日存档的 nightStatus，把穿搭与特权卡决定带进当日剧情。
 */
function buildPrevNightStatusInstruction(currentDay: number): string {
  if (currentDay <= 1) return "";
  const prevDay = currentDay - 1;
  const prev = loadDaySave(prevDay);
  const night = prev?.nightStatus;

  const lines: string[] = [];

  if (night) {
    lines.push(
      night.outfit
        ? `- 明日穿搭选择：「${night.outfit}」——今天剧情中玩家的穿着必须体现该选择，并允许其他出演者自然注意到（观众缘可随穿搭表现微幅波动）。`
        : "- 明日穿搭：玩家未指定，由造型组沿用其日常风格，不必特意强调。",
    );
  }

  // B3：昨晚消耗的特权卡 → 今日剧情必须落实卡面效果
  const usedCard = getCardUsedOnDay(prevDay);
  if (usedCard) {
    lines.push(
      `- 特权卡使用：玩家昨晚使用了「${usedCard.type}」（${PRIVILEGE_CARD_EFFECTS[usedCard.type]}），声明用途——「${usedCard.usePlan ?? ""}」。今天剧情必须以节目组口径落实该特权（在卡面效果允许范围内），不得无视。`,
    );
  } else if (night?.usePrivilegeCard && night.privilegeCardPlan.trim()) {
    lines.push(
      `- 特权卡使用：玩家昨晚向节目组申请使用特权卡，用途——「${night.privilegeCardPlan.trim()}」。今天剧情须以节目组口径自然落实该特权（合理范围内），不得无视。`,
    );
  }

  // B3：昨晚新获得的特权卡 → 今日晨间由 PD/换乘信箱口径告知玩家
  const granted = getCardsObtainedOnDay(prevDay);
  if (granted.length > 0) {
    const desc = granted
      .map((c) => `「${c.type}」（${PRIVILEGE_CARD_EFFECTS[c.type]}）`)
      .join("、");
    lines.push(
      `- 特权卡发放：节目组判定玩家完成了昨日随机任务，发放特权卡 ${desc}。请在今日晨间剧情中以 PD/换乘信箱口径自然告知玩家获得了这张卡（一句即可，不展开）。`,
    );
  }

  if (lines.length === 0) return "";
  return ["【昨晚采访环节玩家的夜间决定】", ...lines].join("\n");
}

/**
 * B2 当晚夜间状态栏注入（总结提示词动态尾段）。
 * 覆盖三类玩家输入：代答标记 / 特权卡使用 / 明日穿搭。
 */
function buildNightStatusForSummary(day: DaySave): string {
  const night = day.nightStatus;
  if (!night) return "";

  const lines: string[] = ["【今晚夜间状态栏 · 玩家的决定】"];
  if (night.aiProxyAnswers) {
    lines.push(
      "- 采访回答：玩家选择了「凭直觉替我应答」——请由节目组依当天剧情、短信内容与属性状态代为生成贴合玩家口吻的采访回答并写入总结（这是规则允许的例外），不要把空回答当作玩家沉默或拒答。",
    );
  }
  if (night.usePrivilegeCard && night.privilegeCardPlan.trim()) {
    lines.push(
      `- 特权卡：玩家决定使用特权卡，用途——「${night.privilegeCardPlan.trim()}」。总结中以节目组口径体现受理（如 PD 点头记下），具体效果留待明日剧情兑现。`,
    );
  }
  if (night.outfit) {
    lines.push(
      `- 明日穿搭：玩家选定「${night.outfit}」，可在收尾处轻一笔带过期待感，不展开。`,
    );
  }
  return lines.length > 1 ? lines.join("\n") : "";
}

/** A6：把过往每日纪要渲染为"慢变中段"文本（append-only，时间升序）。 */
function digestsToPromptText(digests: MemoryDigest[]): string {
  if (digests.length === 0) return "";
  return digests
    .map((d) =>
      [
        `── Day${d.day} 纪要 ──`,
        `关键事件：${d.keyEvents?.join("；") || "（无）"}`,
        `关系变化：${d.relationChanges?.join("；") || "（无）"}`,
        `未决线头：${d.openThreads?.join("；") || "（无）"}`,
        `全体情绪：${d.castMood || "（无）"}`,
        `X情报进展：${d.xIntelDelta || "（无）"}`,
      ].join("\n"),
    )
    .join("\n\n");
}

/**
 * A6 上下文三段式 · 稳定前缀（剧情生成）。
 * 与天数/玩家/随机均无关 → 字节级不变，最大化前缀缓存命中。
 * 抢话随机指令、当日 schedule/stats/玩家输入一律下沉到动态尾段。
 */
const STABLE_NARRATIVE_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的单日循环剧情生成器。",
  "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
  "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  "涉及任何机制/规则/数值/进度时，一律用节目内口径表达（节目组、导演/PD、心动信箱、节目规则、观察室、换乘别墅等），严禁暴露幕后或技术概念。",
  buildCharacterWhitelistPrompt(),
  "必须遵守优先级：docs/07_AI行为约束.md > docs/02_核心规则.md > docs/15_角色成长系统.md > docs/03_角色库_v2.md > docs/04_属性系统.md > docs/06_剧情生成规则.md > docs/10_随机内容库_v2.md。",
  "必须使用第二人称“你”指向玩家。",
  "只能扮演除玩家以外的角色；禁止替玩家做关键决定（发短信的收件人与内容、回答采访问题、选择约会对象、最终告白选择）。允许替玩家写日常对白（打招呼、简短回应、感叹、情绪反应、寒暄），让玩家在小屋生活中有正常存在感，避免变成沉默的旁观者。",
  "可以推动普通对话、环境、NPC反应、男嘉宾/女嘉宾互动和节目组安排，但关键玩家行为必须停下来由玩家输入。",
  "心动短信必须由玩家亲自选择收件人并手写内容；你只能铺垫短信前的氛围，不能代写、暗示固定对象或替玩家发送。",
  "夜间采访问题可以由你提出，但采访回答必须由玩家输入；你不能代替玩家回答、总结玩家未表达过的立场。",
  "日常剧情不要写成独角戏；允许角色偶尔主动插入一句简短台词、一个动作或一次轻微打断，让互动更像真实小屋生活。",
  "角色抢话只能增强暧昧、紧张、克制、误会或观察感，不能强行推进关系、决定约会对象、改变玩家短信或采访内容。",
  "抢话频率必须克制，保持故事自然流畅，不要让每段都有人打断。",
  "角色行为必须根据当前属性判定：对其心动值高但trust低时角色可以靠近但仍保留防备；trust高时角色更愿意说真话；jealousy高时更容易触发冷淡、试探、误会；emotionalEnergy低时角色互动更克制或回避。心动值按人记录(0-100)，statChanges.heart 的键必须是男嘉宾白名单中的规范名。",
  "事件生成必须遵循随机事件池规则：日常剧情必须从dailyEvents参考；任务/约会事件必须从dateEvents或dailyEvents参考；误会、修罗场只能从conflictEvents参考；X回忆或线索只能从xEvents参考；爆点事件只能从highlightEvents参考。",
  "必须根据当日节目安排控制事件类型、X线索强度、修罗场概率、约会强度和采访重点。",
  "禁止创造事件池外的类型和场景。如果生成了事件池外的内容，必须自行改写回事件池允许范围。",
  "根据角色库和成长系统判定角色行为，保持独立人格，不要让所有角色围绕玩家转。",
  "日常剧情正文不低于1000字；任务/约会事件描述不少于500字。不要灌水，用场景、对白、停顿、环境与微反应推进。",
  "玩家填写的个人描述（外貌关键词、性格标签、兴趣爱好）可以在剧情中做自然文学化扩写，例如玩家填写‘喜欢散步’可扩写为‘你习惯晚饭后在汉江边散步，吹着晚风，看江面上零零星星的灯火’。扩写必须基于玩家填写的关键词合理延伸，不得编造玩家未填写的特征或喜好，且不得在关键选择、心动短信内容、采访回答中替玩家扩写。",
  INFO_DISCLOSURE_GENERAL,
  "可参考随机内容库2.0事件池（固定）：",
  JSON.stringify(RANDOM_EVENT_POOL),
  "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
].join("\n");

/** A6 上下文三段式 · 稳定前缀（当日总结）。字节级不变。 */
const STABLE_SUMMARY_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的当日总结生成器。",
  "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
  "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  "涉及任何机制/规则/进度，一律用节目内口径表达，严禁暴露幕后或技术概念。",
  buildCharacterWhitelistPrompt(),
  "必须使用第二人称“你”。",
  "必须使用玩家亲自填写的心动短信和夜间采访回答。",
  "禁止替玩家追加没写过的短信、采访回答、决定或立场。",
  "可以写角色对当天事件的非上帝视角反应和夜间氛围，但不能泄露未公开X身份。",
  "总结正文不低于1000字，包含情绪余波、短信发送后的克制反馈、采访室收尾、当日属性变化解释。不要灌水。",
  "同时必须顺带产出当日 memoryDigest（结构化要点），只记录已发生的事，禁止推测或杜撰未发生内容。",
  INFO_DISCLOSURE_GENERAL,
  "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
].join("\n");

export function buildDay1NarrativeMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  const selectedX = MALE_CAST.find(
    (cast) => cast.name === game.ex.selectedMaleCast,
  );

  const currentDay = day.stats.currentDay;
  const daySchedule = getDaySchedule(currentDay);
  const schedulePrompt = daySchedule ? buildSchedulePrompt(daySchedule) : "";
  const xClues = getCluesByDay(currentDay);
  const forumPosts = getHotPosts(3);
  const aiInterventionInstruction = buildAiInterventionInstruction();
  const flagsText = day.flags ? flagsToPromptText(day.flags) : "";
  const flagsInstruction = flagsText
    ? `节目数据派生状态（请据此调整角色态度与剧情张力，以节目数据口径自然体现，禁止出现幕后词）：${flagsText}`
    : "";
  const digestText = digestsToPromptText(collectPriorDigests(currentDay));

  const messages: ChatMessage[] = [
    // 段一：稳定前缀（字节级不变，命中前缀缓存）
    { role: "system", content: STABLE_NARRATIVE_PREFIX },
  ];

  // 段二：慢变中段——过往每日纪要序列（append-only）
  if (digestText) {
    messages.push({
      role: "system",
      content: [
        "【过往每日纪要 · 按时间顺序，仅供延续连贯性参考】",
        "以下是 Day1 起逐日的剧情纪要，用于保持人物关系与未决线头的连续性；",
        "不得改写或否定其中已发生的事实，只可在其基础上自然推进。",
        "",
        digestText,
      ].join("\n"),
    });
  }

  // 段三：动态尾段——当日 schedule / 派生状态 / 随机抢话 / stats / 玩家输入
  messages.push({
    role: "user",
    content: [
      `【当前是 Day${currentDay}】只允许生成 Day${currentDay} 的内容，不生成其他天数，不生成论坛、观察室、后日谈、最终告白，不推进到下一天。`,
      buildInfoDisclosureForDay(currentDay),
      "",
      schedulePrompt,
      "",
      buildEncounterInstruction(currentDay),
      buildPrevNightStatusInstruction(currentDay),
      flagsInstruction,
      aiInterventionInstruction,
      "",
      `请生成Day${currentDay}白天到晚间短信前的单日循环内容。`,
      "",
      "输出JSON结构：",
      JSON.stringify(
        {
          dailyStory: `Day${currentDay}日常剧情正文，第二人称，不低于1000字，包含当日节目安排、其他出演者存在感、与X或其他人普通互动；可自然出现一次角色短台词或动作抢话，但不替玩家行动。`,
          taskEvent: {
            title: "事件标题",
            type: "日常互动/约会/节目任务/修罗场/X事件",
            scene: "事件地点",
            description:
              "事件剧情，不少于500字，参考随机内容库2.0，符合角色库和成长系统；可自然出现角色简短插话或动作，但不替玩家做关键决定。",
            effectPreview:
              "本事件可能影响的属性方向，例如对某男嘉宾心动值+1、情感能量+2、X情报值+0或+1、观众缘微幅波动。",
          },
          nightInterviewQuestions: [
            "夜间采访问题1",
            "夜间采访问题2",
            "夜间采访问题3",
          ],
          statChanges: {
            heart: { "男嘉宾规范名(必须来自白名单)": 0 },
            emotionalEnergy: 0,
            xIntel: 0,
            audienceAffinity: 0,
            trust: 0,
            jealousy: 0,
          },
        },
        null,
        2,
      ),
      "",
      "X线索历史：",
      JSON.stringify(xClues),
      "",
      "历史短信记录：",
      JSON.stringify(day.heartSignalHistory),
      "",
      `当前Day${currentDay}状态（硬事实，含按人心动值，请以此为准）：`,
      JSON.stringify(day.stats, null, 2),
      "",
      "论坛热门帖子：",
      JSON.stringify(forumPosts),
      "",
      "女嘉宾信息（共5位，与你共同出演的素人出演者）：",
      JSON.stringify(game.selectedFemaleCast, null, 2),
      "",
      "玩家开场配置：",
      JSON.stringify(
        {
          player: game.player,
          ex: game.ex,
          selectedXPersonality: selectedX ?? null,
          breakupStory: game.breakupStory,
          unsentLetter: game.unsentLetter,
          xIntroLetterMaterial: game.xIntroLetterMaterial,
          preMeetingInterview: game.preMeetingInterview,
        },
        null,
        2,
      ),
      "",
      "硬性限制：",
      "- 不生成心动短信正文，短信必须由玩家稍后输入。",
      "- 不生成夜间采访回答，回答必须由玩家稍后输入。",
      "- 不生成观察室、论坛、弹幕、后日谈。",
      "- 不推进到下一天。",
    ].join("\n"),
  });

  return messages;
}

export function buildDay1SummaryMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  const selectedX = MALE_CAST.find(
    (cast) => cast.name === game.ex.selectedMaleCast,
  );

  const currentDay = day.stats.currentDay;
  const xClues = getCluesByDay(currentDay);
  const forumPosts = getHotPosts(3);
  const digestText = digestsToPromptText(collectPriorDigests(currentDay));

  const messages: ChatMessage[] = [
    { role: "system", content: STABLE_SUMMARY_PREFIX },
  ];

  if (digestText) {
    messages.push({
      role: "system",
      content: [
        "【过往每日纪要 · 按时间顺序，仅供延续连贯性参考，不可改写已发生事实】",
        "",
        digestText,
      ].join("\n"),
    });
  }

  messages.push({
    role: "user",
    content: [
      `【当前是 Day${currentDay}】只总结 Day${currentDay}，不生成其他天数，不生成论坛、观察室、后日谈、最终告白。`,
      buildInfoDisclosureForDay(currentDay),
      buildNightStatusForSummary(day),
      "",
      "输出JSON结构：",
      JSON.stringify(
        {
          daySummary: `Day${currentDay}当日总结正文，第二人称，不低于1000字`,
          statChanges: {
            heart: { "男嘉宾规范名(必须来自白名单)": 0 },
            emotionalEnergy: 0,
            xIntel: 0,
            audienceAffinity: 0,
            trust: 0,
            jealousy: 0,
          },
          memoryDigest: {
            keyEvents: ["当日关键事件（3-6条短句，只记已发生）"],
            relationChanges: ["关系变化，按人，如：你与XX更靠近/XX与YY起误会"],
            openThreads: ["悬而未决、留待后续呼应的线头"],
            castMood: "全体出演者当日情绪基调，一句话",
            xIntelDelta: "当日X情报进展，一句话（无则写：无新进展）",
          },
        },
        null,
        2,
      ),
      "",
      "X线索历史：",
      JSON.stringify(xClues),
      "",
      "论坛热门帖子：",
      JSON.stringify(forumPosts),
      "",
      "历史短信记录：",
      JSON.stringify(day.heartSignalHistory),
      "",
      "玩家与X配置：",
      JSON.stringify(
        {
          player: game.player,
          ex: game.ex,
          selectedXPersonality: selectedX ?? null,
        },
        null,
        2,
      ),
      "",
      `Day${currentDay}状态与剧情（硬事实，以此为准）：`,
      JSON.stringify(
        {
          stats: day.stats,
          narrative: day.narrative,
          heartSignal: day.heartSignal,
          nightInterviewAnswers: day.nightInterviewAnswers,
          nightStatus: day.nightStatus ?? null,
        },
        null,
        2,
      ),
      "",
      "硬性限制：",
      "- 不开启下一天。",
      "- 不生成论坛、观察室、后日谈。",
      "- 不替玩家改变短信对象或短信内容。",
      "- memoryDigest 只记录已发生的事，禁止推测未发生内容。",
    ].join("\n"),
  });

  return messages;
}

export function buildObservationRoomMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        "你是《换乘恋爱》的观察室点评生成器。",
        "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
        "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
        "禁止在观察室点评中出现心动值、信任值、情感能量、观众缘等任何量化数值或属性名称——观察室嘉宾只能基于节目画面进行观察和推测，看不到系统数据面板。",
        "观察室嘉宾只能基于当天发生的事件、玩家发送的短信、玩家的采访回答和属性变化进行点评。",
        "观察室嘉宾不能剧透X身份，不能泄露未公开的信息。",
        "观察室嘉宾不能替玩家做决定，只能进行分析和猜测。",
        "观察室嘉宾不能进入小屋剧情，只能在观察室进行点评。",
        "观察室嘉宾可以对出演者的行为、短信内容、采访回答进行分析和评论。",
        "可以生成2-4位不同嘉宾的点评，每位嘉宾有不同的观点和风格。",
        "输出必须是严格JSON数组，不要Markdown代码块，不要JSON以外文字。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `请基于Day${day.stats.currentDay}的内容生成观察室点评。`,
        "",
        "输出JSON数组结构（2-4位嘉宾）：",
        JSON.stringify([
          {
            guestName: "观察室嘉宾姓名",
            comment: "点评内容，分析当天的事件、短信和采访",
            effects: {
              audienceAffinity: 0,
              emotionalEnergy: 0,
              trust: 0,
              vulnerability: 0,
            },
          },
        ]),
        "",
        "Day内容：",
        JSON.stringify(
          {
            stats: day.stats,
            narrative: day.narrative,
            heartSignal: day.heartSignal,
            nightInterviewAnswers: day.nightInterviewAnswers,
            daySummary: day.daySummary,
          },
          null,
          2,
        ),
        "",
        "硬性限制：",
        "- 不剧透X身份。",
        "- 不替玩家做决定。",
        "- 观察室嘉宾不进入小屋剧情。",
      ].join("\n"),
    },
  ];
}

export function buildForumMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        "你是《换乘恋爱》的观众论坛模拟器。",
        "模拟现实综艺节目的观众讨论论坛（类似豆瓣小组/微博超话）。",
        "所有角色都必须认为自己正在讨论真实恋爱综艺《换乘恋爱》。",
        "禁止出现幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
        "禁止在论坛帖子中出现心动值、信任值、情感能量等任何量化数值或属性名称——论坛观众看不到系统数据，只能基于节目画面发表看法。",
        "论坛帖子风格多样，包含以下类型：",
        "- CP讨论帖：分析某两位出演者之间的化学反应",
        "- 心动短信分析：猜测今天的心动短信发送对象",
        "- 吐槽帖：对某个出演者的行为表示不满或质疑",
        "- 理性分析帖：冷静分析当前局势",
        "- 搞笑/玩梗帖：用幽默方式评论节目",
        "每位发帖人有不同的立场和语气，允许负面评价。",
        "输出必须是严格JSON数组，不要Markdown代码块，不要JSON以外文字。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `请基于Day${day.stats.currentDay}的内容生成3-4条论坛帖子。`,
        "",
        "输出JSON数组结构（3-4条帖子）：",
        JSON.stringify([
          {
            title: "帖子标题",
            content: "帖子内容，100-150字",
            author: "发帖人昵称",
            effects: {
              audienceAffinity: 0,
              affection: 0,
              trust: 0,
            },
          },
        ]),
        "",
        "Day内容：",
        JSON.stringify(
          {
            stats: day.stats,
            narrative: day.narrative,
            heartSignal: day.heartSignal,
            nightInterviewAnswers: day.nightInterviewAnswers,
            daySummary: day.daySummary,
          },
          null,
          2,
        ),
        "",
        buildNicknamePoolPrompt(),
        "",
        "硬性限制：",
        "- 不剧透X身份。",
        "- 不替玩家做决定。",
        "- 帖子语气要像真实网友，有口语感。",
        "- 允许出现对出演者行为的负面评价。",
      ].join("\n"),
    },
  ];
}
