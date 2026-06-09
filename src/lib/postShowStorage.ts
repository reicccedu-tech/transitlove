export interface PostShowData {
  playerChoices: PlayerChoice[];
  xRevealResult: XRevealResult | null;
  observationHighlights: ObservationHighlight[];
  forumHighlights: ForumHighlight[];
  finalCouple: FinalCouple | null;
  relationshipSummary: string;
  fanReactions: FanReaction[];
}

export interface PlayerChoice {
  day: number;
  type: "message" | "date" | "interview" | "action";
  description: string;
  timestamp: string;
}

export interface XRevealResult {
  playerX: string;
  allRelationships: { person: string; xName: string }[];
  revealedDay: number;
}

export interface ObservationHighlight {
  day: number;
  guestName: string;
  comment: string;
}

export interface ForumHighlight {
  day: number;
  title: string;
  content: string;
  likes: number;
}

export interface FinalCouple {
  playerChoice: string;
  mutualChoice: boolean;
  relationshipType: "couple" | "friend" | "single";
}

export interface FanReaction {
  id: string;
  type: "comment" | "like" | "share" | "emoji";
  content: string;
  timestamp: string;
}

const POST_SHOW_STORAGE_KEY = "ai-transit-love:post-show";

export function createEmptyPostShowData(): PostShowData {
  return {
    playerChoices: [],
    xRevealResult: null,
    observationHighlights: [],
    forumHighlights: [],
    finalCouple: null,
    relationshipSummary: "",
    fanReactions: [],
  };
}

export function loadPostShowData(): PostShowData {
  if (typeof window === "undefined") {
    return createEmptyPostShowData();
  }

  const raw = window.localStorage.getItem(POST_SHOW_STORAGE_KEY);
  if (!raw) {
    return createEmptyPostShowData();
  }

  try {
    const parsed = JSON.parse(raw) as PostShowData;
    return {
      playerChoices: parsed.playerChoices ?? [],
      xRevealResult: parsed.xRevealResult ?? null,
      observationHighlights: parsed.observationHighlights ?? [],
      forumHighlights: parsed.forumHighlights ?? [],
      finalCouple: parsed.finalCouple ?? null,
      relationshipSummary: parsed.relationshipSummary ?? "",
      fanReactions: parsed.fanReactions ?? [],
    };
  } catch {
    return createEmptyPostShowData();
  }
}

export function savePostShowData(data: PostShowData) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(POST_SHOW_STORAGE_KEY, JSON.stringify(data));
}

export function addPlayerChoice(choice: PlayerChoice): PostShowData {
  const data = loadPostShowData();
  data.playerChoices.push(choice);
  savePostShowData(data);
  return data;
}

export function setXRevealResult(result: XRevealResult): PostShowData {
  const data = loadPostShowData();
  data.xRevealResult = result;
  savePostShowData(data);
  return data;
}

export function addObservationHighlight(highlight: ObservationHighlight): PostShowData {
  const data = loadPostShowData();
  data.observationHighlights.push(highlight);
  savePostShowData(data);
  return data;
}

export function addForumHighlight(highlight: ForumHighlight): PostShowData {
  const data = loadPostShowData();
  data.forumHighlights.push(highlight);
  savePostShowData(data);
  return data;
}

export function setFinalCouple(couple: FinalCouple): PostShowData {
  const data = loadPostShowData();
  data.finalCouple = couple;
  savePostShowData(data);
  return data;
}

export function setRelationshipSummary(summary: string): PostShowData {
  const data = loadPostShowData();
  data.relationshipSummary = summary;
  savePostShowData(data);
  return data;
}

export function addFanReaction(reaction: FanReaction): PostShowData {
  const data = loadPostShowData();
  data.fanReactions.push(reaction);
  savePostShowData(data);
  return data;
}

export function generateMockPostShowData(): PostShowData {
  const castNames = ["金泳勋", "李贤在", "李柱延", "池昌民(Q)", "金善旴", "孙英宰(Eric)"];
  const randomCast = castNames[Math.floor(Math.random() * castNames.length)];
  
  return {
    playerChoices: [
      { day: 1, type: "message", description: "给金泳勋发送了心动短信", timestamp: "2024-01-01T10:00:00" },
      { day: 3, type: "date", description: "与李贤在进行了首次约会", timestamp: "2024-01-03T14:00:00" },
      { day: 7, type: "action", description: "在真心话游戏中选择了诚实回答", timestamp: "2024-01-07T20:00:00" },
      { day: 10, type: "message", description: "给李柱延发送了心动短信", timestamp: "2024-01-10T22:00:00" },
      { day: 14, type: "action", description: "X身份公开：你的前任是金泳勋", timestamp: "2024-01-14T18:00:00" },
      { day: 17, type: "date", description: "与金泳勋进行了最后的约会", timestamp: "2024-01-17T15:00:00" },
      { day: 21, type: "action", description: "最终选择：金泳勋", timestamp: "2024-01-21T23:00:00" },
    ],
    xRevealResult: {
      playerX: randomCast,
      allRelationships: castNames.map((name) => ({
        person: name,
        xName: name === randomCast ? "玩家" : castNames[(castNames.indexOf(name) + 1) % castNames.length],
      })),
      revealedDay: 14,
    },
    observationHighlights: [
      { day: 5, guestName: "张嘉宾", comment: "玩家今天的表现真的很真诚！" },
      { day: 10, guestName: "李嘉宾", comment: "感觉玩家和金泳勋之间有微妙的化学反应" },
      { day: 14, guestName: "王嘉宾", comment: "X公开日太震撼了！没想到会是这样的结果" },
      { day: 21, guestName: "刘嘉宾", comment: "最终选择真的让人感动" },
    ],
    forumHighlights: [
      { day: 10, title: "玩家和金泳勋太甜了", content: "我磕到了！", likes: 1280 },
      { day: 14, title: "X公开日讨论", content: "谁是你的X？快来投票！", likes: 2560 },
      { day: 21, title: "最终选择预测", content: "我赌玩家选金泳勋！", likes: 3120 },
    ],
    finalCouple: {
      playerChoice: randomCast,
      mutualChoice: Math.random() > 0.3,
      relationshipType: "couple",
    },
    relationshipSummary: "你在《换乘恋爱》中经历了一段难忘的旅程。从初次相遇的紧张，到逐渐熟悉后的心动，再到X身份公开时的震撼，每一步都充满了情感的起伏。最终，你选择了" + randomCast + "，这段关系将成为你人生中珍贵的回忆。",
    fanReactions: [
      { id: "1", type: "comment", content: "太感动了！恭喜你们！", timestamp: "2024-01-22T00:00:00" },
      { id: "2", type: "emoji", content: "🥰", timestamp: "2024-01-22T00:01:00" },
      { id: "3", type: "comment", content: "从第一期就开始磕，终于成了！", timestamp: "2024-01-22T00:02:00" },
      { id: "4", type: "like", content: "点赞支持", timestamp: "2024-01-22T00:03:00" },
      { id: "5", type: "comment", content: "希望你们能一直幸福下去", timestamp: "2024-01-22T00:05:00" },
    ],
  };
}