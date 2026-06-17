/**
 * 当日本地数据收集器（E1a 抽离自 DailyFlow）。
 *
 * 与 AI 无关的本地副作用：X 线索程序生成、后日谈数据收集。
 * 接收 DaySave 作为入参，不依赖 React。
 */
import { DaySave } from "@/types/dayTypes";
import { MALE_CAST } from "@/types/game";
import { getDaySchedule } from "@/core/ProgramSchedule";
import { addXClue, loadXSystemState } from "@/core/XSystem";
import { getHotPosts } from "@/lib/forumStorage";
import { getLatestObservations } from "@/lib/observationStorage";
import {
  addPlayerChoice,
  addForumHighlight,
  addObservationHighlight,
  setXRevealResult,
} from "@/lib/postShowStorage";

const CLUE_DESCRIPTIONS: Record<"weak" | "medium" | "strong", string[]> = {
  weak: [
    "不经意间流露出熟悉的眼神",
    "提到了某个共同经历的地方",
    "使用了对方习惯的表达方式",
    "对某个话题表现出特别的反应",
  ],
  medium: [
    "回忆起过去一起做过的事情",
    "使用了只有彼此才知道的昵称",
    "展现出对对方喜好的了解",
    "在关键时刻保护了对方",
  ],
  strong: [
    "直接提到了两人的过去关系",
    "展现出只有前任才知道的细节",
    "情绪激动地回忆起分手原因",
    "公开承认了两人的特殊关系",
  ],
};

function getRandomClueDescription(type: "weak" | "medium" | "strong") {
  const list = CLUE_DESCRIPTIONS[type];
  return list[Math.floor(Math.random() * list.length)];
}

/** 程序生成当日 X 线索（不经 AI），强度由当日 schedule.xClueWeight 决定。 */
export function generateXClues(day: DaySave): void {
  const schedule = getDaySchedule(day.stats.currentDay);
  if (!schedule || schedule.xClueWeight < 10) return;

  const castNames = MALE_CAST.map((c) => c.name);
  const randomSource = castNames[Math.floor(Math.random() * castNames.length)];
  const randomTarget = castNames[Math.floor(Math.random() * castNames.length)];

  const clueType =
    schedule.xClueWeight < 40
      ? "weak"
      : schedule.xClueWeight < 70
        ? "medium"
        : "strong";

  addXClue(
    day.stats.currentDay,
    randomSource,
    randomTarget,
    getRandomClueDescription(clueType),
    clueType,
  );
}

/** 从当日存档收集后日谈数据（玩家选择/论坛/观察室高光/X 揭示）。 */
export function collectPostShowDataFromDay(day: DaySave): void {
  if (day.heartSignal.recipient) {
    addPlayerChoice({
      day: day.stats.currentDay,
      type: "message",
      description: `给${day.heartSignal.recipient}发送了心动短信`,
      timestamp: new Date().toISOString(),
    });
  }

  if (day.nightInterviewAnswers.length > 0) {
    const answeredCount = day.nightInterviewAnswers.filter((a) =>
      a.answer.trim(),
    ).length;
    if (answeredCount > 0) {
      addPlayerChoice({
        day: day.stats.currentDay,
        type: "interview",
        description: `完成了${answeredCount}道采访问答`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  const hotPosts = getHotPosts(3);
  for (const post of hotPosts) {
    addForumHighlight({
      day: post.day,
      title: post.title,
      content: post.content,
      likes: post.likes,
    });
  }

  const observations = getLatestObservations(3);
  for (const obs of observations) {
    addObservationHighlight({
      day: obs.day,
      guestName: obs.guestName,
      comment: obs.comment,
    });
  }

  if (day.stats.currentDay >= 14) {
    const xState = loadXSystemState();
    const playerXEntry = xState.xRelationships.find((r) => r.isPlayerX);
    if (playerXEntry) {
      setXRevealResult({
        playerX: playerXEntry.person,
        allRelationships: xState.xRelationships.map((r) => ({
          person: r.person,
          xName: r.xName,
        })),
        revealedDay: 14,
      });
    }
  }
}
