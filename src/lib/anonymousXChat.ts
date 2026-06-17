import { getXForPerson } from "@/core/XSystem";
import { getMaleCastNames } from "@/lib/characterRegistry";
import { AnonymousXChat } from "@/types/dayTypes";

/** B4：Day2 匿名 X 短信环节专用常量。 */
export const ANONYMOUS_X_CHAT_DAY = 2;

/** 匿名回复建议 maxTokens（单条 80-150 字）。 */
export const ANONYMOUS_X_REPLY_MAX_TOKENS = 800;

export function createEmptyAnonymousXChat(dateTarget = ""): AnonymousXChat {
  return { dateTarget, question: "", reply: "" };
}

/** 女生选约会对象：可选男嘉宾 = 全体男出演者 − 玩家自己的 X（docs/05 Day2）。 */
export function getEligibleDateTargets(playerXName: string): string[] {
  const x = playerXName.trim();
  return getMaleCastNames().filter((name) => name !== x);
}

/** 解析「约会对象的前任 X」（程序侧身份，UI 不向玩家展示）。 */
export function resolveDateTargetX(dateTarget: string): string | null {
  const target = dateTarget.trim();
  if (!target) return null;
  return getXForPerson(target);
}

export function isDateTargetSelected(
  chat: AnonymousXChat | undefined,
): boolean {
  return Boolean(chat?.dateTarget?.trim());
}

export function isAnonymousXChatComplete(
  chat: AnonymousXChat | undefined,
): boolean {
  return Boolean(
    chat?.dateTarget?.trim() &&
      chat?.question?.trim() &&
      chat?.reply?.trim(),
  );
}
