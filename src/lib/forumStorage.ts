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

  window.localStorage.setItem(FORUM_STORAGE_KEY, JSON.stringify(state));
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

export function addComment(postId: string, author: string, content: string): ForumState {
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

  return mockPosts.map((mock) => createPost(day, mock.title, mock.content, "热心观众", mock.effects));
}

function getRandomCastName(): string {
  const names = ["金泳勋", "李贤在", "李柱延", "池昌民(Q)", "金善旴", "孙英宰(Eric)", "玩家"];
  return names[Math.floor(Math.random() * names.length)];
}