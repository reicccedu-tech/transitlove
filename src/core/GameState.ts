import { GameSave } from "@/types/game";
import { DaySave, DayStats } from "@/types/dayTypes";

export interface GameStateData {
  game: GameSave | null;
  currentDay: number;
  daySaves: Map<number, DaySave>;
  globalStats: GlobalStats;
}

export interface GlobalStats {
  affection: number;
  trust: number;
  vulnerability: number;
  jealousy: number;
  emotionalEnergy: number;
  xIntel: number;
  audienceAffinity: number;
}

export const DEFAULT_GLOBAL_STATS: GlobalStats = {
  affection: 50,
  trust: 50,
  vulnerability: 40,
  jealousy: 0,
  emotionalEnergy: 80,
  xIntel: 0,
  audienceAffinity: 50,
};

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