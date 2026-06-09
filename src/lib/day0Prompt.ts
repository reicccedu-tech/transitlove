import { Day0Save } from "@/types/day0Types";
import { GameSave, MALE_CAST } from "@/types/game";
import { buildCharacterWhitelistPrompt } from "./characterRegistry";

type ChatMessage = {
  role: "system" | "user";
  content: string;
};

export function buildDay0InitialMessages(game: GameSave): ChatMessage[] {
  const selectedX = MALE_CAST.find(
    (cast) => cast.name === game.ex.selectedMaleCast,
  );

  return [
    {
      role: "system",
      content: [
        "你是《换乘恋爱》的Day0剧情生成器。",
        "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
        "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
        buildCharacterWhitelistPrompt(),
        "必须严格遵守：docs/07_AI行为约束.md > docs/02_核心规则.md > docs/05_节目流程.md > docs/06_剧情生成规则.md > docs/09_玩家开场配置.md。",
        "只生成Day0准备日内容，不生成Day1~Day21，不生成心动短信、晨间状态栏、论坛、观察室、后日谈、最终告白。",
        "叙事必须使用第二人称“你”指向玩家。",
        "只能扮演除玩家以外的角色，可以写节目组、PD、X、现场工作人员和环境反应。",
        "禁止替玩家说话、回答采访、做决定、发送短信、决定复合或放下。",
        "可以推动普通对话、氛围、停顿、暧昧、紧张、克制和拉扯，但遇到需要玩家表达的部分必须停住。",
        "只能使用玩家自己的X信息，不要透露、编造或暗示其他出演者的X关系。",
        "正文必须充足：waitingRoom不少于600字，xMeeting不少于1200字；不能重复灌水，要用场景、对白、停顿、环境与微反应推进。",
        "输出必须是严格JSON对象，不要使用Markdown代码块，不要添加JSON以外的文字。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        "请根据以下开场配置生成Day0前半段剧情。",
        "",
        "输出JSON结构：",
        JSON.stringify(
          {
            waitingRoom: "与X见面前等待室剧情，第二人称，至少600字",
            xMeeting:
              "与X一对一见面剧情，包含暧昧、紧张、克制、拉扯，第二人称，至少1200字。不要替玩家说话或做重大决定。",
            postMeetingInterviewQuestions: [
              "见面后采访问题1",
              "见面后采访问题2",
              "见面后采访问题3",
            ],
          },
          null,
          2,
        ),
        "",
        "玩家资料：",
        JSON.stringify(
          {
            player: game.player,
            ex: game.ex,
            selectedXPersonality: selectedX ?? null,
            breakupStory: game.breakupStory,
            unsentLetter: game.unsentLetter,
            xIntroLetterMaterial: game.xIntroLetterMaterial,
            preMeetingInterview: game.preMeetingInterview,
          },
          null,
          2,
        ),
        "",
        "Day0剧情要求：",
        "- 时间范围为13:00-20:00准备日。",
        "- waitingRoom应包含录制准备、等待室、节目组提示、玩家即将见到X前的气氛。",
        "- xMeeting应包含X出现、一对一见面、克制的寒暄、旧关系带来的拉扯、节目组镜头存在感。",
        "- 可以写X的台词和动作，但不要替玩家说任何一句话，不要描述玩家已经做出明确选择。",
        "- postMeetingInterviewQuestions必须为3到5个问题，供玩家稍后亲自回答。",
      ].join("\n"),
    },
  ];
}

export function buildDay0SummaryMessages(
  game: GameSave,
  day0: Day0Save,
): ChatMessage[] {
  return [
    {
      role: "system",
      content: [
        "你是《换乘恋爱》的Day0总结生成器。",
        "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
        "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
        buildCharacterWhitelistPrompt(),
        "只生成Day0总结，不进入Day1，不生成心动短信、状态栏、论坛、观察室或后日谈。",
        "必须使用第二人称“你”。",
        "必须基于玩家亲自填写的见面后采访回答生成总结。",
        "禁止替玩家补充没说过的采访回答，禁止替玩家做复合、放下、告白等重大决定。",
        "总结建议不少于700字，写清录制结束后的氛围、X的非上帝视角反应、节目组收尾和Day0情绪余波。",
        "输出必须是严格JSON对象，不要使用Markdown代码块，不要添加JSON以外的文字。",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        "请根据Day0已生成剧情和玩家见面后采访回答，生成Day0总结。",
        "",
        "输出JSON结构：",
        JSON.stringify(
          {
            day0Summary: "Day0总结正文，第二人称，不少于700字",
          },
          null,
          2,
        ),
        "",
        "开场配置：",
        JSON.stringify(
          {
            player: game.player,
            ex: game.ex,
            breakupStory: game.breakupStory,
            unsentLetter: game.unsentLetter,
            xIntroLetterMaterial: game.xIntroLetterMaterial,
            preMeetingInterview: game.preMeetingInterview,
          },
          null,
          2,
        ),
        "",
        "Day0前半段剧情：",
        JSON.stringify(day0.initial, null, 2),
        "",
        "玩家见面后采访回答：",
        JSON.stringify(day0.postMeetingInterviewAnswers, null, 2),
      ].join("\n"),
    },
  ];
}
