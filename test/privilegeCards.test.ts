/**
 * B3 特权卡系统测试（core/PrivilegeCards.ts）。
 *
 * 覆盖：发放判定（概率/每日至多一张/持有上限）、FIFO 消耗、
 * 存取闭环与损坏数据降级。rng 全部注入，确定性运行。
 */
import { describe, it, expect } from "vitest";
import {
  PRIVILEGE_CARD_TYPES,
  PRIVILEGE_CARDS_STORAGE_KEY,
  CARD_GRANT_RATE,
  CARD_HOLD_CAP,
  loadPrivilegeCardStore,
  getUnusedCards,
  getUnusedCardCount,
  getCardsObtainedOnDay,
  getCardUsedOnDay,
  grantCard,
  rollDailyCardGrant,
  consumeCard,
} from "@/core/PrivilegeCards";

/** 依次返回给定值的确定性 rng（耗尽后重复最后一个值）。 */
function seqRng(...values: number[]) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe("B3 特权卡 · 发放判定 rollDailyCardGrant", () => {
  it("掷值低于概率阈值时发放一张卡，类型由第二次掷骰决定并落库", () => {
    // 第一掷 0.1 < CARD_GRANT_RATE 命中发放；第二掷 0.99 → 选最后一种卡型
    const card = rollDailyCardGrant(3, seqRng(0.1, 0.99));
    expect(card).not.toBeNull();
    expect(card!.type).toBe(PRIVILEGE_CARD_TYPES[PRIVILEGE_CARD_TYPES.length - 1]);
    expect(card!.obtainedDay).toBe(3);
    expect(card!.used).toBe(false);
    expect(getUnusedCardCount()).toBe(1);
    expect(getCardsObtainedOnDay(3)).toHaveLength(1);
  });

  it("掷值不低于概率阈值时不发放", () => {
    expect(rollDailyCardGrant(3, seqRng(CARD_GRANT_RATE))).toBeNull();
    expect(getUnusedCardCount()).toBe(0);
  });

  it("同一天至多发放一张：当日已发过则再掷必不发", () => {
    expect(rollDailyCardGrant(5, seqRng(0))).not.toBeNull();
    expect(rollDailyCardGrant(5, seqRng(0))).toBeNull();
    expect(getCardsObtainedOnDay(5)).toHaveLength(1);
  });

  it("未使用卡达到持有上限后不再发放", () => {
    for (let day = 1; day <= CARD_HOLD_CAP; day++) {
      expect(rollDailyCardGrant(day, seqRng(0))).not.toBeNull();
    }
    expect(getUnusedCardCount()).toBe(CARD_HOLD_CAP);
    expect(rollDailyCardGrant(CARD_HOLD_CAP + 1, seqRng(0))).toBeNull();
    // 消耗一张后恢复可发放
    consumeCard(CARD_HOLD_CAP + 1, "测试用途");
    expect(rollDailyCardGrant(CARD_HOLD_CAP + 2, seqRng(0))).not.toBeNull();
  });
});

describe("B3 特权卡 · 消耗 consumeCard", () => {
  it("按获得日 FIFO 消耗最早的未用卡并记录用途与使用日", () => {
    grantCard("匿名提问权", 2, seqRng(0.5));
    grantCard("指定约会权", 1, seqRng(0.5));
    const used = consumeCard(6, "指定明天和林屿单独约会");
    expect(used).not.toBeNull();
    expect(used!.obtainedDay).toBe(1);
    expect(used!.type).toBe("指定约会权");
    expect(used!.usedDay).toBe(6);
    expect(used!.usePlan).toBe("指定明天和林屿单独约会");
    expect(getUnusedCardCount()).toBe(1);
    expect(getCardUsedOnDay(6)!.id).toBe(used!.id);
  });

  it("无可用卡时返回 null（防御性兜底）", () => {
    expect(consumeCard(6, "任何用途")).toBeNull();
  });
});

describe("B3 特权卡 · 存取闭环与降级", () => {
  it("发放→读取 roundtrip 一致", () => {
    const card = grantCard("X线索卡", 7, seqRng(0.5));
    const store = loadPrivilegeCardStore();
    expect(store.cards).toHaveLength(1);
    expect(store.cards[0]).toMatchObject({
      id: card.id,
      type: "X线索卡",
      obtainedDay: 7,
      used: false,
    });
    expect(getUnusedCards()[0].id).toBe(card.id);
  });

  it("损坏的存储数据安全降级为空卡库", () => {
    window.localStorage.setItem(PRIVILEGE_CARDS_STORAGE_KEY, "{not-json");
    expect(loadPrivilegeCardStore().cards).toEqual([]);

    // 结构非法的条目被过滤
    window.localStorage.setItem(
      PRIVILEGE_CARDS_STORAGE_KEY,
      JSON.stringify({ cards: [{ id: 1, type: "不存在的卡" }, null] }),
    );
    expect(loadPrivilegeCardStore().cards).toEqual([]);
    expect(getUnusedCardCount()).toBe(0);
  });
});
