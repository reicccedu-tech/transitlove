import { GameState } from "./GameState";
import { GlobalStats, deriveHighestHeartTarget } from "./GameState";
import { DayStats, HeartMap } from "@/types/dayTypes";
import {
  applyDefendedStatChanges,
  applySwingSettlement,
  DefendedApplyResult,
  ForcedOptions,
} from "./attributeEngine";

/**
 * 属性变化提案（A2 单轨化）。
 * 心动值按人记录：`heart` 是 { 男嘉宾规范名 -> 增量 } 的偏差表。
 * 其余标量统一 0-100 单轨；玩家侧 vulnerability 已删除。
 */
export interface AttributeChange {
  heart?: HeartMap;
  trust?: number;
  jealousy?: number;
  emotionalEnergy?: number;
  xIntel?: number;
  audienceAffinity?: number;
}

export class AttributeUpdater {
  private gameState: GameState;

  constructor() {
    this.gameState = GameState.getInstance();
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
  }

  /**
   * 将心动值增量表合并进当前心动值表（按人累加），统一截断到 0-100。
   * 不修改入参，返回新表。
   */
  private applyHeartChanges(current: HeartMap, changes?: HeartMap): HeartMap {
    const next: HeartMap = { ...current };
    if (!changes) {
      return next;
    }
    for (const [name, delta] of Object.entries(changes)) {
      const base = next[name] ?? 0;
      next[name] = this.clamp(base + (delta ?? 0), 0, 100);
    }
    return next;
  }

  public updateGlobalStats(changes: Partial<GlobalStats>): GlobalStats {
    const current = this.gameState.getGlobalStats();

    const updated: GlobalStats = {
      heart: this.applyHeartChanges(current.heart, changes.heart),
      trust: this.clamp(current.trust + (changes.trust ?? 0), 0, 100),
      jealousy: this.clamp(current.jealousy + (changes.jealousy ?? 0), 0, 100),
      emotionalEnergy: this.clamp(
        current.emotionalEnergy + (changes.emotionalEnergy ?? 0),
        0,
        100,
      ),
      xIntel: this.clamp(current.xIntel + (changes.xIntel ?? 0), 0, 100),
      audienceAffinity: this.clamp(
        current.audienceAffinity + (changes.audienceAffinity ?? 0),
        0,
        100,
      ),
    };

    this.gameState.updateGlobalStats(updated);
    return updated;
  }

  public updateDayStats(
    day: number,
    changes: Partial<DayStats>,
  ): DayStats | null {
    const daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      return null;
    }

    const updated = this.applyStatChanges(daySave.stats, changes);

    daySave.stats = updated;
    this.gameState.setDaySave(day, daySave);

    return updated;
  }

  public applyStatChanges(
    dayStats: DayStats,
    changes: Partial<DayStats>,
  ): DayStats {
    const heart = this.applyHeartChanges(dayStats.heart, changes.heart);

    return {
      currentDay: dayStats.currentDay,
      heart,
      emotionalEnergy: this.clamp(
        dayStats.emotionalEnergy + (changes.emotionalEnergy ?? 0),
        0,
        100,
      ),
      xIntel: this.clamp(dayStats.xIntel + (changes.xIntel ?? 0), 0, 100),
      audienceAffinity: this.clamp(
        dayStats.audienceAffinity + (changes.audienceAffinity ?? 0),
        0,
        100,
      ),
      trust: this.clamp(dayStats.trust + (changes.trust ?? 0), 0, 100),
      jealousy: this.clamp(dayStats.jealousy + (changes.jealousy ?? 0), 0, 100),
      // 最高心动对象始终由心动值表派生，忽略外部传入。
      highestAffectionTarget: deriveHighestHeartTarget(heart),
    };
  }

  /**
   * A3 防御管线入口：AI/事件提出的 statChanges 经五步防御管线
   * （schema 校验→单笔区间截断→账本裁剪→forced 豁免→clamp+审计）落到当日存档，
   * 同时更新当日账本与派生阈值标志。所有 AI 生成的数值变化都应走此入口而非裸 applyStatChanges。
   *
   * @param day     目标天
   * @param changes Partial<DayStats> 增量提案
   * @param opts    强制事件标注（撞见/约会拒绝/被忽视/约会日暧昧高峰等）
   * @returns 结算结果（含审计日志）；目标天不存在返回 null
   */
  public applyAiStatChanges(
    day: number,
    changes: Partial<DayStats>,
    opts?: ForcedOptions,
  ): DefendedApplyResult | null {
    const daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      return null;
    }

    const result = applyDefendedStatChanges(
      daySave.stats,
      daySave.changeLedger,
      changes,
      opts,
    );

    daySave.stats = result.stats;
    daySave.changeLedger = result.ledger;
    daySave.flags = result.flags;
    this.gameState.setDaySave(day, daySave);

    return result;
  }

  /**
   * 摇摆周期结算（Day7/14/21）：对多人心动≥60 的摇摆状态走 forced 通道扣 5 能量。
   * 应在日终结算时调用一次；非结算日 / 不摇摆为无副作用。
   */
  public settleSwing(day: number): DefendedApplyResult | null {
    const daySave = this.gameState.getDaySave(day);
    if (!daySave) {
      return null;
    }

    const result = applySwingSettlement(
      daySave.stats,
      daySave.changeLedger,
      day,
    );

    daySave.stats = result.stats;
    daySave.changeLedger = result.ledger;
    daySave.flags = result.flags;
    this.gameState.setDaySave(day, daySave);

    return result;
  }
}
