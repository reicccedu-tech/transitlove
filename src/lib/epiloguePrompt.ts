import { ChatMessage } from "./ai";
import { GameSave } from "@/types/game";
import { PostShowData } from "./postShowStorage";

/**
 * Build AI messages to generate a personalized post-game epilogue narrative.
 *
 * Input: all collected PostShow data + game config
 * Output: a 200-300 character heartfelt ending narrative
 */
export function buildEpilogueMessages(
  game: GameSave,
  postShowData: PostShowData,
): ChatMessage[] {
  const couple = postShowData.finalCouple;
  const coupleStatus = couple
    ? couple.mutualChoice
      ? `玩家最终选择了${couple.playerChoice}，两人是双向奔赴`
      : `玩家最终选择了${couple.playerChoice}，但对方没有选择玩家`
    : "玩家未做出最终选择";

  const choiceSummary = postShowData.playerChoices
    .map((c) => `Day${c.day}: ${c.description}`)
    .join("\n");

  const topObservations = postShowData.observationHighlights
    .slice(0, 5)
    .map((o) => `${o.guestName}（Day${o.day}）：${o.comment}`)
    .join("\n");

  const topForum = postShowData.forumHighlights
    .slice(0, 5)
    .map((f) => `「${f.title}」(${f.likes}赞)：${f.content}`)
    .join("\n");

  const xInfo = postShowData.xRevealResult
    ? `玩家的X是${postShowData.xRevealResult.playerX}，在Day${postShowData.xRevealResult.revealedDay}公开`
    : "X身份未公开";

  return [
    {
      role: "system",
      content: [
        "你是《换乘恋爱》的后日谈叙事生成器。",
        "你是一位感性、温暖、善于捕捉情感细节的叙事者。",
        "请基于玩家的完整游戏数据，生成一段200-300字的个性化结局叙事。",
        "",
        "叙事要求：",
        "- 以第二人称「你」叙述",
        "- 语气温暖、真诚、有感染力",
        "- 回顾旅程中的关键时刻和情感变化",
        "- 结合最终选择的结果给出有意义的收束",
        "- 不要使用AI、模型、系统等幕后词汇",
        "- 不要使用Markdown格式",
        "- 直接输出纯文本叙事，不要JSON包裹",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `玩家名称：${game.player.name}`,
        `前任关系：${game.ex.breakupReason || "未填写"}`,
        "",
        `最终配对结果：${coupleStatus}`,
        "",
        `关系总结：${postShowData.relationshipSummary}`,
        "",
        `X身份信息：${xInfo}`,
        "",
        "玩家旅程记录：",
        choiceSummary || "（无记录）",
        "",
        "观察室嘉宾精彩点评：",
        topObservations || "（无点评）",
        "",
        "观众论坛热议：",
        topForum || "（无帖子）",
        "",
        "请生成一段200-300字的个性化结局叙事。",
      ].join("\n"),
    },
  ];
}
