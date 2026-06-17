/**
 * 女性出演者预设库（B7 · 数据层）
 *
 * 依据《游戏基础大纲.txt》与 docs/03_角色库.md §二「女性出演者预设库（除玩家外抽取 5 位）」。
 * 玩家建立角色卡后，从此库集中抽取若干位女性出演者（职业尽量不重复、与玩家差异化），
 * 并为每位入选女嘉宾绑定一位男嘉宾作为其 X（玩家的 X 除外），构成 X 关系网。
 *
 * 本模块只负责「预设池 + 抽取 + 绑定 X + 提示词片段」的纯逻辑与数据契约：
 *   - 预设池为固定设定（人设要点/分手原因取自大纲），抽取只影响当局游戏、不跨周目累积。
 *   - 随机性通过可注入 rng 暴露，以便确定性单元测试。
 * 纯函数，不依赖 React / DOM。生成/提示词接线由后续阶段在此基础上完成。
 */

/** 女性出演者预设条目（固定设定，取自 docs/03 §二）。 */
export type FemaleCastPreset = {
  /** 规范名（作为展示与配对 key） */
  name: string;
  age: number;
  /** 职业（抽取时尽量不重复） */
  job: string;
  mbti: string;
  /** 人设要点（用于注入提示词、生成互动） */
  persona: string;
  /** 与其 X 的分手原因（与双方人设自洽） */
  breakupReason: string;
};

/** 入选并已绑定 X 的女性出演者。 */
export type FemaleCastMember = FemaleCastPreset & {
  /** 该女嘉宾的前任 X（男嘉宾规范名）；玩家的 X 不会被分配到这里。 */
  xName: string;
};

/** 默认抽取人数（大纲：除玩家外抽取 5 位）。 */
export const DEFAULT_FEMALE_CAST_COUNT = 5;

/**
 * 女性出演者预设池（8 选 N）。人设与分手原因为固定设定，禁止在生成时篡改基调。
 * 来源：docs/03_角色库.md §二。
 */
export const femaleCastPresetPool: FemaleCastPreset[] = [
  {
    name: "姜素拉",
    age: 28,
    job: "平面设计师",
    mbti: "ENFJ",
    persona:
      "开朗大方，社交能力强，容易成为女生中的中心。对爱情主动但容易受伤。",
    breakupReason: "对方过于依赖她，缺乏个人空间。",
  },
  {
    name: "韩智敏",
    age: 26,
    job: "小学音乐教师",
    mbti: "ISFP",
    persona:
      "温柔内向，喜欢小动物，说话轻声细语。不擅长表达自己，但内心细腻。",
    breakupReason: "X 认为她太安静、不够有趣。",
  },
  {
    name: "崔秀雅",
    age: 30,
    job: "律师事务所合伙人",
    mbti: "ENTJ",
    persona:
      "干练自信，气场强，追求事业成功。对感情理性，但容易给人压力。",
    breakupReason: "对方无法接受她的事业心比家庭重。",
  },
  {
    name: "郑多恩",
    age: 27,
    job: "自由插画师",
    mbti: "INFP",
    persona: "浪漫主义，喜欢幻想，容易陷入暧昧。感性但有时情绪化。",
    breakupReason: "X 觉得她太敏感、难以捉摸。",
  },
  {
    name: "林珍娜",
    age: 29,
    job: "瑜伽教练",
    mbti: "ISTP",
    persona:
      "冷静务实，不善撒娇，但很会照顾人。行动派，不喜欢拖泥带水。",
    breakupReason: "双方都太独立，感情变淡。",
  },
  {
    name: "吴河英",
    age: 25,
    job: "时尚品牌公关",
    mbti: "ESFP",
    persona:
      "活泼爱笑，喜欢社交，是气氛制造者。有点小虚荣但心地善良。",
    breakupReason: "X 觉得她太爱玩、不够稳重。",
  },
  {
    name: "徐智雅",
    age: 31,
    job: "儿童心理医生",
    mbti: "INFJ",
    persona:
      "善解人意，善于倾听，容易成为大家的倾诉对象。对自己要求严格。",
    breakupReason: "X 觉得她太完美主义，相处有压力。",
  },
  {
    name: "金艺琳",
    age: 26,
    job: "演员",
    mbti: "ENFP",
    persona: "感性且浪漫，喜欢制造惊喜。有时显得有些戏剧化。",
    breakupReason: "X 认为她过于情绪化，不稳定。",
  },
];

export function getFemaleCastPresetNames(): string[] {
  return femaleCastPresetPool.map((c) => c.name);
}

export function findFemaleCastPreset(
  name: string,
): FemaleCastPreset | undefined {
  return femaleCastPresetPool.find((c) => c.name === name);
}

/** 默认随机源（可注入以便测试）。 */
export type Rng = () => number;

const defaultRng: Rng = Math.random;

/** Fisher-Yates 洗牌（返回新数组，不改原数组）。 */
function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export type DrawFemaleCastOptions = {
  /** 抽取人数，默认 5。 */
  count?: number;
  /** 需差异化排除的职业（如玩家职业），命中者优先不入选。 */
  excludeJobs?: string[];
  /** 需差异化排除的 MBTI（如玩家 MBTI），命中者优先不入选。 */
  excludeMbti?: string[];
  /** 自定义预设池（默认全量预设池）。 */
  pool?: readonly FemaleCastPreset[];
  /** 可注入随机源（默认 Math.random）。 */
  rng?: Rng;
};

/**
 * 从预设池抽取若干位女性出演者。
 *
 * 规则（docs/03 §二）：
 *   - 与玩家差异化：优先排除与 excludeJobs / excludeMbti 命中的预设；
 *   - 职业尽量不重复：贪心选取，优先填入职业未出现过者；
 *   - 不足时回填剩余预设，保证返回 count 位（受池容量上限约束）。
 *
 * 返回的是预设（尚未绑定 X），交给 bindFemaleCastToX 完成配对。
 */
export function drawFemaleCast(
  options: DrawFemaleCastOptions = {},
): FemaleCastPreset[] {
  const {
    count = DEFAULT_FEMALE_CAST_COUNT,
    excludeJobs = [],
    excludeMbti = [],
    pool = femaleCastPresetPool,
    rng = defaultRng,
  } = options;

  const target = Math.max(0, Math.min(count, pool.length));
  if (target === 0) return [];

  const jobSet = new Set(excludeJobs);
  const mbtiSet = new Set(excludeMbti);

  // 先按"与玩家差异化"分层：不命中排除项的优先，命中的作为兜底。
  const shuffled = shuffle(pool, rng);
  const preferred = shuffled.filter(
    (c) => !jobSet.has(c.job) && !mbtiSet.has(c.mbti),
  );
  const fallback = shuffled.filter(
    (c) => jobSet.has(c.job) || mbtiSet.has(c.mbti),
  );
  const ordered = [...preferred, ...fallback];

  // 贪心：先收职业未重复者，再回填以补足人数。
  const picked: FemaleCastPreset[] = [];
  const usedJobs = new Set<string>();
  const leftovers: FemaleCastPreset[] = [];

  for (const cast of ordered) {
    if (picked.length >= target) break;
    if (usedJobs.has(cast.job)) {
      leftovers.push(cast);
      continue;
    }
    picked.push(cast);
    usedJobs.add(cast.job);
  }

  for (const cast of leftovers) {
    if (picked.length >= target) break;
    picked.push(cast);
  }

  return picked;
}

export type BindFemaleCastOptions = {
  /** 可注入随机源（默认 Math.random）。 */
  rng?: Rng;
};

/**
 * 为入选女嘉宾绑定 X（男嘉宾）。
 *
 * 规则（docs/03 §二）：
 *   - 每位女嘉宾绑定一位男嘉宾作为其 X；
 *   - 玩家的 X（playerXName）不会被分配给任何女嘉宾；
 *   - 男嘉宾尽量不重复（候选充足时唯一），不足时循环复用剩余候选。
 */
export function bindFemaleCastToX(
  women: readonly FemaleCastPreset[],
  maleNames: readonly string[],
  playerXName: string,
  options: BindFemaleCastOptions = {},
): FemaleCastMember[] {
  const { rng = defaultRng } = options;

  const candidates = maleNames.filter((n) => n && n !== playerXName);
  if (candidates.length === 0) {
    return women.map((w) => ({ ...w, xName: "" }));
  }

  const shuffled = shuffle(candidates, rng);
  return women.map((w, index) => ({
    ...w,
    xName: shuffled[index % shuffled.length],
  }));
}

/**
 * 一步到位：抽取并绑定 X，返回完整女嘉宾名单。
 */
export function assembleFemaleCast(
  maleNames: readonly string[],
  playerXName: string,
  options: DrawFemaleCastOptions = {},
): FemaleCastMember[] {
  const drawn = drawFemaleCast(options);
  return bindFemaleCastToX(drawn, maleNames, playerXName, {
    rng: options.rng,
  });
}

/**
 * 构建女性出演者的提示词片段（用于注入生成上下文）。
 * 仅描述已确定的结构化事实（姓名/年龄/职业/MBTI/人设/与 X 的分手原因），
 * 不暴露未公开的 X 配对（保密由调用方按当前日期决定是否带 xName）。
 */
export function buildFemaleCastPrompt(
  members: readonly FemaleCastMember[],
  options: { includeXBinding?: boolean } = {},
): string {
  const { includeXBinding = false } = options;
  if (members.length === 0) return "";

  const lines = members.map((m, i) => {
    const base = `${i + 1}. ${m.name}｜${m.age}岁｜${m.job}｜${m.mbti} —— ${m.persona}`;
    const xPart = includeXBinding && m.xName ? `（前任 X：${m.xName}；分手原因：${m.breakupReason}）` : "";
    return base + xPart;
  });

  return [
    "本季女性出演者（含玩家外的随机抽取名单，固定设定，禁止新增或篡改基调）：",
    ...lines,
  ].join("\n");
}
