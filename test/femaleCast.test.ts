import { describe, it, expect } from "vitest";
import {
  femaleCastPresetPool,
  getFemaleCastPresetNames,
  findFemaleCastPreset,
  drawFemaleCast,
  bindFemaleCastToX,
  assembleFemaleCast,
  buildFemaleCastPrompt,
  DEFAULT_FEMALE_CAST_COUNT,
  type Rng,
} from "@/lib/femaleCastRegistry";
import { getMaleCastNames } from "@/lib/characterRegistry";

/** 确定性 rng：从给定序列循环取值（值域 [0,1)）。 */
function seqRng(values: number[]): Rng {
  let i = 0;
  return () => values[i++ % values.length];
}

describe("femaleCastRegistry · 预设池 (B7, docs/03 §二)", () => {
  it("预设池为 8 位，姓名唯一", () => {
    expect(femaleCastPresetPool).toHaveLength(8);
    const names = getFemaleCastPresetNames();
    expect(new Set(names).size).toBe(8);
  });

  it("每位预设字段完整且 age 为正整数", () => {
    for (const c of femaleCastPresetPool) {
      expect(c.name).toBeTruthy();
      expect(c.job).toBeTruthy();
      expect(c.mbti).toMatch(/^[EI][NS][TF][JP]$/);
      expect(c.persona.length).toBeGreaterThan(0);
      expect(c.breakupReason.length).toBeGreaterThan(0);
      expect(Number.isInteger(c.age)).toBe(true);
      expect(c.age).toBeGreaterThan(0);
    }
  });

  it("findFemaleCastPreset 命中与未命中", () => {
    expect(findFemaleCastPreset("姜素拉")?.job).toBe("平面设计师");
    expect(findFemaleCastPreset("不存在")).toBeUndefined();
  });
});

describe("femaleCastRegistry · 抽取 drawFemaleCast", () => {
  it("默认抽取 5 位，职业不重复", () => {
    const drawn = drawFemaleCast({ rng: seqRng([0.1, 0.4, 0.7, 0.2, 0.9, 0.5]) });
    expect(drawn).toHaveLength(DEFAULT_FEMALE_CAST_COUNT);
    const jobs = drawn.map((c) => c.job);
    expect(new Set(jobs).size).toBe(jobs.length);
  });

  it("抽取结果姓名唯一且全部来自预设池", () => {
    const drawn = drawFemaleCast({ count: 6, rng: seqRng([0.3, 0.6, 0.1, 0.8, 0.5, 0.2]) });
    const poolNames = new Set(getFemaleCastPresetNames());
    expect(new Set(drawn.map((c) => c.name)).size).toBe(drawn.length);
    for (const c of drawn) expect(poolNames.has(c.name)).toBe(true);
  });

  it("count 超过池容量时被夹到池大小，count<=0 返回空", () => {
    expect(drawFemaleCast({ count: 99 })).toHaveLength(8);
    expect(drawFemaleCast({ count: 0 })).toHaveLength(0);
    expect(drawFemaleCast({ count: -3 })).toHaveLength(0);
  });

  it("excludeJobs 差异化：候选充足时不抽中被排除职业", () => {
    const drawn = drawFemaleCast({
      count: 3,
      excludeJobs: ["演员"],
      rng: seqRng([0.2, 0.5, 0.8, 0.1, 0.9, 0.4]),
    });
    expect(drawn.some((c) => c.job === "演员")).toBe(false);
  });

  it("excludeMbti 差异化：候选充足时不抽中被排除 MBTI", () => {
    const drawn = drawFemaleCast({
      count: 3,
      excludeMbti: ["INFP"],
      rng: seqRng([0.6, 0.2, 0.7, 0.3, 0.9, 0.1]),
    });
    expect(drawn.some((c) => c.mbti === "INFP")).toBe(false);
  });
});

describe("femaleCastRegistry · 绑定 X bindFemaleCastToX", () => {
  const males = getMaleCastNames();

  it("每位女嘉宾都被分配 X，且都不是玩家的 X", () => {
    const women = drawFemaleCast({ count: 5, rng: seqRng([0.1, 0.5, 0.9, 0.3, 0.7]) });
    const playerX = males[0];
    const bound = bindFemaleCastToX(women, males, playerX, {
      rng: seqRng([0.2, 0.4, 0.6, 0.8, 0.1]),
    });
    expect(bound).toHaveLength(5);
    for (const w of bound) {
      expect(w.xName).toBeTruthy();
      expect(w.xName).not.toBe(playerX);
    }
  });

  it("候选男嘉宾充足时 X 不重复", () => {
    const women = drawFemaleCast({ count: 5, rng: seqRng([0.1, 0.5, 0.9, 0.3, 0.7]) });
    const playerX = males[0];
    const bound = bindFemaleCastToX(women, males, playerX, {
      rng: seqRng([0.15, 0.45, 0.65, 0.85, 0.05]),
    });
    const xs = bound.map((w) => w.xName);
    expect(new Set(xs).size).toBe(xs.length);
  });

  it("无可用候选时 xName 为空字符串（不崩溃）", () => {
    const women = drawFemaleCast({ count: 2 });
    const bound = bindFemaleCastToX(women, ["仅此一人"], "仅此一人");
    expect(bound.every((w) => w.xName === "")).toBe(true);
  });
});

describe("femaleCastRegistry · assemble + prompt", () => {
  const males = getMaleCastNames();

  it("assembleFemaleCast 返回带 X 的完整名单", () => {
    const cast = assembleFemaleCast(males, males[0], {
      count: 5,
      rng: seqRng([0.2, 0.5, 0.8, 0.1, 0.4, 0.7, 0.3]),
    });
    expect(cast).toHaveLength(5);
    expect(cast.every((c) => typeof c.xName === "string")).toBe(true);
  });

  it("buildFemaleCastPrompt 默认不泄露 X 配对，开启后才包含", () => {
    const cast = assembleFemaleCast(males, males[0], {
      count: 3,
      rng: seqRng([0.2, 0.5, 0.8, 0.1, 0.4]),
    });
    const hidden = buildFemaleCastPrompt(cast);
    expect(hidden).toContain(cast[0].name);
    expect(hidden).not.toContain("前任 X");

    const revealed = buildFemaleCastPrompt(cast, { includeXBinding: true });
    expect(revealed).toContain("前任 X");
  });

  it("空名单返回空串", () => {
    expect(buildFemaleCastPrompt([])).toBe("");
  });
});
