import { DaySave } from "@/types/dayTypes";
import { GameSave } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import { HeartSignalSpec } from "./heartSignal";

/**
 * B1 二阶段：当晚「收到的匿名心动短信」提示词构建。
 * 依据 docs/12（每晚必收 2-3 条匿名短信）+ docs/04 §六（intel↔线索强度映射，
 * 约束文案由 lib/heartSignal.buildClueConstraint 提供并随 spec 注入）。
 * "X 选择了/未选择您"由程序判定（decideXChoseMe），不交给 AI。
 */

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

/** 收信生成建议 maxTokens（2-3 条短信，每条 40-90 字）。 */
export const RECEIVED_SIGNALS_MAX_TOKENS = 1200;

/** AI 返回的单条匿名短信结构。 */
export interface ReceivedSignalAiItem {
  content?: string;
}

/**
 * 稳定前缀（字节级不变，A6 三段式纪律）。
 * 条数/线索约束/当天内容等动态信息全部在 user 段。
 */
const STABLE_RECEIVED_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的「心动信箱」匿名短信生成器。",
  "心动短信规则：每晚出演者互发匿名短信，玩家会收到几条来自男嘉宾的匿名短信。",
  "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
  "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  buildCharacterWhitelistPrompt(),
  "每条短信 40-90 字，第一人称手机短信口吻，落款一律匿名（不得自报姓名）。",
  "短信内容必须基于当天已发生的剧情与互动，语气克制暧昧、可酸涩可试探，符合发送者人设。",
  "允许误导与模糊表达；不得替玩家表态，不得预告未来剧情。",
  "输出必须是严格JSON数组（元素为 {\"content\": \"短信正文\"}），不要Markdown代码块，不要JSON以外文字。",
].join("\n");

/** 构建当晚收信生成消息。 */
export function buildReceivedSignalsMessages(
  game: GameSave,
  day: DaySave,
  spec: HeartSignalSpec,
): ChatMessage[] {
  return [
    { role: "system", content: STABLE_RECEIVED_PREFIX },
    {
      role: "user",
      content: [
        `请生成 Day${spec.day} 当晚玩家收到的 ${spec.receivedCount} 条匿名心动短信。`,
        "",
        "【线索强度约束（必须严格遵守）】",
        spec.clueConstraintText,
        spec.xRevealLocked
          ? "当前处于 X 身份保密期：任何短信不得明示或坐实任何出演者之间的过去关系。"
          : "X 关系已公开：短信可自然面对这段关系，但仍保持短信的克制语感。",
        spec.allowXReminiscence
          ? `其中至多 1 条可以带有隐约的回忆/遗憾情绪（可能来自玩家的过去，也可能只是误导）。`
          : "",
        "",
        "【当天发生的内容（短信必须以此为事实基础）】",
        JSON.stringify(
          {
            stats: day.stats,
            narrative: day.narrative,
            sentHeartSignal: day.heartSignal,
            daySummary: day.daySummary,
          },
          null,
          2,
        ),
        "",
        `输出JSON数组（恰好 ${spec.receivedCount} 条）：`,
        JSON.stringify([{ content: "短信正文（40-90字，匿名口吻）" }]),
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];
}
