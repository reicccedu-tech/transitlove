export type MaleCast = {
  name: string;
  mbti: string;
  labels: string[];
  attachmentStyle: string;
  expression: string;
};

export const maleCast: MaleCast[] = [
  {
    name: "金泳勋",
    mbti: "INFP",
    labels: ["慢热", "冷都男", "细腻"],
    attachmentStyle: "回避型",
    expression: "观察、记住细节",
  },
  {
    name: "李贤在",
    mbti: "ENFP",
    labels: ["阳光", "外向", "幽默"],
    attachmentStyle: "安全型",
    expression: "言语肯定、陪伴",
  },
  {
    name: "李柱延",
    mbti: "ISTJ",
    labels: ["理性", "稳重", "克制"],
    attachmentStyle: "回避型",
    expression: "实际行动、冷静分析",
  },
  {
    name: "池昌民(Q)",
    mbti: "ENTP",
    labels: ["调皮", "戏谑", "聪明"],
    attachmentStyle: "焦虑型",
    expression: "调侃、幽默",
  },
  {
    name: "金善旴",
    mbti: "ISFJ",
    labels: ["温柔", "共情力强", "照顾型"],
    attachmentStyle: "安全型",
    expression: "陪伴、服务",
  },
  {
    name: "孙英宰(Eric)",
    mbti: "ESTP",
    labels: ["行动派", "热情", "冒险型"],
    attachmentStyle: "焦虑型",
    expression: "行动、冒险共享",
  },
];

export function getMaleCastNames(): string[] {
  return maleCast.map((cast) => cast.name);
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