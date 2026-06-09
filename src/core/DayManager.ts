import { GameState } from "./GameState";
import { createEmptyDay1Save, loadDaySave, saveDaySave } from "@/lib/storage";
import { DaySave } from "@/types/dayTypes";

export type DayPhase =
  | "morning"
  | "dailyInteraction"
  | "task"
  | "date"
  | "dinner"
  | "heartSignal"
  | "interview"
  | "summary"
  | "finalChoice"
  | "postShow"
  | "end";

export const DAY_PHASES: DayPhase[] = [
  "morning",
  "dailyInteraction",
  "task",
  "date",
  "dinner",
  "heartSignal",
  "interview",
  "summary",
  "finalChoice",
  "postShow",
  "end",
];

export class DayManager {
  private gameState: GameState;
  private currentPhase: DayPhase;
  private phaseIndex: number;

  constructor() {
    this.gameState = GameState.getInstance();
    this.currentPhase = "morning";
    this.phaseIndex = 0;
  }

  public getCurrentPhase(): DayPhase {
    return this.currentPhase;
  }

  public getPhaseIndex(): number {
    return this.phaseIndex;
  }

  public getTotalPhases(): number {
    return DAY_PHASES.length;
  }

  public advancePhase(): DayPhase | null {
    if (this.phaseIndex < DAY_PHASES.length - 1) {
      this.phaseIndex++;
      this.currentPhase = DAY_PHASES[this.phaseIndex];
      return this.currentPhase;
    }
    return null;
  }

  public resetPhase(): void {
    this.currentPhase = "morning";
    this.phaseIndex = 0;
  }

  public getCurrentDay(): number {
    return this.gameState.getCurrentDay();
  }

  public advanceDay(): boolean {
    const currentDay = this.gameState.getCurrentDay();
    if (currentDay >= 21) {
      return false;
    }

    this.gameState.setCurrentDay(currentDay + 1);
    this.resetPhase();

    const existingSave = this.gameState.getDaySave(currentDay + 1);
    if (!existingSave) {
      const newSave = createEmptyDay1Save(currentDay + 1);
      this.gameState.setDaySave(currentDay + 1, newSave);
      saveDaySave(newSave);
    }

    return true;
  }

  public hasNextDay(): boolean {
    return this.gameState.getCurrentDay() < 21;
  }

  public loadDay(day: number): boolean {
    if (day < 1 || day > 21) {
      return false;
    }

    let daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      const loaded = loadDaySave(day);
      daySave = loaded ?? createEmptyDay1Save(day);
      this.gameState.setDaySave(day, daySave);
    }

    this.gameState.setCurrentDay(day);
    saveDaySave(daySave);
    this.resetPhase();

    return true;
  }

  public getDaySave(day: number): DaySave | undefined {
    return this.gameState.getDaySave(day);
  }

  public setDaySave(day: number, save: DaySave): void {
    this.gameState.setDaySave(day, save);
    if (day === this.gameState.getCurrentDay()) {
      saveDaySave(save);
    }
  }

  public getPhaseName(phase: DayPhase): string {
    const names: Record<DayPhase, string> = {
      morning: "晨间状态",
      dailyInteraction: "日常互动",
      task: "节目任务",
      date: "约会事件",
      dinner: "晚餐互动",
      heartSignal: "心动短信",
      interview: "夜间采访",
      summary: "日终总结",
      finalChoice: "最终选择",
      postShow: "后日谈",
      end: "结束",
    };
    return names[phase];
  }

  public isFinalDay(): boolean {
    return this.gameState.getCurrentDay() >= 21;
  }

  public advanceToFinalChoice(): void {
    this.currentPhase = "finalChoice";
    this.phaseIndex = DAY_PHASES.indexOf("finalChoice");
  }

  public advanceToPostShow(): void {
    this.currentPhase = "postShow";
    this.phaseIndex = DAY_PHASES.indexOf("postShow");
  }

  public isPostShow(): boolean {
    return this.currentPhase === "postShow";
  }
}
