// 男性出演者唯一数据源（Single Source of Truth）。
// 人设以《游戏基础大纲.txt》/ docs/03_角色库.md 为唯一标准，禁止修改 MBTI/年龄/性格基调。
// 注意：src/types/game.ts 通过 re-export 暴露 MALE_CAST，请勿在别处重复定义此清单。

export type MaleCast = {
  /** 规范名（同时作为心动值 heart map 的 key，必须与 docs/04 存储结构一致） */
  name: string;
  /** 艺名/昵称（如 Q），仅用于展示，不作为数据 key */
  nickname?: string;
  mbti: string;
  age: number;
  birthday: string;
  /** 身高，含单位，如 "185cm" */
  height: string;
  labels: string[];
  attachmentStyle: string;
  /** 好感表达方式（大纲 affection_expression） */
  affectionExpression: string[];
  /** 冲突反应（大纲 conflict_response） */
  conflictResponse: string;
  /** 告白风格（大纲 confession_style） */
  confessionStyle: string;
  /** 人设要点长文（大纲性格描述，用于注入提示词） */
  persona: string;
  /** 好感表达的简短摘要，兼容旧展示位（由 affectionExpression 派生） */
  expression: string;
};

export const maleCast: MaleCast[] = [
  {
    name: "金泳勋",
    mbti: "INFP",
    age: 28,
    birthday: "8月8日",
    height: "185cm",
    labels: ["冷都男", "低温存在感"],
    attachmentStyle: "回避型",
    affectionExpression: ["细节维持存在", "不经意的记住", "必要时的出现", "不越界的关心"],
    conflictResponse: "收回参与度、让关系自然降温",
    confessionStyle: "被动、整理好感受再呈现",
    persona:
      "安静有内容，不说话也不会被忽略。与人保持自然距离，不刻意制造亲近感，也不让人不舒服。情绪处理偏理性、延迟反应，不易被当下情绪带偏，给人稳定、不易被影响的印象。习惯整理好感受再呈现，不允许自己在关系里失去控制感。不追求密集互动，看重长期、低噪音的连接方式，用细节维持存在。一旦关系消耗，逐步收回参与度让关系自然降温。不热烈，但始终有分寸地留在你的生活边缘。只对熟悉或喜欢的人展现真实自己。",
    expression: "细节维持存在、不经意的记住",
  },
  {
    name: "李贤在",
    mbti: "ESTP",
    age: 28,
    birthday: "10月13日",
    height: "180cm",
    labels: ["温柔克制", "清醒理性", "边界分明"],
    attachmentStyle: "安全偏回避",
    affectionExpression: ["长期稳定互动", "照顾气氛", "礼貌周到"],
    conflictResponse: "不剧烈反应，逐渐收回投入，表面礼貌情感降温",
    confessionStyle: "克制、确认信任后才靠近",
    persona:
      "第一印象舒服、好相处，会热场子、说话幽默，不让人尴尬。但温柔是高度克制的结果，习惯把真实想法压在内心，用稳定外表呈现。内心清醒理性，默默判断人际距离与价值，不轻易说破。不喜欢冲突，不依赖情绪表达，倾向用长期稳定互动确认信任。情绪不易失控，也不轻易展示脆弱。对人好且有边界，一旦关系消耗过度，逐渐收回投入。越相处越稳定，也越难真正走进内心。",
    expression: "长期稳定互动、照顾气氛",
  },
  {
    name: "李柱延",
    mbti: "ENTP",
    age: 27,
    birthday: "1月15日",
    height: "180cm",
    labels: ["安静慢热", "细节温柔", "敏感内耗"],
    attachmentStyle: "焦虑偏回避",
    affectionExpression: ["默默记住习惯与情绪", "藏在细节里的温柔", "认定后黏人幼稚"],
    conflictResponse: "失望时不吵不闹安静退出；吵架后会主动找对方说清楚",
    confessionStyle: "慢热，认定后投入",
    persona:
      "第一印象偏冷、话少疏离，实则内心柔软，私下更像安静慢热的大型犬，蠢萌。习惯默默记住他人习惯与情绪变化，却很少主动表达。敏感、容易内耗，表面平静，不愿把负面情绪带给别人。边界感强，对陌生人礼貌客气；一旦认定某人会变得黏人、幼稚、依赖。重感情但厌恶情绪拉扯、被试探、被控制；失望时只会安静退出，等旁人察觉时情感早已抽离。吵架了会放下所有事情找到你跟你说清楚。",
    expression: "默默记住习惯与情绪、藏在细节里的温柔",
  },
  {
    name: "池昌民",
    nickname: "Q",
    mbti: "ISFP",
    age: 27,
    birthday: "11月5日",
    height: "175cm",
    labels: ["松弛轻盈", "观察者", "自然流动"],
    attachmentStyle: "安全型",
    affectionExpression: ["记住细节", "偶尔关心", "关键时出现"],
    conflictResponse: "柔性边界，察觉失衡时慢慢减少投入自然降温",
    confessionStyle: "自然流动，不强行绑定",
    persona:
      "存在感柔和铺开，不抢眼却难被忽略。观察多于表达，理解快，给人“他都懂只是没说”的感觉。性格松弛，不易紧绷焦虑，在复杂人际中保持自我节奏。对人温和稳定、不忽冷忽热，熟了会露出幽默调皮但点到为止。对关系态度自然流动，不喜欢强行绑定，用行动维持存在感。边界柔性，像安静流动的空气：不压迫、不炽热，但一直在场。",
    expression: "记住细节、关键时出现",
  },
  {
    name: "金善旴",
    mbti: "ENTP",
    age: 25,
    birthday: "4月12日",
    height: "178cm",
    labels: ["直率清醒", "少年感", "节点信任"],
    attachmentStyle: "安全型（清醒感维持边界）",
    affectionExpression: ["直接表达", "当下真实感", "即时反馈"],
    conflictResponse: "当场消化，不积压情绪；调整距离而非全盘否定",
    confessionStyle: "直觉+节点确认，不拖泥带水",
    persona:
      "边界感靠清醒感维持，非退缩型。直率带少年感，说话不拐弯，不刻意修饰情绪，有时显得冲，本质是不愿浪费表达成本。搞笑、毒舌、反应快、判断快，但不轻易下结论。观察试探，但不会长期停留在模糊关系，要么逐渐熟悉，要么自然保持距离。情绪系统偏即时型，喜欢当场消化。信任建立是“节点确认”——某些瞬间的感觉直接影响整体判断，但不极端，只调整距离和互动方式。看起来随性，内在结构清晰。不喜欢被定义，不接受情绪绑架。",
    expression: "直接表达、即时反馈",
  },
  {
    name: "孙英宰",
    mbti: "ENFJ-P",
    age: 25,
    birthday: "12月22日",
    height: "175cm",
    labels: ["外放能量", "即时反馈", "动态边界"],
    attachmentStyle: "焦虑型（动态边界）",
    affectionExpression: ["直线型表达", "讲义气", "投入情绪和时间"],
    conflictResponse: "情绪直接流露，来得快散得快",
    confessionStyle: "即兴、直接、不留缓冲",
    persona:
      "外放型能量体，带锋利面的活跃感。在人群中很难安静，自然成为话题发起者或节奏推动者。说话快、反应快、情绪表达直接，不留缓冲，显得真实即兴。感知方式偏即时反馈，不擅长长时间压抑情绪，开心或不爽不掩饰。边界动态变化：初期用玩笑式试探安全距离，信任后非常讲义气，愿意投入情绪和时间。能量外溢，情绪来得快散得快。给人热烈、鲜活、难预测的感觉，背后是强大的生命力和即时适应能力。",
    expression: "直线型表达、投入情绪和时间",
  },
];

export function getMaleCastNames(): string[] {
  return maleCast.map((cast) => cast.name);
}

export function findMaleCast(name: string): MaleCast | undefined {
  return maleCast.find((cast) => cast.name === name);
}

export function buildCharacterWhitelistPrompt(): string {
  const names = getMaleCastNames().join("、");

  return [
    "正式录制期间，男性出演者只能来自以下名单：",
    names + "。",
    "禁止生成新的男性出演者。",
    "禁止出现节目外男嘉宾。",
    "禁止出现现实恋综嘉宾、主持人或观察室人物进入小屋剧情。",
    "如果需要男性角色，必须从白名单中选择。",
    "Day0-Day1期间，观察室嘉宾不得出现在小屋剧情中。",
  ].join("\n");
}
