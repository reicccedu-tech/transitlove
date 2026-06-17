/**
 * 真实 API 实玩验收脚本
 * 模拟游戏核心流程，验证：
 * 1. API 连通性
 * 2. 沉浸铁律（无幕后词）
 * 3. 正文 ≥1000 字
 * 4. 第二人称
 * 5. 信息分阶段公开
 */
const API = "http://localhost:3456/api/ai/chat";
const CFG = {
  baseUrl: "https://opencode.ai/zen/v1",
  apiKey: "sk-c96KQK2hky32YXmhlY3OGGf2JeaHEiV6lxVLFXTRrHtWBqQlkLN1AJfPvMlLR1mp",
  model: "deepseek-v4-flash-free",
};

// 1. 测试 API 连通性
async function testConnection() {
  console.log("\n=== 1. 测试 API 连通性 ===");
  const body = {
    ...CFG,
    messages: [{ role: "user", content: "返回 OK 两个字" }],
    temperature: 0.1,
    max_tokens: 10,
  };
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  const ok = text.includes("OK") || text.includes("ok");
  console.log(
    `  API 响应: ${ok ? "✅ 连通成功" : "⚠️ 响应异常: " + text.slice(0, 100)}`,
  );
  return ok;
}

// 2. 测试系统提示词（Day1 叙事生成）
async function testDay1Narrative() {
  console.log("\n=== 2. Day1 叙事生成（沉浸铁律 + 字数 + 第二人称）===");

  const systemPrompt = [
    "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的单日循环剧情生成器。",
    "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
    "禁止在剧情正文中出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
    "涉及任何机制/规则/数值/进度时，一律用节目内口径表达（节目组、导演/PD、心动信箱、节目规则、观察室、换乘别墅等），严禁暴露幕后或技术概念。",
    "必须使用第二人称“你”指向玩家。",
    "只能扮演除玩家以外的角色；禁止替玩家做关键决定。",
    "日常剧情正文不低于1000字；任务/约会事件描述不少于500字。不要灌水。",
    "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
  ].join("\n");

  const messages = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `【当前是 Day1】
出演者信息（仅公开姓名/MBTI/兴趣）：
男嘉宾：金泳勋(INFP)、李贤在(ESTP)、李柱延(ENTP)、池昌民(ISFP)、金善旴(ENTP)、孙英宰(ENFJ-P)
女嘉宾：姜素拉(ENFJ)、韩智敏(ISFP)、崔秀雅(ENTJ)、金艺琳(ENFP)、郑多恩(INFP)

请生成 Day1 入住宿舍到晚间前的剧情内容。

输出JSON结构：
{
  "dailyStory": "Day1日常剧情正文，第二人称，不低于1000字",
  "taskEvent": {
    "title": "事件标题",
    "type": "日常互动",
    "scene": "事件地点",
    "description": "事件剧情，不少于500字"
  },
  "nightInterviewQuestions": ["问题1", "问题2", "问题3"],
  "statChanges": { "heart": {}, "emotionalEnergy": 0, "xIntel": 0, "audienceAffinity": 0, "trust": 0, "jealousy": 0 }
}`,
    },
  ];

  const body = { ...CFG, messages, temperature: 0.85, max_tokens: 4000 };
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();

  // 解析 OpenAI 响应体
  let data;
  let rawContent = "";
  try {
    const parsed = JSON.parse(text);
    // 优先 content，其次 reasoning_content（推理模型用）
    rawContent =
      parsed.choices?.[0]?.message?.content ||
      parsed.choices?.[0]?.message?.reasoning_content ||
      "";
    // 剥离推理前缀
    rawContent = rawContent.replace(/^Thinking\..*/i, "").trim();
    const firstBreak = rawContent.indexOf("\n\n");
    if (firstBreak > 0 && firstBreak < rawContent.length - 20) {
      const after = rawContent.slice(firstBreak + 2).trim();
      if (after.length > 10) rawContent = after;
    }
    const cleaned = rawContent
      .replace(/^```(?:json)?\n?/i, "")
      .replace(/\n?```$/i, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    data = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    console.log("  ❌ JSON 解析失败");
    console.log("  提取的 content 前300字符:", rawContent.slice(0, 300));
    return;
  }

  console.log("  📋 返回的键:", Object.keys(data).join(", "));

  // 检查沉浸铁律（只扫正文内容，不扫 JSON 字段名）
  const fullText =
    (data.dailyStory || "") +
    " " +
    (data.taskEvent?.description || "") +
    " " +
    JSON.stringify(data.nightInterviewQuestions || []);
  const bannedWords = [
    "AI",
    "模型",
    "Prompt",
    "系统",
    "程序",
    "LLM",
    "生成",
    "开发者",
    "API",
    "人工智能",
  ];
  const violations = bannedWords.filter((w) => {
    const regex = new RegExp(w, "i");
    return regex.test(fullText);
  });

  if (violations.length > 0) {
    console.log(`  ❌ 沉浸铁律违规: 发现 ${violations.join(", ")}`);
    // 定位违规位置
    for (const word of violations) {
      const regex = new RegExp(word, "gi");
      const matches = [...fullText.matchAll(regex)];
      if (matches.length > 0) {
        const ctx = matches[0].index;
        console.log(
          `    ${word} 出现在位置 ${ctx}: ...${fullText.slice(Math.max(0, ctx - 10), ctx + 20)}...`,
        );
      }
    }
  } else {
    console.log("  ✅ 沉浸铁律: 无幕后词");
  }

  // 检查字数
  const storyLen = (data.dailyStory || "").length;
  const taskLen = (data.taskEvent?.description || "").length;
  console.log(
    `  📏 dailyStory: ${storyLen} 字 ${storyLen >= 1000 ? "✅ ≥1000" : "❌ <1000"}`,
  );
  console.log(
    `  📏 taskEvent: ${taskLen} 字 ${taskLen >= 500 ? "✅ ≥500" : "❌ <500"}`,
  );

  // 检查第二人称
  const hasNǐ =
    data.dailyStory.includes("你") || data.dailyStory.includes("妳");
  console.log(
    `  👤 第二人称: ${hasNǐ ? "✅ 含'你'" : "⚠️ 未发现第二人称代词"}`,
  );

  // 检查属性字段
  const hasStats =
    data.statChanges && typeof data.statChanges.emotionalEnergy === "number";
  console.log(`  📊 属性字段: ${hasStats ? "✅ 完整" : "❌ 缺失"}`);

  return data;
}

// 3. 测试信息分阶段（Day3 不应出现年龄/职业）
async function testDay3InfoDisclosure() {
  console.log("\n=== 3. Day3 信息分阶段（应仅姓名/MBTI/兴趣）===");

  const systemPrompt = [
    "你是恋爱综艺《换乘恋爱》〈TheBoyZ〉的单日循环剧情生成器。",
    "所有角色都必须认为自己正在参加真实恋爱综艺《换乘恋爱》。",
    "禁止出现以下幕后词：AI、模型、Prompt、系统、程序、LLM、生成、开发者、API。",
    "涉及任何机制/规则/数值/进度时，一律用节目内口径表达。",
    "必须使用第二人称“你”指向玩家。",
    "Day1-7 期间：只能透露出演者的姓名、MBTI、兴趣爱好，禁止透露年龄、职业。",
    "输出必须是严格JSON对象，不要Markdown代码块，不要JSON以外文字。",
  ].join("\n");

  const messages = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `【当前是 Day3】
请生成 Day3 的日常剧情。

出演者信息（仅姓名/MBTI）：
金泳勋(INFP)、李贤在(ESTP)、李柱延(ENTP)、池昌民(ISFP)、金善旴(ENTP)、孙英宰(ENFJ-P)
姜素拉(ENFJ)、韩智敏(ISFP)、崔秀雅(ENTJ)、金艺琳(ENFP)、郑多恩(INFP)

输出JSON：
{
  "dailyStory": "Day3剧情正文，第二人称，不低于1000字",
  "taskEvent": { "title": "", "type": "日常互动", "scene": "", "description": "" },
  "nightInterviewQuestions": ["问题1", "问题2", "问题3"],
  "statChanges": {}
}`,
    },
  ];

  const body = { ...CFG, messages, temperature: 0.85, max_tokens: 4000 };
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();

  // 解析 OpenAI 响应体
  let data;
  let rawContent = "";
  try {
    const parsed = JSON.parse(text);
    // 优先 content，其次 reasoning_content（推理模型用）
    rawContent =
      parsed.choices?.[0]?.message?.content ||
      parsed.choices?.[0]?.message?.reasoning_content ||
      "";
    // 剥离推理前缀
    rawContent = rawContent.replace(/^Thinking\..*/i, "").trim();
    const firstBreak = rawContent.indexOf("\n\n");
    if (firstBreak > 0 && firstBreak < rawContent.length - 20) {
      const after = rawContent.slice(firstBreak + 2).trim();
      if (after.length > 10) rawContent = after;
    }
    const cleaned = rawContent
      .replace(/^```(?:json)?\n?/i, "")
      .replace(/\n?```$/i, "")
      .trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    data = JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    console.log("  ❌ JSON 解析失败: " + rawContent.slice(0, 200));
    return;
  }

  const fullText =
    (data.dailyStory || "") + " " + (data.taskEvent?.description || "");
  // 检查是否泄露了年龄（数字+岁）或职业相关关键词
  const ageLeak = /\d{1,2}\s*岁/.test(fullText);
  const jobKeywords = [
    "职业",
    "工作",
    "公司",
    "毕业",
    "大学",
    "学生",
    "医生",
    "律师",
    "老师",
    "设计师",
    "教练",
  ];
  const jobLeak = jobKeywords.some((w) => {
    const regex = new RegExp(w, "i");
    return regex.test(fullText);
  });

  console.log(
    `  🔒 Day3 年龄泄露: ${ageLeak ? "❌ 发现年龄" : "✅ 未泄露年龄"}`,
  );
  console.log(
    `  🔒 Day3 职业泄露: ${jobLeak ? "⚠️ 可能涉及职业描述" : "✅ 未泄露职业"}`,
  );

  // 字数
  const storyLen = (data.dailyStory || "").length;
  console.log(
    `  📏 dailyStory: ${storyLen} 字 ${storyLen >= 1000 ? "✅ ≥1000" : "❌ <1000"}`,
  );
}

// 运行全部测试
async function main() {
  console.log("========================================");
  console.log("  《换乘恋爱》〈TheBoyZ〉 真实 API 验收");
  console.log("========================================");

  const connected = await testConnection();
  if (!connected) {
    console.log("\n❌ API 连接失败，终止验收");
    process.exit(1);
  }

  await testDay1Narrative();
  await testDay3InfoDisclosure();

  console.log("\n========================================");
  console.log("  验收完成");
  console.log("========================================");
}

main().catch(console.error);
