import { getMaleCastNames } from "@/lib/characterRegistry";
import { safeSetItem } from "@/lib/safeStorage";

export interface ClueEntry {
  id: string;
  day: number;
  source: string;
  target: string;
  description: string;
  confidence: number;
  timestamp: string;
  clueType: "weak" | "medium" | "strong";
}

export interface XRelationship {
  person: string;
  xName: string;
  isPlayerX: boolean;
}

export interface XSystemState {
  xRelationships: XRelationship[];
  clues: ClueEntry[];
  xClueLevel: number;
}

const X_SYSTEM_STORAGE_KEY = "ai-transit-love:x-system";

export function createEmptyXSystemState(): XSystemState {
  return {
    xRelationships: [],
    clues: [],
    xClueLevel: 0,
  };
}

export function loadXSystemState(): XSystemState {
  if (typeof window === "undefined") {
    return createEmptyXSystemState();
  }

  const raw = window.localStorage.getItem(X_SYSTEM_STORAGE_KEY);
  if (!raw) {
    return createEmptyXSystemState();
  }

  try {
    const parsed = JSON.parse(raw) as XSystemState;
    return {
      xRelationships: parsed.xRelationships ?? [],
      clues: parsed.clues ?? [],
      xClueLevel: parsed.xClueLevel ?? 0,
    };
  } catch {
    return createEmptyXSystemState();
  }
}

export function saveXSystemState(state: XSystemState) {
  if (typeof window === "undefined") {
    return;
  }

  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(X_SYSTEM_STORAGE_KEY, JSON.stringify(state));
}

export function initializeXRelationships(playerXName: string): XSystemState {
  const state = createEmptyXSystemState();

  const castNames = getMaleCastNames();

  const otherXNames = [...castNames];
  const playerIndex = otherXNames.indexOf(playerXName);
  if (playerIndex !== -1) {
    otherXNames.splice(playerIndex, 1);
  }

  state.xRelationships = castNames.map((name) => ({
    person: name,
    xName: name === playerXName ? "玩家" : getRandomX(otherXNames),
    isPlayerX: name === playerXName,
  }));

  saveXSystemState(state);
  return state;
}

function getRandomX(names: string[]): string {
  if (names.length === 0) return "";
  return names[Math.floor(Math.random() * names.length)];
}

export function addXClue(
  day: number,
  source: string,
  target: string,
  description: string,
  clueType: "weak" | "medium" | "strong" = "weak",
): XSystemState {
  const state = loadXSystemState();

  const confidence = clueType === "weak" ? 20 : clueType === "medium" ? 40 : 60;

  const newClue: ClueEntry = {
    id: `${day}-${Date.now()}`,
    day,
    source,
    target,
    description,
    confidence,
    timestamp: new Date().toISOString(),
    clueType,
  };

  state.clues.push(newClue);

  const totalConfidence = state.clues.reduce(
    (sum, clue) => sum + clue.confidence,
    0,
  );
  state.xClueLevel = Math.min(
    Math.floor(totalConfidence / state.clues.length),
    100,
  );

  saveXSystemState(state);
  return state;
}

export function getCluesByDay(day: number): ClueEntry[] {
  const state = loadXSystemState();
  return state.clues.filter((clue) => clue.day === day);
}

export function getCluesForTarget(target: string): ClueEntry[] {
  const state = loadXSystemState();
  return state.clues.filter((clue) => clue.target === target);
}

export function getXClueLevel(): number {
  const state = loadXSystemState();
  return state.xClueLevel;
}

export function getXForPerson(personName: string): string | null {
  const state = loadXSystemState();
  const relationship = state.xRelationships.find(
    (r) => r.person === personName,
  );
  return relationship?.xName ?? null;
}

export function isPlayerX(personName: string): boolean {
  const state = loadXSystemState();
  const relationship = state.xRelationships.find(
    (r) => r.person === personName,
  );
  return relationship?.isPlayerX ?? false;
}

export function getDailyClueCount(day: number): number {
  const state = loadXSystemState();
  return state.clues.filter((clue) => clue.day === day).length;
}

export function canAddClue(day: number): boolean {
  const dailyLimit = getDailyClueLimit(day);
  return getDailyClueCount(day) < dailyLimit;
}

export function getDailyClueLimit(day: number): number {
  if (day >= 1 && day <= 7) return 1;
  if (day >= 8 && day <= 13) return 2;
  if (day === 14) return 3;
  if (day >= 15 && day <= 21) return 2;
  return 1;
}

export function getClueTypeForDay(day: number): "weak" | "medium" | "strong" {
  if (day >= 1 && day <= 7) return "weak";
  if (day >= 8 && day <= 13) return "medium";
  if (day >= 14) return "strong";
  return "weak";
}
