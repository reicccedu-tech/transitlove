import { GameState } from "./GameState";
import { createEmptyDay1Save, loadDaySave, saveDaySave } from "@/lib/storage";
import { safeSetItem } from "@/lib/safeStorage";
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

const DAY_MANAGER_PHASE_KEY = "ai-transit-love:day-manager-phase";

function loadPersistedPhase(): { phase: DayPhase } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DAY_MANAGER_PHASE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { phase?: string };
    if (parsed.phase && DAY_PHASES.includes(parsed.phase as DayPhase)) {
      return { phase: parsed.phase as DayPhase };
    }
    return null;
  } catch {
    return null;
  }
}

export class DayManager {
  private gameState: GameState;
  private currentPhase: DayPhase;
  private phaseIndex: number;

  constructor() {
    this.gameState = GameState.getInstance();
    const saved = loadPersistedPhase();
    if (saved) {
      this.currentPhase = saved.phase;
      this.phaseIndex = DAY_PHASES.indexOf(saved.phase);
    } else {
      this.currentPhase = "morning";
      this.phaseIndex = 0;
    }
  }

  private persistPhase(): void {
    if (typeof window === "undefined") return;
    // F1：失败不静默——配额超限经 safeSetItem 浮出到 StorageErrorToast。
    safeSetItem(
      DAY_MANAGER_PHASE_KEY,
      JSON.stringify({ phase: this.currentPhase }),
    );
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
      this.persistPhase();
      return this.currentPhase;
    }
    return null;
  }

  public resetPhase(): void {
    this.currentPhase = "morning";
    this.phaseIndex = 0;
    this.persistPhase();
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
      // 无前日存档兜底时仍能给到正确的对X初始心动（30-50 随机区间）。
      const selectedX = this.gameState.getGame()?.ex?.selectedMaleCast;
      const newSave = createEmptyDay1Save(currentDay + 1, selectedX);

      const prevSave =
        this.gameState.getDaySave(currentDay) ?? loadDaySave(currentDay);
      if (prevSave) {
        // P0 修复（E2b 冒烟发现）：属性必须跨天结转（docs/04 属性 21 天累积）。
        // 此前只结转 heartSignalHistory，stats 被重置为随机初值、对X心动每天归 0。
        // changeLedger 按设计跨天清零（不结转）；flags 结转供次日提示词/UI 读取。
        newSave.stats = {
          ...prevSave.stats,
          heart: { ...prevSave.stats.heart },
          currentDay: currentDay + 1,
        };
        newSave.flags = prevSave.flags;
        // B1 修复：心动短信历史跨日累计保留。
        if (prevSave.heartSignalHistory?.length) {
          newSave.heartSignalHistory = [...prevSave.heartSignalHistory];
        }
      }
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
    this.persistPhase();
  }

  public advanceToPostShow(): void {
    this.currentPhase = "postShow";
    this.phaseIndex = DAY_PHASES.indexOf("postShow");
    this.persistPhase();
  }

  public isPostShow(): boolean {
    return this.currentPhase === "postShow";
  }
}
