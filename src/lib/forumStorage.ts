import { getMaleCastNames } from "@/lib/characterRegistry";
import { safeSetItem } from "./safeStorage";

// ===== P2-3 论坛昵称多样化 =====

export const STYLE_DOUYUAN = "douyuan";
export const STYLE_WEIBO = "weibo";
export const STYLE_DANMAKU = "danmaku";

export type NicknameStyle =
  | typeof STYLE_DOUYUAN
  | typeof STYLE_WEIBO
  | typeof STYLE_DANMAKU;

export type NicknameEntry = {
  name: string;
  style: NicknameStyle;
};

/**
 * 论坛昵称池（P2-3）：3 种风格，50+ 条，每类 15+。
 * 来源：一测报告建议（豆瓣/论坛风、微博超话风、弹幕实时评论风）。
 */
export const NICKNAME_POOL: NicknameEntry[] = [
  // ===== 豆瓣小组风（文艺/细腻/分析倾向）=====
  { name: "月亮不营业", style: STYLE_DOUYUAN },
  { name: "今天也在嗑糖", style: STYLE_DOUYUAN },
  { name: "恋爱观察员小A", style: STYLE_DOUYUAN },
  { name: "深夜感性选手", style: STYLE_DOUYUAN },
  { name: "默默关注很久了", style: STYLE_DOUYUAN },
  { name: "理性嗑CP协会", style: STYLE_DOUYUAN },
  { name: "草莓味的夏天", style: STYLE_DOUYUAN },
  { name: "追更到凌晨三点", style: STYLE_DOUYUAN },
  { name: "信号接收中", style: STYLE_DOUYUAN },
  { name: "今天也在认真分析", style: STYLE_DOUYUAN },
  { name: "心动观察日记", style: STYLE_DOUYUAN },
  { name: "吃瓜群众但很认真", style: STYLE_DOUYUAN },
  { name: "细节控本控", style: STYLE_DOUYUAN },
  { name: "显微镜看综艺", style: STYLE_DOUYUAN },
  { name: "晚风与你", style: STYLE_DOUYUAN },
  { name: "正在输入中", style: STYLE_DOUYUAN },
  { name: "感情分析课代表", style: STYLE_DOUYUAN },

  // ===== 微博超话风（热情/短促/嗑CP倾向）=====
  { name: "甜到牙疼", style: STYLE_WEIBO },
  { name: "今天复合了吗", style: STYLE_WEIBO },
  { name: "啊啊啊啊啊", style: STYLE_WEIBO },
  { name: "kswlkswl", style: STYLE_WEIBO },
  { name: "锁死这对！！", style: STYLE_WEIBO },
  { name: "这是什么神仙剧情", style: STYLE_WEIBO },
  { name: "每日一糖打卡", style: STYLE_WEIBO },
  { name: "真情实感搞CP", style: STYLE_WEIBO },
  { name: "嘴角疯狂上扬", style: STYLE_WEIBO },
  { name: "躺在床上尖叫", style: STYLE_WEIBO },
  { name: "舍友问我为什么笑", style: STYLE_WEIBO },
  { name: "拜托你们在一起", style: STYLE_WEIBO },
  { name: "我不管我磕到了", style: STYLE_WEIBO },
  { name: "今天的糖分超标", style: STYLE_WEIBO },
  { name: "显微镜女孩来了", style: STYLE_WEIBO },
  { name: "555555太甜了", style: STYLE_WEIBO },
  { name: "超话签到第十天", style: STYLE_WEIBO },

  // ===== 弹幕/实时评论风（短促/口语/互动倾向）=====
  { name: "前排瓜子", style: STYLE_DANMAKU },
  { name: "笑死", style: STYLE_DANMAKU },
  { name: "这也太好嗑了", style: STYLE_DANMAKU },
  { name: "？？？", style: STYLE_DANMAKU },
  { name: "来了来了", style: STYLE_DANMAKU },
  { name: "这是我不付费能看的吗", style: STYLE_DANMAKU },
  { name: "哈哈哈笑死", style: STYLE_DANMAKU },
  { name: "好会啊", style: STYLE_DANMAKU },
  { name: "有点意思", style: STYLE_DANMAKU },
  { name: "我懂这种感觉", style: STYLE_DANMAKU },
  { name: "不对劲不对劲", style: STYLE_DANMAKU },
  { name: "上头了上头了", style: STYLE_DANMAKU },
  { name: "好甜好甜", style: STYLE_DANMAKU },
  { name: "？？？这是真的吗", style: STYLE_DANMAKU },
  { name: "我可以", style: STYLE_DANMAKU },
  { name: "属实有点浪漫", style: STYLE_DANMAKU },
  { name: "哈哈哈哈哈哈", style: STYLE_DANMAKU },
];

// 可用于注入提示词的风格说明映射
const STYLE_LABELS: Record<NicknameStyle, string> = {
  [STYLE_DOUYUAN]: "豆瓣小组风——文艺、细腻、分析倾向",
  [STYLE_WEIBO]: "微博超话风——热情、短促、嗑CP倾向",
  [STYLE_DANMAKU]: "弹幕实时评论风——短促、口语、互动倾向",
};

/**
 * 从指定风格（或全部）随机抽取一个昵称。
 * 不保证同一 session 内不重复（去重用 pickNicknamesForPost）。
 */
export function pickNickname(style?: NicknameStyle): string {
  const candidates = style
    ? NICKNAME_POOL.filter((n) => n.style === style)
    : NICKNAME_POOL;
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx].name;
}

/**
 * 为一条帖子抽取 count 个不重复昵称（发帖人 + 评论者）。
 * 使用 Fisher-Yates 洗牌保证同一组内无重复。
 */
export function pickNicknamesForPost(
  count: number,
  style?: NicknameStyle,
): string[] {
  const candidates = style
    ? NICKNAME_POOL.filter((n) => n.style === style)
    : [...NICKNAME_POOL];

  // Fisher-Yates 洗牌
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  return candidates
    .slice(0, Math.min(count, candidates.length))
    .map((n) => n.name);
}

/**
 * 构建提示词片段：告诉 AI 可用的昵称池。
 */
export function buildNicknamePoolPrompt(): string {
  const lines = [
    "论坛发帖人昵称池（请从以下昵称中选用，不要使用'热心观众'）：",
  ];
  for (const style of [
    STYLE_DOUYUAN,
    STYLE_WEIBO,
    STYLE_DANMAKU,
  ] as NicknameStyle[]) {
    const entries = NICKNAME_POOL.filter((n) => n.style === style);
    const names = entries.map((n) => n.name).join("、");
    lines.push(`【${STYLE_LABELS[style]}】${names}`);
  }
  lines.push("", "选择规则：");
  lines.push(
    "- 每条帖子的发帖人从池中随机选用一个昵称，同一帖子内各评论者昵称互不相同",
  );
  lines.push(
    "- 可以根据帖子内容风格选择相应风格的昵称（分析帖用豆瓣风、嗑CP用微博风、短评用弹幕风）",
  );
  return lines.join("\n");
}

export interface ForumPost {
  id: string;
  day: number;
  title: string;
  content: string;
  author: string;
  likes: number;
  comments: ForumComment[];
  createdAt: string;
  effects: ForumEffects;
  hotScore: number;
}

export interface ForumComment {
  id: string;
  author: string;
  content: string;
  likes: number;
  createdAt: string;
}

export interface ForumEffects {
  affection?: number;
  trust?: number;
  audienceAffinity?: number;
}

export interface ForumState {
  posts: ForumPost[];
}

const FORUM_STORAGE_KEY = "ai-transit-love:forum";

export function createEmptyForumState(): ForumState {
  return {
    posts: [],
  };
}

export function loadForumState(): ForumState {
  if (typeof window === "undefined") {
    return createEmptyForumState();
  }

  const raw = window.localStorage.getItem(FORUM_STORAGE_KEY);
  if (!raw) {
    return createEmptyForumState();
  }

  try {
    const parsed = JSON.parse(raw) as ForumState;
    return {
      posts: parsed.posts ?? [],
    };
  } catch {
    return createEmptyForumState();
  }
}

export function saveForumState(state: ForumState) {
  if (typeof window === "undefined") {
    return;
  }

  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(FORUM_STORAGE_KEY, JSON.stringify(state));
}

export function createPost(
  day: number,
  title: string,
  content: string,
  author: string = "匿名观众",
  effects: ForumEffects = {},
): ForumPost {
  return {
    id: `${day}-${Date.now()}`,
    day,
    title,
    content,
    author,
    likes: Math.floor(Math.random() * 50) + 10,
    comments: [],
    createdAt: new Date().toISOString(),
    effects,
    hotScore: Math.floor(Math.random() * 100),
  };
}

export function addPost(post: ForumPost): ForumState {
  const state = loadForumState();
  state.posts.push(post);
  saveForumState(state);
  return state;
}

export function addComment(
  postId: string,
  author: string,
  content: string,
): ForumState {
  const state = loadForumState();
  const post = state.posts.find((p) => p.id === postId);

  if (post) {
    post.comments.push({
      id: `${postId}-${Date.now()}`,
      author,
      content,
      likes: 0,
      createdAt: new Date().toISOString(),
    });
    post.hotScore += 10;
    saveForumState(state);
  }

  return state;
}

export function likePost(postId: string): ForumState {
  const state = loadForumState();
  const post = state.posts.find((p) => p.id === postId);

  if (post) {
    post.likes += 1;
    post.hotScore += 5;
    saveForumState(state);
  }

  return state;
}

export function likeComment(postId: string, commentId: string): ForumState {
  const state = loadForumState();
  const post = state.posts.find((p) => p.id === postId);

  if (post) {
    const comment = post.comments.find((c) => c.id === commentId);
    if (comment) {
      comment.likes += 1;
      saveForumState(state);
    }
  }

  return state;
}

export function getHotPosts(count: number = 10): ForumPost[] {
  const state = loadForumState();
  return state.posts
    .slice()
    .sort((a, b) => b.hotScore - a.hotScore)
    .slice(0, count);
}

export function getPostsByDay(day: number): ForumPost[] {
  const state = loadForumState();
  return state.posts.filter((p) => p.day === day);
}

export function getTotalLikes(): number {
  const state = loadForumState();
  return state.posts.reduce((sum, post) => sum + post.likes, 0);
}

export function getTotalPosts(): number {
  const state = loadForumState();
  return state.posts.length;
}

export function generateMockPosts(day: number): ForumPost[] {
  const mockPosts = [
    {
      title: `Day${day} 心动短信分析`,
      content: `今天的心动短信太精彩了！大家觉得谁和谁会成？`,
      effects: { audienceAffinity: 5 },
    },
    {
      title: `${getRandomCastName()} 的眼神杀`,
      content: `今天${getRandomCastName()}看${getRandomCastName()}的那个眼神！我磕到了！`,
      effects: { affection: 3 },
    },
    {
      title: `理性分析今天的局势`,
      content: `从今天的互动来看，感觉${getRandomCastName()}对玩家有点意思...`,
      effects: { trust: 4 },
    },
    {
      title: `姐妹们来聊聊`,
      content: `你们觉得玩家今天的表现怎么样？我觉得很真实！`,
      effects: { audienceAffinity: 3 },
    },
  ];

  return mockPosts.map((mock) =>
    createPost(day, mock.title, mock.content, pickNickname(), mock.effects),
  );
}

function getRandomCastName(): string {
  const names = [...getMaleCastNames(), "玩家"];
  return names[Math.floor(Math.random() * names.length)];
}
