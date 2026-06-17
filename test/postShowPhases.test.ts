import { describe, expect, it } from "vitest";
import {
  POST_SHOW_PHASE_DEFS,
  getNextPhaseToGenerate,
  isExtraUnlockable,
  isPhaseComplete,
  isPhaseUnlockable,
  migrateLegacyEpilogue,
} from "@/lib/postShowPhases";
import { buildPostShowPhaseMessages, getStablePostShowPrefixForTest } from "@/lib/postShowPhasePrompt";
import { createEmptyGameSave } from "@/lib/storage";
import { createEmptyPostShowData } from "@/lib/postShowStorage";

describe("postShowPhases · E3 解锁逻辑", () => {
  it("四阶段顺序定义完整", () => {
    expect(POST_SHOW_PHASE_DEFS).toHaveLength(4);
    expect(POST_SHOW_PHASE_DEFS.map((p) => p.order)).toEqual([1, 2, 3, 4]);
  });

  it("第一阶段可直接解锁，后续需前一阶段完成", () => {
    expect(isPhaseUnlockable("broadcast1m", [])).toBe(true);
    expect(isPhaseUnlockable("update3m", [])).toBe(false);

    const afterFirst = [
      {
        id: "broadcast1m" as const,
        narrative: "播出热议",
        generatedAt: "2026-01-01",
      },
    ];
    expect(isPhaseUnlockable("update3m", afterFirst)).toBe(true);
    expect(isPhaseUnlockable("reunion6m", afterFirst)).toBe(false);
  });

  it("getNextPhaseToGenerate 返回当前可生成阶段", () => {
    expect(getNextPhaseToGenerate([])).toBe("broadcast1m");
    const mid = [
      {
        id: "broadcast1m" as const,
        narrative: "a",
        generatedAt: "",
      },
      {
        id: "update3m" as const,
        narrative: "b",
        generatedAt: "",
      },
    ];
    expect(getNextPhaseToGenerate(mid)).toBe("reunion6m");
  });

  it("番外：恋爱账号需先开通", () => {
    expect(isExtraUnlockable("xUnpublished", [], false)).toBe(true);
    expect(isExtraUnlockable("romanceAccount", [], false)).toBe(false);
    expect(isExtraUnlockable("romanceAccount", [], true)).toBe(true);
    expect(
      isExtraUnlockable(
        "romanceAccount",
        [
          {
            id: "romanceAccount",
            content: "已有",
            generatedAt: "",
          },
        ],
        true,
      ),
    ).toBe(false);
  });

  it("migrateLegacyEpilogue 将旧 epilogue 迁入 finale1y", () => {
    const migrated = migrateLegacyEpilogue("旧版结局叙事", []);
    expect(isPhaseComplete("finale1y", migrated)).toBe(true);
    expect(migrated[0].narrative).toBe("旧版结局叙事");
  });
});

describe("postShowPhasePrompt · E3 提示词", () => {
  it("system 稳定前缀字节级不变", () => {
    const game = createEmptyGameSave();
    const data = createEmptyPostShowData();
    const a = buildPostShowPhaseMessages(game, data, "broadcast1m", [])[0];
    const b = buildPostShowPhaseMessages(game, data, "finale1y", [])[0];
    expect(a.content).toBe(getStablePostShowPrefixForTest());
    expect(a.content).toBe(b.content);
    expect(a.content).toContain("禁止出现以下幕后词");
  });

  it("user 段含阶段焦点与前序承接", () => {
    const game = createEmptyGameSave();
    game.player.name = "测试玩家";
    const data = createEmptyPostShowData();
    data.finalCouple = {
      playerChoice: "金泳勋",
      mutualChoice: true,
      relationshipType: "couple",
    };
    const user = buildPostShowPhaseMessages(game, data, "update3m", [
      { id: "broadcast1m", narrative: "第一个月很热闹" },
    ])[1].content;
    expect(user).toContain("近况更新");
    expect(user).toContain("第一个月很热闹");
    expect(user).toContain("金泳勋");
  });
});

describe("postShowStorage · E3 additive 字段", () => {
  it("createEmptyPostShowData 含 phases/extras 缺省", () => {
    const data = createEmptyPostShowData();
    expect(data.postShowPhases).toEqual([]);
    expect(data.postShowExtras).toEqual([]);
    expect(data.romanceAccountEnabled).toBe(false);
  });
});
