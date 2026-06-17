import { GameSave } from "@/types/game";
import { DaySave, DayStats, HeartMap } from "@/types/dayTypes";

export interface GameStateData {
  game: GameSave | null;
  currentDay: number;
  daySaves: Map<number, DaySave>;
  globalStats: GlobalStats;
}

/**
 * 全局属性（A2 单轨化）。
 * - 心动值按人记录于 `heart`（0-100 单轨）。
 * - 旧的标量 `affection` 已废除为派生只读值，请用 `deriveAffection(heart)` 取代表值。
 * - 玩家侧 `vulnerability` 已删除（并入角色侧）。
 */
export interface GlobalStats {
  heart: HeartMap;
  trust: number;
  jealousy: number;
  emotionalEnergy: number;
  xIntel: number;
  audienceAffinity: number;
}

export const DEFAULT_GLOBAL_STATS: GlobalStats = {
  heart: {},
  trust: 50,
  jealousy: 0,
  emotionalEnergy: 80,
  xIntel: 0,
  audienceAffinity: 50,
};

/**
 * 派生的「代表性好感度」只读值：取心动值表中的最高值（空表为 0）。
 * 替代被废除的标量 GlobalStats.affection，仅供展示/兼容使用。
 */
export function deriveAffection(heart: HeartMap): number {
  const values = Object.values(heart ?? {});
  return values.length === 0 ? 0 : Math.max(...values);
}

/**
 * 派生的「最高心动对象」只读值：心动值最高者的规范名（空表为 ""）。
 */
export function deriveHighestHeartTarget(heart: HeartMap): string {
  let best = "";
  let max = -Infinity;
  for (const [name, value] of Object.entries(heart ?? {})) {
    if (value > max) {
      max = value;
      best = name;
    }
  }
  return best;
}

export class GameState {
  private static instance: GameState;
  private data: GameStateData;

  private constructor() {
    this.data = {
      game: null,
      currentDay: 1,
      daySaves: new Map(),
      globalStats: { ...DEFAULT_GLOBAL_STATS },
    };
  }

  public static getInstance(): GameState {
    if (!GameState.instance) {
      GameState.instance = new GameState();
    }
    return GameState.instance;
  }

  public getGame(): GameSave | null {
    return this.data.game;
  }

  public setGame(game: GameSave): void {
    this.data.game = game;
  }

  public getCurrentDay(): number {
    return this.data.currentDay;
  }

  public setCurrentDay(day: number): void {
    if (day >= 1 && day <= 21) {
      this.data.currentDay = day;
    }
  }

  public getDaySave(day: number): DaySave | undefined {
    return this.data.daySaves.get(day);
  }

  public setDaySave(day: number, save: DaySave): void {
    this.data.daySaves.set(day, save);
  }

  public getGlobalStats(): GlobalStats {
    return this.data.globalStats;
  }

  public updateGlobalStats(updates: Partial<GlobalStats>): void {
    this.data.globalStats = { ...this.data.globalStats, ...updates };
  }

  public getCurrentDayStats(): DayStats | null {
    const daySave = this.data.daySaves.get(this.data.currentDay);
    return daySave?.stats ?? null;
  }

  public reset(): void {
    this.data = {
      game: null,
      currentDay: 1,
      daySaves: new Map(),
      globalStats: { ...DEFAULT_GLOBAL_STATS },
    };
  }
}