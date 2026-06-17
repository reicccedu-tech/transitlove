/**
 * 从可能被 markdown 代码围栏（```json ... ```）或前后散文包裹的 AI 回复中，
 * 提取并解析出 JSON 对象。E1a 抽离自 DailyFlow，供生成器 hooks 复用。
 *
 * P0-3 增强：容错处理末尾逗号、单引号 JSON、更健壮的代码块提取。
 */

/**
 * 预处理 JSON 文本，修正常见的 AI 输出格式问题：
 * 1. 末尾逗号：移除 } 或 ] 前的多余逗号
 * 2. 单引号 JSON：将单引号替换为双引号（适用于中文为主的场景）
 */
function preprocessJson(raw: string): string {
  let text = raw;
  // 1. 递归移除所有 }) 前的结尾逗号（支持嵌套）
  text = text.replace(/,(\s*[}\]])/g, "$1");
  // 2. 单引号 → 双引号（AI 有时输出单引号 JSON，中文文本中极少含撇号）
  text = text.replace(/'/g, '"');
  return text;
}

/**
 * 提取 JSON 正文：剥离 markdown 代码围栏与前后散文。
 * 支持 ```json、```、以及无包裹三种形式。
 */
function extractJsonBody(text: string): string {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  return withoutFence;
}

export function parseJsonPayload<T>(text: string): T {
  const withoutFence = extractJsonBody(text);
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("节目素材格式异常，正在重新整理…");
  }

  const jsonStr = withoutFence.slice(start, end + 1);
  const cleaned = preprocessJson(jsonStr);
  return JSON.parse(cleaned) as T;
}

/**
 * 同上，但面向「严格 JSON 数组」响应（论坛/观察室/收信等模块约定输出数组）。
 * 原 parseJsonPayload 只截取 {...}，对顶层数组会截出 `{..},{..}` 导致解析失败——
 * 数组响应请一律使用本函数。
 */
export function parseJsonArrayPayload<T>(text: string): T[] {
  const withoutFence = extractJsonBody(text);
  const start = withoutFence.indexOf("[");
  const end = withoutFence.lastIndexOf("]");

  if (start === -1 || end === -1 || end <= start) {
    // 兼容个别模型把数组包进对象（如 {"items":[...]}）的情况
    const obj = parseJsonPayload<Record<string, unknown>>(withoutFence);
    const firstArray = Object.values(obj).find((v) => Array.isArray(v));
    if (firstArray) {
      return firstArray as T[];
    }
    throw new Error("节目素材格式异常，正在重新整理…");
  }

  const jsonStr = withoutFence.slice(start, end + 1);
  const cleaned = preprocessJson(jsonStr);
  return JSON.parse(cleaned) as T[];
}
