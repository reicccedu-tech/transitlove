import { safeSetItem } from "./safeStorage";

export interface PostShowData {
  playerChoices: PlayerChoice[];
  xRevealResult: XRevealResult | null;
  observationHighlights: ObservationHighlight[];
  forumHighlights: ForumHighlight[];
  finalCouple: FinalCouple | null;
  relationshipSummary: string;
  fanReactions: FanReaction[];
  attributeHistory: AttributeSnapshot[];
  epilogueNarrative: string;
  /** E3：四阶段后日谈（逐段解锁生成）。additive，旧档自然缺省。 */
  postShowPhases?: import("./postShowPhases").PostShowPhaseEntry[];
  /** E3：番外（X 未公开采访 / 恋爱账号）。 */
  postShowExtras?: import("./postShowPhases").PostShowExtraEntry[];
  /** E3：玩家是否开通恋爱账号（番外前置开关）。 */
  romanceAccountEnabled?: boolean;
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

export interface AttributeSnapshot {
  day: number;
  /** 当日最高心动值（由心动值表派生，0-100）。 */
  topHeart: number;
  /** 当日最高心动对象的规范名。 */
  topHeartTarget: string;
  emotionalEnergy: number;
  trust: number;
  jealousy: number;
  audienceAffinity: number;
  xIntel: number;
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
    attributeHistory: [],
    epilogueNarrative: "",
    postShowPhases: [],
    postShowExtras: [],
    romanceAccountEnabled: false,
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
      attributeHistory: parsed.attributeHistory ?? [],
      epilogueNarrative: parsed.epilogueNarrative ?? "",
      postShowPhases: parsed.postShowPhases ?? [],
      postShowExtras: parsed.postShowExtras ?? [],
      romanceAccountEnabled: parsed.romanceAccountEnabled ?? false,
    };
  } catch {
    return createEmptyPostShowData();
  }
}

export function savePostShowData(data: PostShowData) {
  if (typeof window === "undefined") {
    return;
  }

  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(POST_SHOW_STORAGE_KEY, JSON.stringify(data));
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

export function addObservationHighlight(
  highlight: ObservationHighlight,
): PostShowData {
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

export function addAttributeSnapshot(
  snapshot: AttributeSnapshot,
): PostShowData {
  const data = loadPostShowData();
  // Avoid duplicate entries for the same day
  data.attributeHistory = data.attributeHistory.filter(
    (s) => s.day !== snapshot.day,
  );
  data.attributeHistory.push(snapshot);
  data.attributeHistory.sort((a, b) => a.day - b.day);
  savePostShowData(data);
  return data;
}

export function setEpilogueNarrative(narrative: string): PostShowData {
  const data = loadPostShowData();
  data.epilogueNarrative = narrative;
  savePostShowData(data);
  return data;
}

export function setPostShowPhaseEntry(
  entry: import("./postShowPhases").PostShowPhaseEntry,
): PostShowData {
  const data = loadPostShowData();
  const phases = data.postShowPhases ?? [];
  data.postShowPhases = [
    ...phases.filter((p) => p.id !== entry.id),
    entry,
  ];
  if (entry.id === "finale1y") {
    data.epilogueNarrative = entry.narrative;
  }
  savePostShowData(data);
  return data;
}

export function setPostShowExtraEntry(
  entry: import("./postShowPhases").PostShowExtraEntry,
): PostShowData {
  const data = loadPostShowData();
  const extras = data.postShowExtras ?? [];
  data.postShowExtras = [
    ...extras.filter((e) => e.id !== entry.id),
    entry,
  ];
  savePostShowData(data);
  return data;
}

export function setRomanceAccountEnabled(enabled: boolean): PostShowData {
  const data = loadPostShowData();
  data.romanceAccountEnabled = enabled;
  savePostShowData(data);
  return data;
}
