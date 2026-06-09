import { GameState } from "./GameState";
import { GlobalStats } from "./GameState";
import { DayStats } from "@/types/dayTypes";

export interface AttributeChange {
  affection?: number;
  trust?: number;
  vulnerability?: number;
  jealousy?: number;
  emotionalEnergy?: number;
  xIntel?: number;
  audienceAffinity?: number;
  xAffection?: number;
}

export class AttributeUpdater {
  private gameState: GameState;

  constructor() {
    this.gameState = GameState.getInstance();
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }

  public updateGlobalStats(changes: Partial<GlobalStats>): GlobalStats {
    const current = this.gameState.getGlobalStats();
    
    const updated: GlobalStats = {
      affection: this.clamp(current.affection + (changes.affection ?? 0), 0, 100),
      trust: this.clamp(current.trust + (changes.trust ?? 0), 0, 100),
      vulnerability: this.clamp(current.vulnerability + (changes.vulnerability ?? 0), 0, 100),
      jealousy: this.clamp(current.jealousy + (changes.jealousy ?? 0), 0, 100),
      emotionalEnergy: this.clamp(current.emotionalEnergy + (changes.emotionalEnergy ?? 0), 0, 100),
      xIntel: this.clamp(current.xIntel + (changes.xIntel ?? 0), 0, 100),
      audienceAffinity: this.clamp(current.audienceAffinity + (changes.audienceAffinity ?? 0), 0, 100),
    };

    this.gameState.updateGlobalStats(updated);
    return updated;
  }

  public updateDayStats(day: number, changes: Partial<DayStats>): DayStats | null {
    const daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      return null;
    }

    const current = daySave.stats;
    const updated: DayStats = {
      currentDay: current.currentDay,
      xAffection: this.clamp(current.xAffection + (changes.xAffection ?? 0), 0, 10),
      emotionalEnergy: this.clamp(current.emotionalEnergy + (changes.emotionalEnergy ?? 0), 0, 100),
      xIntel: this.clamp(current.xIntel + (changes.xIntel ?? 0), 0, 100),
      audienceAffinity: this.clamp(current.audienceAffinity + (changes.audienceAffinity ?? 0), 0, 100),
      trust: this.clamp(current.trust + (changes.trust ?? 0), 0, 100),
      vulnerability: this.clamp(current.vulnerability + (changes.vulnerability ?? 0), 0, 100),
      jealousy: this.clamp(current.jealousy + (changes.jealousy ?? 0), 0, 100),
      highestAffectionTarget: changes.highestAffectionTarget ?? current.highestAffectionTarget,
    };

    daySave.stats = updated;
    this.gameState.setDaySave(day, daySave);

    return updated;
  }

  public applyStatChanges(dayStats: DayStats, changes: Partial<DayStats>): DayStats {
    return {
      currentDay: dayStats.currentDay,
      xAffection: this.clamp(dayStats.xAffection + (changes.xAffection ?? 0), 0, 10),
      emotionalEnergy: this.clamp(dayStats.emotionalEnergy + (changes.emotionalEnergy ?? 0), 0, 100),
      xIntel: this.clamp(dayStats.xIntel + (changes.xIntel ?? 0), 0, 100),
      audienceAffinity: this.clamp(dayStats.audienceAffinity + (changes.audienceAffinity ?? 0), 0, 100),
      trust: this.clamp(dayStats.trust + (changes.trust ?? 0), 0, 100),
      vulnerability: this.clamp(dayStats.vulnerability + (changes.vulnerability ?? 0), 0, 100),
      jealousy: this.clamp(dayStats.jealousy + (changes.jealousy ?? 0), 0, 100),
      highestAffectionTarget: changes.highestAffectionTarget ?? dayStats.highestAffectionTarget,
    };
  }

  public syncDayToGlobal(day: number): void {
    const daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      return;
    }

    const dayStats = daySave.stats;
    const globalUpdates: Partial<GlobalStats> = {
      affection: dayStats.xAffection * 10,
      trust: dayStats.trust,
      vulnerability: dayStats.vulnerability,
      jealousy: dayStats.jealousy,
      emotionalEnergy: dayStats.emotionalEnergy,
      xIntel: dayStats.xIntel,
      audienceAffinity: dayStats.audienceAffinity,
    };

    this.updateGlobalStats(globalUpdates);
  }

  public syncGlobalToDay(day: number): void {
    const daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      return;
    }

    const globalStats = this.gameState.getGlobalStats();
    const dayUpdates: Partial<DayStats> = {
      xAffection: Math.floor(globalStats.affection / 10),
      trust: globalStats.trust,
      vulnerability: globalStats.vulnerability,
      jealousy: globalStats.jealousy,
      emotionalEnergy: globalStats.emotionalEnergy,
      xIntel: globalStats.xIntel,
      audienceAffinity: globalStats.audienceAffinity,
    };

    this.updateDayStats(day, dayUpdates);
  }
}