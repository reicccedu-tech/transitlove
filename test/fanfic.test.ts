import { describe, it, expect } from "vitest";
import {
  toFanficEntry,
  generateMockFanfic,
  FANFIC_COMMENT_COUNT,
  FANFIC_POST_COUNT,
  type FanficAiResponse,
  type Rng,
} from "@/lib/fanfic";
import { getMaleCastNames } from "@/lib/characterRegistry";

function seqRng(values: number[]): Rng {
  let i = 0;
  return () => values[i++ % values.length];
}

const males = getMaleCastNames();
const lead = males[0];

describe("fanfic · toFanficEntry 规整与白名单校验 (C4, docs/13 §五)", () => {
  it("合法响应保留，正文与字段完整", () => {
    const resp: FanficAiResponse = {
      posts: [
        {
          author: "@磕到了",
          cpName: `${lead}×小美`,
          maleLead: lead,
          body: "走廊很安静，他把外套搭在她肩上。",
          likes: 1234,
          reposts: 88,
          comments: [
            { user: "网友A", content: "上头！" },
            { user: "网友B", content: "求加更" },
          ],
        },
      ],
    };
    const entry = toFanficEntry(resp, 5, "小美");
    expect(entry.day).toBe(5);
    expect(entry.posts).toHaveLength(1);
    expect(entry.posts[0].maleLead).toBe(lead);
    expect(entry.posts[0].comments).toHaveLength(2);
  });

  it("男主不在白名单的整篇被丢弃", () => {
    const resp: FanficAiResponse = {
      posts: [
        {
          author: "@路人",
          cpName: "陌生人×小美",
          maleLead: "节目外野生男嘉宾",
          body: "一段不该存在的剧情。",
          likes: 1,
          reposts: 1,
          comments: [],
        },
      ],
    };
    expect(toFanficEntry(resp, 3, "小美").posts).toHaveLength(0);
  });

  it("空正文丢弃；评论裁到上限；点赞/转发非法回退 0", () => {
    const resp: FanficAiResponse = {
      posts: [
        { author: "x", cpName: "", maleLead: lead, body: "   ", likes: 5, reposts: 5, comments: [] },
        {
          author: "",
          cpName: "",
          maleLead: lead,
          body: "有效正文。",
          likes: Number.NaN as unknown as number,
          reposts: -10,
          comments: [
            { user: "a", content: "1" },
            { user: "b", content: "2" },
            { user: "c", content: "3" },
            { user: "d", content: "4" },
            { user: "e", content: "5" },
          ],
        },
      ],
    };
    const entry = toFanficEntry(resp, 7, "小美");
    expect(entry.posts).toHaveLength(1);
    const p = entry.posts[0];
    expect(p.body).toBe("有效正文。");
    expect(p.author).toBe("佚名太太");
    expect(p.cpName).toBe(`${lead}×小美`);
    expect(p.likes).toBe(0);
    expect(p.reposts).toBe(0);
    expect(p.comments.length).toBeLessThanOrEqual(FANFIC_COMMENT_COUNT.max);
  });

  it("posts 裁到单次篇数上限", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({
      author: `a${i}`,
      cpName: "",
      maleLead: lead,
      body: `正文${i}`,
      likes: 1,
      reposts: 1,
      comments: [],
    }));
    const entry = toFanficEntry({ posts: many }, 9, "小美");
    expect(entry.posts.length).toBeLessThanOrEqual(FANFIC_POST_COUNT.max);
  });

  it("非数组 posts 安全降级为空", () => {
    expect(
      toFanficEntry({ posts: undefined as unknown as [] }, 1, "小美").posts,
    ).toEqual([]);
  });
});

describe("fanfic · generateMockFanfic 离线兜底", () => {
  it("产出结构合法：男主在白名单、CP名含玩家名、评论数在区间", () => {
    const post = generateMockFanfic(4, "小美", { rng: seqRng([0.1, 0.5, 0.9, 0.3]) });
    expect(males).toContain(post.maleLead);
    expect(post.cpName).toContain("小美");
    expect(post.body.length).toBeGreaterThan(0);
    expect(post.comments.length).toBeGreaterThanOrEqual(FANFIC_COMMENT_COUNT.min);
    expect(post.comments.length).toBeLessThanOrEqual(FANFIC_COMMENT_COUNT.max);
  });

  it("指定 maleLead 时采用之；非法 maleLead 回退随机白名单", () => {
    const fixed = generateMockFanfic(2, "小美", { maleLead: lead, rng: seqRng([0.2]) });
    expect(fixed.maleLead).toBe(lead);

    const fallback = generateMockFanfic(2, "小美", {
      maleLead: "不存在的人",
      rng: seqRng([0.0]),
    });
    expect(males).toContain(fallback.maleLead);
  });

  it("空玩家名回退为「玩家」", () => {
    const post = generateMockFanfic(1, "", { rng: seqRng([0.4, 0.6]) });
    expect(post.cpName).toContain("玩家");
  });
});
