/**
 * P0-3 JSON 解析健壮性测试。
 * 验证 parseJsonPayload / parseJsonArrayPayload 能处理各种格式异常的 AI 输出。
 */
import { describe, it, expect } from "vitest";
import {
  parseJsonPayload,
  parseJsonArrayPayload,
} from "@/lib/aiJson";

describe("P0-3 JSON 解析健壮性增强", () => {
  describe("parseJsonPayload 容错增强", () => {
    it("标准 JSON 对象正常解析", () => {
      const result = parseJsonPayload<{ name: string }>(
        '{"name":"test"}',
      );
      expect(result.name).toBe("test");
    });

    it("markdown 代码块包裹的 JSON", () => {
      const result = parseJsonPayload<{ name: string }>(
        '```json\n{"name":"test"}\n```',
      );
      expect(result.name).toBe("test");
    });

    it("markdown 代码块无 json 标记", () => {
      const result = parseJsonPayload<{ name: string }>(
        '```\n{"name":"test"}\n```',
      );
      expect(result.name).toBe("test");
    });

    it("前后有散文的 JSON", () => {
      const result = parseJsonPayload<{ name: string }>(
        '这是今天的内容。\n\n{"name":"test"}\n\n以上就是全部。',
      );
      expect(result.name).toBe("test");
    });

    it("末尾逗号的 JSON", () => {
      const result = parseJsonPayload<{ name: string; age: number }>(
        '{"name":"test","age":25,}',
      );
      expect(result.name).toBe("test");
      expect(result.age).toBe(25);
    });

    it("单引号代替双引号的 JSON", () => {
      const result = parseJsonPayload<{ name: string }>(
        "{'name':'test'}",
      );
      expect(result.name).toBe("test");
    });

    it("混合单引号 + 末尾逗号", () => {
      const result = parseJsonPayload<{ name: string; age: number }>(
        "{'name':'test','age':25,}",
      );
      expect(result.name).toBe("test");
      expect(result.age).toBe(25);
    });

    it("嵌套对象 + 末尾逗号", () => {
      const result = parseJsonPayload<{ data: { value: number } }>(
        '{"data":{"value":42,}}',
      );
      expect(result.data.value).toBe(42);
    });

    it("null 值兼容", () => {
      const result = parseJsonPayload<{ name: string | null }>(
        '{"name":null}',
      );
      expect(result.name).toBeNull();
    });
  });

  describe("parseJsonArrayPayload 容错增强", () => {
    it("标准 JSON 数组正常解析", () => {
      const result = parseJsonArrayPayload<string>(
        '["a","b"]',
      );
      expect(result).toEqual(["a", "b"]);
    });

    it("markdown 代码块包裹的数组", () => {
      const result = parseJsonArrayPayload<string>(
        '```json\n["a","b"]\n```',
      );
      expect(result).toEqual(["a", "b"]);
    });

    it("数组末尾逗号", () => {
      const result = parseJsonArrayPayload<string>(
        '["a","b",]',
      );
      expect(result).toEqual(["a", "b"]);
    });

    it("数组内对象末尾逗号", () => {
      const result = parseJsonArrayPayload<{ name: string }>(
        '[{"name":"a",},{"name":"b",}]',
      );
      expect(result).toHaveLength(2);
      expect(result[0].name).toBe("a");
      expect(result[1].name).toBe("b");
    });

    it("对象包裹的数组兼容（fallback）", () => {
      const result = parseJsonArrayPayload<string>(
        '{"items":["a","b"]}',
      );
      expect(result).toEqual(["a", "b"]);
    });
  });

  describe("极端异常降级", () => {
    it("完全非 JSON 抛出明确错误", () => {
      expect(() =>
        parseJsonPayload("这是一段纯文本，没有任何 JSON"),
      ).toThrow();
    });

    it("空字符串抛出错误", () => {
      expect(() => parseJsonPayload("")).toThrow();
    });

    it("只含HTML标签抛出错误", () => {
      expect(() =>
        parseJsonPayload("<div>hello</div>"),
      ).toThrow();
    });
  });
});
