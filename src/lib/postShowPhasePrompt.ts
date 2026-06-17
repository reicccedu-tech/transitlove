import { ChatMessage } from "./ai";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";
import { GameSave } from "@/types/game";
import { PostShowData } from "./postShowStorage";
import {
  PostShowExtraId,
  PostShowPhaseId,
  getPhaseDef,
} from "./postShowPhases";

/** 单阶段生成建议 maxTokens。 */
export const POST_SHOW_PHASE_MAX_TOKENS = 1200;

/**
 * 稳定前缀（A6 纪律 · 四阶段共用，字节级不变）。
 */
const STABLE_POST_SHOW_PREFIX = [
  "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的后日谈叙事生成器。",
  "后日谈是节目播出后的人生延续，不是奖励系统——允许幸福、遗憾、成长与错过。",
  "所有角色都必须认为自己正在参加/经历过真实恋爱综艺《换乘恋爱》。",
  "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
  buildCharacterWhitelistPrompt(),
  "以第二人称「你」叙述玩家；语气温暖、真诚、有恋综售后感。",
  "不得替玩家做新的重大决定；基于已发生的 21 天剧情与最终选择结果推演。",
  "直接输出纯文本叙事（300-500 字），不要 JSON、不要 Markdown。",
].join("\n");

function buildPostShowContext(game: GameSave, data: PostShowData): string {
  const couple = data.finalCouple;
  const coupleStatus = couple
    ? couple.mutualChoice
      ? `玩家最终选择了${couple.playerChoice}，双向奔赴`
      : `玩家选择了${couple.playerChoice}，但对方未选择玩家`
    : "玩家未做出最终选择";

  const choiceSummary = data.playerChoices
    .slice(0, 12)
    .map((c) => `Day${c.day}: ${c.description}`)
    .join("\n");

  const xInfo = data.xRevealResult
    ? `玩家 X 是 ${data.xRevealResult.playerX}（Day${data.xRevealResult.revealedDay} 公开）`
    : "X 身份未公开";

  return [
    `玩家：${game.player.name}`,
    `最终配对：${coupleStatus}`,
    `关系总结：${data.relationshipSummary || "（无）"}`,
    xInfo,
    "",
    "旅程要点：",
    choiceSummary || "（无记录）",
  ].join("\n");
}

const PHASE_FOCUS: Record<PostShowPhaseId, string> = {
  broadcast1m:
    "聚焦节目播出约 1 个月：论坛爆发讨论、CP 热度排行、名场面二次传播、采访邀请与舆论余温。可写热搜、剪辑名场面、观众站 CP。",
  update3m:
    "聚焦播出约 3 个月：情侣/单身的近况更新、粉丝反应、社交媒体动态（Instagram/微博风格口语，嵌入叙事即可）。",
  reunion6m:
    "聚焦半年后的 Reunion 特辑：再次见面、关系变化的公开、修罗场或和解的可能。",
  finale1y:
    "聚焦 1 年后最终状态：长期关系走向、人生变化、开放式或明确结局；允许分手/复合/成长型单身。",
};

/** 构建四阶段之一的后日谈生成消息。 */
export function buildPostShowPhaseMessages(
  game: GameSave,
  data: PostShowData,
  phaseId: PostShowPhaseId,
  priorPhases: { id: PostShowPhaseId; narrative: string }[],
): ChatMessage[] {
  const def = getPhaseDef(phaseId);
  const priorText =
    priorPhases.length > 0
      ? priorPhases
          .map((p) => `【${getPhaseDef(p.id).title}】\n${p.narrative}`)
          .join("\n\n")
      : "（尚无先前阶段）";

  return [
    { role: "system", content: STABLE_POST_SHOW_PREFIX },
    {
      role: "user",
      content: [
        `请生成后日谈阶段「${def.title}」（${def.timeLabel}）。`,
        "",
        "【本阶段重点】",
        PHASE_FOCUS[phaseId],
        def.description,
        "",
        "【21 天主线上下文】",
        buildPostShowContext(game, data),
        "",
        "【已生成的前序后日谈（勿矛盾，可自然承接）】",
        priorText,
        "",
        `输出 300-500 字纯文本叙事，阶段标题感：${def.title}。`,
      ].join("\n"),
    },
  ];
}

const EXTRA_FOCUS: Record<PostShowExtraId, string> = {
  xUnpublished:
    "生成 X（玩家前任）在节目期间未公开的采访摘录 2-3 段，每段 80-120 字，第一人称口语，带未播出花絮感。",
  romanceAccount:
    "生成「恋爱账号」内容：2-3 条符合人设的社交动态（含 emoji 口语）+ 3-5 条粉丝评论，整体嵌入一段 300 字左右的叙事。",
};

/** 番外 / 恋爱账号生成消息。 */
export function buildPostShowExtraMessages(
  game: GameSave,
  data: PostShowData,
  extraId: PostShowExtraId,
): ChatMessage[] {
  const xName = data.xRevealResult?.playerX ?? game.ex.selectedMaleCast;
  return [
    { role: "system", content: STABLE_POST_SHOW_PREFIX },
    {
      role: "user",
      content: [
        extraId === "xUnpublished"
          ? `请生成 X（${xName}）的未公开采访番外。`
          : "请生成恋爱账号番外内容。",
        "",
        "【番外要求】",
        EXTRA_FOCUS[extraId],
        "",
        "【21 天主线上下文】",
        buildPostShowContext(game, data),
        "",
        "直接输出纯文本，不要 JSON。",
      ].join("\n"),
    },
  ];
}

export function getStablePostShowPrefixForTest(): string {
  return STABLE_POST_SHOW_PREFIX;
}
