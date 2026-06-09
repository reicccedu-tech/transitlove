import { DaySave } from "@/types/dayTypes";
import { GameSave, MALE_CAST } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import { getDaySchedule, buildSchedulePrompt } from "@/core/ProgramSchedule";
import { getCluesByDay } from "@/core/XSystem";
import { getHotPosts } from "@/lib/forumStorage";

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

export function buildDay1NarrativeMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  const selectedX = MALE_CAST.find(
    (cast) => cast.name === game.ex.selectedMaleCast,
  );

  const daySchedule = getDaySchedule(day.stats.currentDay);
  const schedulePrompt = daySchedule ? buildSchedulePrompt(daySchedule) : "";
  const xClues = getCluesByDay(day.stats.currentDay);
  const forumPosts = getHotPosts(3);
  const aiInterventionInstruction = buildAiInterventionInstruction();

  return [
    {
      role: "system",
      content: [
        `你是《换乘恋爱》的Day${day.stats.currentDay}单日循环剧情生成器。`,
        "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
        "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
        buildCharacterWhitelistPrompt(),
        "必须遵守优先级：docs/07_AI行为约束.md > docs/02_核心规则.md > docs/15_角色成长系统.md > docs/03_角色库_v2.md > docs/04_属性系统.md > docs/06_剧情生成规则.md > docs/10_随机内容库_v2.md。",
        `当前只允许生成Day${day.stats.currentDay}内容，不生成其他天数内容，不生成论坛、观察室、后日谈、最终告白。`,
        "必须使用第二人称“你”指向玩家。",
        "只能扮演除玩家以外的角色；禁止替玩家说话、发短信、回答采访、决定约会对象、做重大决定。",
        "可以推动普通对话、环境、NPC反应、男嘉宾/女嘉宾互动和节目组安排，但关键玩家行为必须停下来由玩家输入。",
        "心动短信必须由玩家亲自选择收件人并手写内容；你只能铺垫短信前的氛围，不能代写、暗示固定对象或替玩家发送。",
        "夜间采访问题可以由你提出，但采访回答必须由玩家输入；你不能代替玩家回答、总结玩家未表达过的立场。",
        "日常剧情不要写成独角戏；允许角色偶尔主动插入一句简短台词、一个动作或一次轻微打断，让互动更像真实小屋生活。",
        "角色抢话只能增强暧昧、紧张、克制、误会或观察感，不能强行推进关系、决定约会对象、改变玩家短信或采访内容。",
        "抢话频率必须克制，保持故事自然流畅，不要让每段都有人打断。",
        aiInterventionInstruction,
        day.stats.currentDay < 14 ? "不公开任何X身份；只可围绕玩家已知的自己X产生克制、暧昧、拉扯和非上帝视角线索。" : "X身份已公开，可以自然提及。",
        "角色行为必须根据当前属性判定：affection高但trust低时角色可以靠近但仍保留防备；trust高时角色更愿意说真话；vulnerability高时角色更容易情绪外露；jealousy高时更容易触发冷淡、试探、误会；emotionalEnergy低时角色互动更克制或回避。",
        "事件生成必须遵循随机事件池规则：日常剧情必须从dailyEvents参考；任务/约会事件必须从dateEvents或dailyEvents参考；误会、修罗场只能从conflictEvents参考；X回忆或线索只能从xEvents参考；爆点事件只能从highlightEvents参考。",
        "必须根据当日节目安排控制事件类型、X线索强度、修罗场概率、约会强度和采访重点。",
        "禁止创造事件池外的类型和场景。如果生成了事件池外的内容，必须自行改写回事件池允许范围。",
        "根据角色库和成长系统判定角色行为，保持独立人格，不要让所有角色围绕玩家转。",
        "日常剧情正文不少于900字；任务/约会事件描述不少于500字。不要灌水。",
        "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        schedulePrompt,
        "",
        aiInterventionInstruction,
        "",
        `请生成Day${day.stats.currentDay}白天到晚间短信前的单日循环内容。`,
        "",
        "输出JSON结构：",
        JSON.stringify(
          {
            dailyStory:
              `Day${day.stats.currentDay}日常剧情正文，第二人称，包含当日节目安排、其他出演者存在感、与X或其他人普通互动；可自然出现一次角色短台词或动作抢话，但不替玩家行动。`,
            taskEvent: {
              title: "事件标题",
              type: "日常互动/约会/节目任务/修罗场/X事件",
              scene: "事件地点",
              description:
                "事件剧情，参考随机内容库2.0，符合角色库和成长系统；可自然出现角色简短插话或动作，但不替玩家做关键决定。",
              effectPreview:
                "本事件可能影响的属性方向，例如心动值+1、情感能量+2、X情报值+0或+1、观众缘微幅波动。",
            },
            nightInterviewQuestions: [
              "夜间采访问题1",
              "夜间采访问题2",
              "夜间采访问题3",
            ],
            statChanges: {
              xAffection: 0,
              emotionalEnergy: 0,
              xIntel: 0,
              audienceAffinity: 0,
              trust: 0,
              vulnerability: 0,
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
        "论坛热门帖子：",
        JSON.stringify(forumPosts),
        "",
        "历史短信记录：",
        JSON.stringify(day.heartSignalHistory),
        "",
        `当前Day${day.stats.currentDay}状态（包含角色成长属性）：`,
        JSON.stringify(day.stats, null, 2),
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
        "可参考随机内容库2.0事件池：",
        JSON.stringify(RANDOM_EVENT_POOL, null, 2),
        "",
        "硬性限制：",
        "- 不生成心动短信正文，短信必须由玩家稍后输入。",
        "- 不生成夜间采访回答，回答必须由玩家稍后输入。",
        "- 不生成观察室、论坛、弹幕、后日谈。",
        "- 不推进到Day2。",
      ].join("\n"),
    },
  ];
}

export function buildDay1SummaryMessages(
  game: GameSave,
  day: DaySave,
): ChatMessage[] {
  const selectedX = MALE_CAST.find(
    (cast) => cast.name === game.ex.selectedMaleCast,
  );

  const xClues = getCluesByDay(day.stats.currentDay);
  const forumPosts = getHotPosts(3);

  return [
    {
      role: "system",
      content: [
        `你是《换乘恋爱》的Day${day.stats.currentDay}当日总结生成器。`,
        "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
        "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
        buildCharacterWhitelistPrompt(),
        `只总结Day${day.stats.currentDay}，不生成其他天数，不生成论坛、观察室、后日谈、最终告白。`,
        "必须使用第二人称“你”。",
        "必须使用玩家亲自填写的心动短信和夜间采访回答。",
        "禁止替玩家追加没写过的短信、采访回答、决定或立场。",
        "可以写角色对当天事件的非上帝视角反应和夜间氛围，但不能泄露未公开X身份。",
        "总结正文不少于900字，包含情绪余波、短信发送后的克制反馈、采访室收尾、当日属性变化解释。",
        "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `请基于以下Day${day.stats.currentDay}内容生成当日总结。`,
        "",
        "输出JSON结构：",
        JSON.stringify(
          {
            daySummary: `Day${day.stats.currentDay}当日总结正文，第二人称，不少于900字`,
            statChanges: {
              xAffection: 0,
              emotionalEnergy: 0,
              xIntel: 0,
              audienceAffinity: 0,
              trust: 0,
              vulnerability: 0,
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
        `Day${day.stats.currentDay}状态与剧情：`,
        JSON.stringify(
          {
            stats: day.stats,
            narrative: day.narrative,
            heartSignal: day.heartSignal,
            nightInterviewAnswers: day.nightInterviewAnswers,
          },
          null,
          2,
        ),
        "",
        "硬性限制：",
        "- 不开启Day2。",
        "- 不生成论坛、观察室、后日谈。",
        "- 不替玩家改变短信对象或短信内容。",
      ].join("\n"),
    },
  ];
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
