import { safeSetItem } from "./safeStorage";

export interface ObservationEffects {
  audienceAffinity?: number;
  emotionalEnergy?: number;
  trust?: number;
  vulnerability?: number;
}

export interface ObservationEntry {
  day: number;
  guestName: string;
  comment: string;
  timestamp: string;
  effects?: ObservationEffects;
}

export interface ObservationRoom {
  entries: ObservationEntry[];
}

const OBSERVATION_STORAGE_KEY = "ai-transit-love:observation-room";

export function createEmptyObservationRoom(): ObservationRoom {
  return {
    entries: [],
  };
}

export function loadObservationRoom(): ObservationRoom {
  if (typeof window === "undefined") {
    return createEmptyObservationRoom();
  }

  const raw = window.localStorage.getItem(OBSERVATION_STORAGE_KEY);
  if (!raw) {
    return createEmptyObservationRoom();
  }

  try {
    const parsed = JSON.parse(raw) as ObservationRoom;
    return {
      entries: parsed.entries ?? [],
    };
  } catch {
    return createEmptyObservationRoom();
  }
}

export function saveObservationRoom(room: ObservationRoom) {
  if (typeof window === "undefined") {
    return;
  }

  // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
  safeSetItem(OBSERVATION_STORAGE_KEY, JSON.stringify(room));
}

export function addObservationEntry(entry: ObservationEntry): ObservationRoom {
  const room = loadObservationRoom();
  room.entries.push({
    ...entry,
    timestamp: entry.timestamp || new Date().toISOString(),
  });
  saveObservationRoom(room);
  return room;
}

export function getObservationsByDay(day: number): ObservationEntry[] {
  const room = loadObservationRoom();
  return room.entries.filter((entry) => entry.day === day);
}

export function getLatestObservations(count: number = 5): ObservationEntry[] {
  const room = loadObservationRoom();
  return room.entries.slice().reverse().slice(0, count);
}
