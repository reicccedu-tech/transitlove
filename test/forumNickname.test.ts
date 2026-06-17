/**
 * P2-3 论坛昵称多样化：测试昵称池与抽取逻辑。
 *
 * 验收标准：
 * - 昵称池 ≥ 50 条，3 种风格各 ≥ 15 条
 * - pickNickname 函数可测试
 * - 同一帖子中昵称不全是"热心观众"
 */
import { describe, it, expect } from "vitest";
import {
  NICKNAME_POOL,
  NicknameStyle,
  pickNickname,
  pickNicknamesForPost,
  STYLE_DOUYUAN,
  STYLE_WEIBO,
  STYLE_DANMAKU,
} from "@/lib/forumStorage";

describe("P2-3 论坛昵称池", () => {
  it("昵称池总数 ≥ 50 条", () => {
    expect(NICKNAME_POOL.length).toBeGreaterThanOrEqual(50);
  });

  it("豆瓣小组风 ≥ 15 条", () => {
    const douyuan = NICKNAME_POOL.filter((n) => n.style === STYLE_DOUYUAN);
    expect(douyuan.length).toBeGreaterThanOrEqual(15);
  });

  it("微博超话风 ≥ 15 条", () => {
    const weibo = NICKNAME_POOL.filter((n) => n.style === STYLE_WEIBO);
    expect(weibo.length).toBeGreaterThanOrEqual(15);
  });

  it("弹幕/实时评论风 ≥ 15 条", () => {
    const danmaku = NICKNAME_POOL.filter((n) => n.style === STYLE_DANMAKU);
    expect(danmaku.length).toBeGreaterThanOrEqual(15);
  });

  it("每条昵称非空且含有效风格", () => {
    for (const entry of NICKNAME_POOL) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect([STYLE_DOUYUAN, STYLE_WEIBO, STYLE_DANMAKU]).toContain(entry.style);
    }
  });
});

describe("P2-3 pickNickname 抽取逻辑", () => {
  it("pickNickname 返回的昵称在池中", () => {
    const nick = pickNickname();
    const found = NICKNAME_POOL.find((n) => n.name === nick);
    expect(found).toBeDefined();
  });

  it("pickNickname('douyuan') 返回豆瓣风昵称", () => {
    const nick = pickNickname(STYLE_DOUYUAN);
    const found = NICKNAME_POOL.find((n) => n.name === nick);
    expect(found?.style).toBe(STYLE_DOUYUAN);
  });

  it("pickNickname('weibo') 返回微博风昵称", () => {
    const nick = pickNickname(STYLE_WEIBO);
    const found = NICKNAME_POOL.find((n) => n.name === nick);
    expect(found?.style).toBe(STYLE_WEIBO);
  });

  it("pickNickname('danmaku') 返回弹幕风昵称", () => {
    const nick = pickNickname(STYLE_DANMAKU);
    const found = NICKNAME_POOL.find((n) => n.name === nick);
    expect(found?.style).toBe(STYLE_DANMAKU);
  });

  it("连续调用返回不同昵称（随机性）", () => {
    const results = new Set<string>();
    for (let i = 0; i < 20; i++) {
      results.add(pickNickname());
    }
    // 20 次调用至少应该产生 3 个不同结果（极低概率全相同）
    expect(results.size).toBeGreaterThanOrEqual(3);
  });
});

describe("P2-3 pickNicknamesForPost 同一帖子昵称不重复", () => {
  it("返回 4 个昵称且互不相同", () => {
    const names = pickNicknamesForPost(4);
    expect(names).toHaveLength(4);
    expect(new Set(names).size).toBe(4);
  });

  it("同一天多次调用应产生尽量多的不同昵称", () => {
    // 模拟一天内生成多条帖子
    const allNames: string[] = [];
    for (let i = 0; i < 5; i++) {
      allNames.push(...pickNicknamesForPost(4));
    }
    expect(allNames.length).toBe(20);
    // 20 个昵称中至少 10 个不同（不可能全部重复）
    expect(new Set(allNames).size).toBeGreaterThanOrEqual(10);
  });
});
