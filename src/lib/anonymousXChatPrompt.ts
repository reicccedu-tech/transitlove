import { AnonymousXChat } from "@/types/dayTypes";
import { GameSave } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import { findFemaleCastPreset } from "./femaleCastRegistry";
import { resolveDateTargetX } from "./anonymousXChat";

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

/** AI 返回的匿名回复结构。 */
export interface AnonymousXReplyAiResponse {
  reply?: string;
}

/**
 * 稳定前缀（A6 三段式纪律 · 字节级不变）。
 * 玩家提问 / 约会对象 / 当天剧情等动态信息全部在 user 段。
 */
const STABLE_ANONYMOUS_X_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉Day2「匿名短信交流」环节的回复生成器。",
  "规则：女嘉宾在私密空间向「今晚约会对象的前任」匿名提问；你扮演被提问的那位前任，以匿名短信口吻回复。",
  "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
  "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  buildCharacterWhitelistPrompt(),
  "回复 80-150 字，第一人称手机短信口吻，落款匿名（不得自报姓名、不得暗示真实身份）。",
  "可以回避、嘴硬、试探或带情绪，但必须符合回复者人设；不得替玩家表态，不得预告未来剧情。",
  "Day14 前：不得明示或坐实任何出演者之间的过去关系，不得泄露他人未公开配对。",
  "输出必须是严格JSON对象 {\"reply\": \"匿名回复正文\"}，不要Markdown代码块，不要JSON以外文字。",
].join("\n");

function buildRespondentProfile(respondentName: string): string {
  if (respondentName === "玩家") {
    return "回复者身份：节目中的女嘉宾（玩家本人），以匿名短信口吻回复，语气符合其报名人设。";
  }
  const preset = findFemaleCastPreset(respondentName);
  if (preset) {
    return [
      `回复者身份：女嘉宾「${respondentName}」（${preset.job}，${preset.mbti}）。`,
      `人设要点：${preset.persona}`,
      `与约会对象的前任关系背景：${preset.breakupReason}`,
    ].join("\n");
  }
  return `回复者身份：女嘉宾「${respondentName}」，以匿名短信口吻回复。`;
}

/** 构建 Day2 匿名 X 短信回复生成消息。 */
export function buildAnonymousXReplyMessages(
  game: GameSave,
  chat: AnonymousXChat,
  currentDay: number,
): ChatMessage[] {
  const dateTarget = chat.dateTarget.trim();
  const respondent = resolveDateTargetX(dateTarget) ?? "未知";
  const xRevealLocked = currentDay < 14;

  return [
    { role: "system", content: STABLE_ANONYMOUS_X_PREFIX },
    {
      role: "user",
      content: [
        `请为 Day${currentDay} 匿名短信交流生成一条匿名回复。`,
        "",
        "【回复者（程序侧，勿在回复中暴露）】",
        buildRespondentProfile(respondent),
        "",
        "【上下文】",
        `- 玩家今晚的约会对象（男嘉宾）：${dateTarget}`,
        `- 玩家向「该男嘉宾的前任」匿名提问（玩家不知道前任是谁）`,
        xRevealLocked
          ? "- 当前处于 X 身份保密期：回复不得坐实任何具体配对关系"
          : "- X 关系已公开：回复可自然面对关系，但仍保持匿名短信语感",
        "",
        "【玩家的匿名提问（必须正面回应，可回避细节但不可无视）】",
        chat.question.trim(),
        "",
        "【玩家报名人设（回复语气勿与之冲突）】",
        JSON.stringify(
          {
            name: game.player.name,
            mbti: game.player.mbti,
            personalityTags: game.player.personalityTags,
          },
          null,
          2,
        ),
        "",
        "输出JSON：",
        JSON.stringify({ reply: "匿名回复正文（80-150字）" }),
      ].join("\n"),
    },
  ];
}

/** 导出稳定前缀供测试断言字节级不变。 */
export function getStableAnonymousXPrefixForTest(): string {
  return STABLE_ANONYMOUS_X_PREFIX;
}
