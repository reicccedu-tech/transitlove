export type EventType =
  | "daily"
  | "task"
  | "date"
  | "conflict"
  | "xEvent"
  | "highlight"
  | "dinner";

export type ProgramPhase =
  | "初见与适应期"
  | "初步靠近与第一次心动分化"
  | "约会深化与误会积累"
  | "X线索增加与情绪摇摆"
  | "X公开日"
  | "公开后的选择压力"
  | "最终选择前夜"
  | "最终告白日";

/** 每日特殊事件标识，供剧情生成器识别并触发专属机制 */
export type SpecialEvent =
  | "女生选约会" // Day2: 女生选择约会对象，禁止选X
  | "男生为X选约会" // Day3: 男生为前任X选择约会对象
  | "男女互选约会" // Day5: 双向互选，未匹配者留宿舍
  | "X_Room" // Day7: 个人信息公开 + X Room观看
  | "男生选约会" // Day8: 男生选择约会对象，可选X
  | "礼物约会" // Day10: 互选礼物配对约会
  | "互选旅行搭档" // Day13: 心动投票选济州岛搭档
  | "济州岛旅行" // Day14-16: 济州岛旅行期
  | "旅行归来" // Day17: 返回首尔复盘
  | "修罗场高发" // Day19: 多角关系冲突高峰
  | "最终告白" // Day21: 最终选择仪式
  | null;

export interface DaySchedule {
  day: number;
  title: string;
  phase: ProgramPhase;
  theme: string;
  dailyTask: string;
  /** 当日特殊事件标识，剧情生成器据此触发专属流程 */
  specialEvent: SpecialEvent;
  allowedEventTypes: EventType[];
  requiredSegments: string[];
  xClueWeight: number;
  conflictWeight: number;
  dateWeight: number;
  messageWeight: number;
  interviewFocus: string;
  messageHint: string;
  xRevealed: boolean;
}

const DAY_SCHEDULES: DaySchedule[] = [
  // ── Day1: 入住 + 初次相遇 ──
  {
    day: 1,
    title: "入住宿舍 · 初次相遇",
    phase: "初见与适应期",
    theme: "出演者入住别墅，自我介绍与破冰，餐后读X介绍信",
    dailyTask:
      "陆续入住与房间分配 → 个人自我介绍+破冰 → 厨房分工准备晚餐 → 晚餐+餐后读X介绍信 → 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: ["daily", "task", "dinner"],
    requiredSegments: [
      "晨间状态",
      "入住宿舍",
      "出演者简短互通姓名",
      "合作晚餐",
      "读X写的介绍信",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 5,
    conflictWeight: 5,
    dateWeight: 10,
    messageWeight: 20,
    interviewFocus: "入住心情、当前情感状态、对其他成员的第一印象",
    messageHint: "发送第一天的心动短信，给某人留下第一印象",
    xRevealed: false,
  },

  // ── Day2: 第一次约会（女生选择）+ 匿名X短信 ──
  {
    day: 2,
    title: "第一次约会 · 女生选择",
    phase: "初见与适应期",
    theme: "女生选约会对象（禁止选X）+ 匿名向约会对象的X提问 + 第一次约会",
    dailyTask:
      "早餐+女生约会任务发布（女生选男生，禁止选X；撞选则男生反选）→ 匿名向约会对象X提问+回复 → 第一次约会（男生选地点，对女生保密）→ 晚餐约会心得分享 → 心动短信 → 夜间采访",
    specialEvent: "女生选约会",
    allowedEventTypes: ["daily", "task", "date", "dinner"],
    requiredSegments: [
      "晨间状态",
      "女生约会选择",
      "匿名X短信交流",
      "第一次约会",
      "晚餐约会心得分享",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 10,
    conflictWeight: 10,
    dateWeight: 50,
    messageWeight: 30,
    interviewFocus: "约会对象的印象、约会中的心动瞬间、匿名X短信的感受",
    messageHint: "约会后的心动短信，可以开始表达兴趣",
    xRevealed: false,
  },

  // ── Day3: 第二次约会（男生为X选择） ──
  {
    day: 3,
    title: "第二次约会 · 男生为X选择",
    phase: "初见与适应期",
    theme: "男生为自己的前任X选择约会对象和地点 + 自由活动",
    dailyTask:
      "早餐+第二次约会任务发布（男生轮流为X选约会对象和地点）→ 自由活动 → 第二次约会 → 晚餐约会心得分享 → 心动短信 → 夜间采访",
    specialEvent: "男生为X选约会",
    allowedEventTypes: ["daily", "task", "date", "dinner"],
    requiredSegments: [
      "晨间状态",
      "男生为X选约会对象",
      "自由活动",
      "第二次约会",
      "晚餐约会心得分享",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 20,
    conflictWeight: 15,
    dateWeight: 45,
    messageWeight: 30,
    interviewFocus: "对约会安排的感受、对男生选择的猜测、注意到的细节",
    messageHint: "可以开始向特定对象发送更明确的信号",
    xRevealed: false,
  },

  // ── Day4: 自由活动 + 情感磨合 ──
  {
    day: 4,
    title: "自由活动 · 情感初步磨合",
    phase: "初步靠近与第一次心动分化",
    theme: "日常相处深化，捕捉逐渐熟悉后的自然互动与小暧昧",
    dailyTask:
      "节目组发布随机任务 → 自由活动/约会 → 晚餐 → 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: ["daily", "task", "date", "dinner", "conflict"],
    requiredSegments: [
      "晨间状态",
      "节目任务",
      "日常互动",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 25,
    conflictWeight: 20,
    dateWeight: 35,
    messageWeight: 35,
    interviewFocus: "心动对象的明确化、日常相处中的新发现、对未来的期待",
    messageHint: "短信可以表达对某人的初步好感",
    xRevealed: false,
  },

  // ── Day5: 第三次约会（男女互选） ──
  {
    day: 5,
    title: "第三次约会 · 男女互选",
    phase: "初步靠近与第一次心动分化",
    theme: "男女双方互选，互选成功则约会，未成功则留宿舍自由活动",
    dailyTask:
      "第三次约会任务发布（男女互选）→ 互选成功者外出约会，未成功者留宿舍自由活动 → 晚餐约会心得分享 → 心动短信 → 夜间采访",
    specialEvent: "男女互选约会",
    allowedEventTypes: ["daily", "task", "date", "dinner", "conflict"],
    requiredSegments: [
      "晨间状态",
      "互选约会配对",
      "约会 / 宿舍自由活动",
      "晚餐约会心得分享",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 30,
    conflictWeight: 25,
    dateWeight: 50,
    messageWeight: 40,
    interviewFocus: "互选结果的心情、约会/留守的不同体验、情感联结的加深",
    messageHint: "可以开始专注于特定对象",
    xRevealed: false,
  },

  // ── Day6: 自由活动 + 修罗场预热 ──
  {
    day: 6,
    title: "自由活动 · 修罗场预热",
    phase: "初步靠近与第一次心动分化",
    theme: "表面平静，情感暗流涌动，为Day7 X Room做铺垫",
    dailyTask:
      "节目组发布随机任务 → 自由活动/约会 → 晚餐 → 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: ["daily", "task", "date", "dinner", "conflict"],
    requiredSegments: [
      "晨间状态",
      "节目任务",
      "日常互动",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 35,
    conflictWeight: 30,
    dateWeight: 35,
    messageWeight: 45,
    interviewFocus: "真心话带来的冲击、心动对象的变化、开始出现的不安",
    messageHint: "短信可以表达真心话后的感受",
    xRevealed: false,
  },

  // ── Day7: X Room + 个人信息公开 ──
  {
    day: 7,
    title: "X Room · 个人信息公开",
    phase: "初步靠近与第一次心动分化",
    theme:
      "先公开部分个人信息（年龄、职业等），随后出演者选择是否进入X Room观看与前任相关的视频/信件/录音。进入X Room者将触发下午X约会（对其他人保密）",
    dailyTask:
      "个人信息公开 → 选择是否进入X Room → X Room观看（一对一进入）→ X约会（进入者）/ 自由活动（未进入者）→ 晚餐感受分享 → 心动短信 → 夜间采访",
    specialEvent: "X_Room",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "xEvent",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "个人信息公开",
      "X Room环节",
      "X约会 / 自由活动",
      "晚餐感受分享",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 50,
    conflictWeight: 40,
    dateWeight: 40,
    messageWeight: 50,
    interviewFocus:
      "X Room观看后的真实感受、对前任的复杂情感、情感冲击后的动摇",
    messageHint: "这是第一个重大转折点，短信请认真选择",
    xRevealed: false,
  },

  // ── Day8: 双人约会（男生选择） ──
  {
    day: 8,
    title: "双人约会 · 男生选择",
    phase: "约会深化与误会积累",
    theme: "男生选约会对象（可选X），撞选则女生反选；男生决定约会地点",
    dailyTask:
      "双人约会任务发布（男生选女生，可选X；撞选则女生反选）→ 约会 → 晚餐感受分享 → 心动短信 → 夜间采访",
    specialEvent: "男生选约会",
    allowedEventTypes: ["daily", "task", "date", "dinner", "conflict"],
    requiredSegments: [
      "晨间状态",
      "男生约会选择",
      "双人约会",
      "晚餐感受分享",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 40,
    conflictWeight: 35,
    dateWeight: 50,
    messageWeight: 40,
    interviewFocus: "更深层次的了解、发现的新魅力、男生选择带来的震动",
    messageHint: "可以表达对某人更深的兴趣",
    xRevealed: false,
  },

  // ── Day9: 自由活动 + 关系深化 ──
  {
    day: 9,
    title: "自由活动 · 关系深化",
    phase: "约会深化与误会积累",
    theme: "关系进一步发酵，误会与不安开始积累，为旅行期做情感积累",
    dailyTask:
      "节目组发布随机任务 → 自由活动/约会 → 晚餐 → 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: ["daily", "task", "date", "dinner", "conflict"],
    requiredSegments: [
      "晨间状态",
      "节目任务",
      "日常互动",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 45,
    conflictWeight: 40,
    dateWeight: 40,
    messageWeight: 45,
    interviewFocus: "出现的误会、产生的不安、对关系的重新思考",
    messageHint: "误会后的短信可以用来澄清或表达感受",
    xRevealed: false,
  },

  // ── Day10: 礼物约会（互选礼物） ──
  {
    day: 10,
    title: "礼物约会 · 互选配对",
    phase: "约会深化与误会积累",
    theme:
      "每位出演者准备一份保密礼物，女生选男生礼物区/男生选女生礼物区，互选成功则组成约会搭档，未成功则以女生选择的男生礼物为优先级配对",
    dailyTask:
      "礼物约会任务发布 → 准备礼物（保密）→ 女生选男生礼物区+男生选女生礼物区 → 互选配对 → 约会（地点由节目组根据礼物安排）→ 晚餐 → 心动短信 → 夜间采访",
    specialEvent: "礼物约会",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "准备礼物",
      "礼物互选配对",
      "礼物约会",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 50,
    conflictWeight: 35,
    dateWeight: 55,
    messageWeight: 50,
    interviewFocus: "礼物选择的心意、配对结果的心情、约会中的情感确认",
    messageHint: "这是中期重要的心动选择",
    xRevealed: false,
  },

  // ── Day11: 自由活动 + 旅行前情感积累 ──
  {
    day: 11,
    title: "自由活动 · 旅行前积累",
    phase: "X线索增加与情绪摇摆",
    theme: "旅行前的情感积累，记录对即将到来的旅行的期待讨论",
    dailyTask:
      "节目组发布随机任务 → 自由活动/约会 → 晚餐（讨论旅行期待）→ 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "xEvent",
      "conflict",
    ],
    requiredSegments: [
      "晨间状态",
      "节目任务",
      "日常互动",
      "晚餐旅行期待讨论",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 55,
    conflictWeight: 40,
    dateWeight: 40,
    messageWeight: 45,
    interviewFocus: "对旅行的期待、当前情感状态的梳理、X线索带来的动摇",
    messageHint: "旅行即将到来，你的选择是否会改变？",
    xRevealed: false,
  },

  // ── Day12: 自由活动 + 旅行前准备 ──
  {
    day: 12,
    title: "自由活动 · 旅行前准备",
    phase: "X线索增加与情绪摇摆",
    theme: "收拾行李、讨论旅行期待，期待值拉满",
    dailyTask:
      "节目组发布随机任务 → 自由活动/约会 → 晚餐 → 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "xEvent",
    ],
    requiredSegments: [
      "晨间状态",
      "节目任务",
      "日常互动",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 60,
    conflictWeight: 45,
    dateWeight: 40,
    messageWeight: 45,
    interviewFocus: "旅行前的期待、收拾行李时的微妙互动、对搭档的在意",
    messageHint: "旅行前的短信，你的心已经偏向谁了？",
    xRevealed: false,
  },

  // ── Day13: 互选济州岛旅行搭档 ──
  {
    day: 13,
    title: "互选旅行搭档 · 济州岛前夜",
    phase: "X线索增加与情绪摇摆",
    theme: "互选济州岛旅行搭档（心动投票匿名配对）+ 最终猜测X身份 + 旅行准备",
    dailyTask:
      "互选济州岛旅行搭档（匿名投票→得票最高者优先挑选→不可拒绝→其余人互选反选）→ 自由活动 → 晚餐 → 心动短信 → 夜间采访",
    specialEvent: "互选旅行搭档",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "xEvent",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "互选旅行搭档",
      "自由活动",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 70,
    conflictWeight: 50,
    dateWeight: 45,
    messageWeight: 55,
    interviewFocus: "旅行搭档选择的紧张与心动、X公开前的焦虑、最终猜测",
    messageHint: "明天就是济州岛旅行了，搭档是谁？",
    xRevealed: false,
  },

  // ── Day14: 济州岛旅行首日 + X信息公开 ──
  {
    day: 14,
    title: "济州岛旅行首日 · X信息公开",
    phase: "X公开日",
    theme:
      "集体出发前往济州岛 → 入住旅行别墅 → 按Day13搭档进行首次旅行约会（海边散步、当地美食等）→ 晚餐公开X信息",
    dailyTask:
      "集体出发（按Day13搭档安排座位）→ 入住济州岛旅行别墅 → 搭档旅行约会 → 晚餐+节目组公开X信息 → 心动短信 → 夜间采访",
    specialEvent: "济州岛旅行",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "xEvent",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "出发济州岛",
      "入住旅行别墅",
      "旅行约会",
      "晚餐+X信息公开",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 100,
    conflictWeight: 60,
    dateWeight: 55,
    messageWeight: 55,
    interviewFocus: "X身份公开后的真实感受、旅行约会的体验、对前任的复杂情感",
    messageHint: "X公开后的第一条短信，你的选择会改变吗？",
    xRevealed: true,
  },

  // ── Day15: 济州岛深度体验 + 浪漫日 ──
  {
    day: 15,
    title: "济州岛 · 浪漫体验日",
    phase: "公开后的选择压力",
    theme:
      "旅行专属任务 + 搭档深度约会 + 当地文化体验（海边、火山公园、夜景地等）",
    dailyTask:
      "心动信箱发布旅行专属任务（如海边真心话画板）→ 搭档深度约会+当地文化体验 → 晚餐 → 心动短信 → 夜间采访",
    specialEvent: "济州岛旅行",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "xEvent",
    ],
    requiredSegments: [
      "晨间状态",
      "旅行专属任务",
      "搭档约会+当地体验",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 65,
    conflictWeight: 50,
    dateWeight: 60,
    messageWeight: 50,
    interviewFocus: "旅行浪漫氛围下的心动、搭档间的亲密互动、情感深化",
    messageHint: "旅行中的浪漫，你的心动摇了吗？",
    xRevealed: true,
  },

  // ── Day16: 济州岛旅行高潮 + 情感碰撞 ──
  {
    day: 16,
    title: "济州岛 · 旅行高潮",
    phase: "公开后的选择压力",
    theme: "旅行高强度双人任务 + 当地浪漫景点约会 + 旅行反思晚餐",
    dailyTask:
      "旅行专属高强度双人任务（如默契挑战赛）→ 搭档高光约会（海边悬崖、黑沙滩、夜景观景台）→ 晚餐旅行反思分享 → 心动短信 → 夜间采访",
    specialEvent: "济州岛旅行",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "旅行高强度任务",
      "搭档高光约会",
      "晚餐旅行反思分享",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 70,
    conflictWeight: 60,
    dateWeight: 60,
    messageWeight: 55,
    interviewFocus: "旅行高潮的心动瞬间、返回首尔前的不舍、感情的确认",
    messageHint: "旅行最后一天，想对谁说出心里话？",
    xRevealed: true,
  },

  // ── Day17: 返回首尔 + 旅行复盘 ──
  {
    day: 17,
    title: "旅行归来 · 情感沉淀",
    phase: "公开后的选择压力",
    theme: "集体返回首尔 → 入住调整 → 旅行心得分享 + 随机任务 → 欢迎返回晚餐",
    dailyTask:
      "集体返回首尔 → 入住调整 → 旅行心得分享+随机任务执行 → 欢迎返回晚餐 → 心动短信 → 夜间采访",
    specialEvent: "旅行归来",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "xEvent",
    ],
    requiredSegments: [
      "晨间状态",
      "返回首尔",
      "旅行心得分享",
      "随机任务",
      "欢迎返回晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 65,
    conflictWeight: 50,
    dateWeight: 45,
    messageWeight: 50,
    interviewFocus: "旅行后的感情变化、对彼此的新认知、回归现实的调整",
    messageHint: "旅行结束了，你的选择更加清晰了吗？",
    xRevealed: true,
  },

  // ── Day18: 情感爆发期 + 告白预热 ──
  {
    day: 18,
    title: "情感爆发 · 告白预热",
    phase: "最终选择前夜",
    theme: "高强度双人默契任务 + 自由约会 + 告白预热互动",
    dailyTask:
      "发布高强度双人默契挑战任务 → 自由约会+告白预热互动 → 晚餐讨论 → 心动短信 → 夜间采访",
    specialEvent: null,
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "高强度默契任务",
      "自由约会",
      "晚餐",
      "心动短信",
      "夜间采访",
    ],
    xClueWeight: 70,
    conflictWeight: 65,
    dateWeight: 55,
    messageWeight: 55,
    interviewFocus: "告白冲动、情感爆发、对最终选择的纠结",
    messageHint: "只剩三天了，请珍惜每一次机会",
    xRevealed: true,
  },

  // ── Day19: 修罗场 + X进一步公开 ──
  {
    day: 19,
    title: "修罗场 · 多角关系碰撞",
    phase: "最终选择前夜",
    theme: "全员挑战任务（如真心话测谎仪）+ X进一步公开 + 多角关系处理",
    dailyTask:
      "全员挑战任务（真心话测谎仪）→ 节目组公开更多X信息 → 处理复杂情感 → 晚餐紧张氛围 → 心动短信 → 夜间深度采访",
    specialEvent: "修罗场高发",
    allowedEventTypes: [
      "daily",
      "task",
      "date",
      "dinner",
      "conflict",
      "xEvent",
      "highlight",
    ],
    requiredSegments: [
      "晨间状态",
      "全员挑战任务",
      "X信息进一步公开",
      "多角关系处理",
      "晚餐",
      "心动短信",
      "夜间深度采访",
    ],
    xClueWeight: 80,
    conflictWeight: 75,
    dateWeight: 50,
    messageWeight: 55,
    interviewFocus: "修罗场高发时刻的情绪起伏、争执与拉扯、X信息带来的冲击",
    messageHint: "节目后期最大情感高潮，你的短信会改变局势吗？",
    xRevealed: true,
  },

  // ── Day20: 最终选择前反思 ──
  {
    day: 20,
    title: "告白前夜 · 最终反思",
    phase: "最终选择前夜",
    theme: "轻度谈心任务 + 自由活动 + 一对一深度谈话 + 最终思考",
    dailyTask:
      "发布轻度谈心任务 → 自由活动+一对一深度谈话 → 安静晚餐 → 心动短信 → 夜间深度采访",
    specialEvent: null,
    allowedEventTypes: ["daily", "task", "date", "dinner", "highlight"],
    requiredSegments: [
      "晨间状态",
      "谈心任务",
      "自由活动",
      "一对一深度谈话",
      "安静晚餐",
      "心动短信",
      "夜间深度采访",
    ],
    xClueWeight: 70,
    conflictWeight: 80,
    dateWeight: 50,
    messageWeight: 60,
    interviewFocus: "最终告白前的挣扎、内心的最终决定、对节目的感谢",
    messageHint: "这是最后一条心动短信，想好要发给谁了吗？",
    xRevealed: true,
  },

  // ── Day21: 最终告白 + 节目收官 ──
  {
    day: 21,
    title: "最终告白 · 节目收官",
    phase: "最终告白日",
    theme:
      "最终告白准备 → 告白仪式（牵手/拒绝/反选/复合）→ 收官分享 → 节目收官采访",
    dailyTask:
      "上午-下午：最终告白准备+个人反思 → 晚上18:00-20:00最终选择仪式 → 20:30-22:00收官分享 → 22:00后节目收官采访",
    specialEvent: "最终告白",
    allowedEventTypes: ["daily", "task", "date", "dinner", "highlight"],
    requiredSegments: [
      "晨间状态",
      "最终告白准备",
      "告白仪式",
      "收官分享",
      "节目收官采访",
    ],
    xClueWeight: 80,
    conflictWeight: 40,
    dateWeight: 70,
    messageWeight: 70,
    interviewFocus: "最终选择的理由、节目期间的成长、对未来的展望",
    messageHint: "最终告白日，请说出你的心声",
    xRevealed: true,
  },
];

export const PROGRAM_SCHEDULE = DAY_SCHEDULES;

export function getDaySchedule(day: number): DaySchedule | undefined {
  if (day < 1 || day > 21) {
    return undefined;
  }
  return PROGRAM_SCHEDULE[day - 1];
}

/** 判断某天是否处于济州岛旅行期 */
export function isJejuPeriod(day: number): boolean {
  return day >= 14 && day <= 16;
}

/** 判断某天是否在旅行归来后（Day17起进入最终倒计时） */
export function isLatePhase(day: number): boolean {
  return day >= 17;
}

/**
 * B6 强制撞见日（docs/04 撞见机制 + 三方评审权重模型）。
 * 空闲日（无专属约会任务、情感暗流积累）强制注入玩家与心动对象/X 的尴尬撞见，
 * 作为强制结算事件扣减情感能量（走 A3 forced 豁免通道，绕过 ≤30 裁剪）。
 */
export const FORCED_ENCOUNTER_DAYS: readonly number[] = [4, 6, 9, 11, 12];

/** 当天是否触发强制撞见。 */
export function isForcedEncounterDay(day: number): boolean {
  return FORCED_ENCOUNTER_DAYS.includes(day);
}

/** 撞见情感能量惩罚区间（docs/04：-20~-35，forced 豁免裁剪）。 */
export const ENCOUNTER_ENERGY_PENALTY = { min: -35, max: -20 } as const;

/** 掷一笔撞见能量惩罚（-35 ~ -20，含端点）。 */
export function rollEncounterEnergyPenalty(): number {
  const span = ENCOUNTER_ENERGY_PENALTY.max - ENCOUNTER_ENERGY_PENALTY.min;
  return (
    ENCOUNTER_ENERGY_PENALTY.min + Math.floor(Math.random() * (span + 1))
  );
}

export function buildSchedulePrompt(schedule: DaySchedule): string {
  const parts = [
    `=== 今日节目安排 ===`,
    `日期：Day${schedule.day}`,
    `主题：${schedule.title}`,
    `阶段：${schedule.phase}`,
    `当日主题：${schedule.theme}`,
    `当日任务：${schedule.dailyTask}`,
  ];

  if (schedule.specialEvent) {
    parts.push(`特殊事件：${schedule.specialEvent}`);
  }

  parts.push(
    `允许事件类型：${schedule.allowedEventTypes.join("、")}`,
    `必需环节：${schedule.requiredSegments.join("→")}`,
    `事件权重：`,
    `  - X线索强度：${schedule.xClueWeight}%`,
    `  - 修罗场概率：${schedule.conflictWeight}%`,
    `  - 约会强度：${schedule.dateWeight}%`,
    `  - 短信重要度：${schedule.messageWeight}%`,
    `采访重点：${schedule.interviewFocus}`,
    `短信提示：${schedule.messageHint}`,
    `X是否已公开：${schedule.xRevealed ? "是" : "否"}`,
    `=== 节目安排结束 ===`,
  );

  return parts.join("\n");
}
