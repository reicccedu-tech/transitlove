# SPEC.md
# 《换乘恋爱》〈TheBoyZ〉开发规格书 — v2

> 本版本基于一测报告全面更新（update02），当前项目已完成 MVP 及 R1 修复迭代。  
> 设定冲突时以《游戏基础大纲.txt》为最高优先级。

---

## 一、项目当前阶段

| 阶段 | 状态 | 说明 |
|------|------|------|
| MVP（开场+Day0） | ✅ 完成 | 报名、API配置、Day0剧情 |
| 正式录制循环（Day1~21） | ✅ 完成 | 主线流程、属性系统、状态栏 |
| 模块按钮系统 | ✅ 完成 | 观察室/论坛/弹幕/X视角/同人/数据面板 |
| 后日谈系统 | ✅ 完成 | 四阶段 + 番外 |
| 存档系统 | ✅ 完成 | 自动/手动/导出/导入/多周目 |
| R1 体验修复 | ⚠️ 部分完成 | P0-1 女嘉宾出场仍需验证 |

---

## 二、技术栈

| 层级 | 技术选型 |
|------|---------|
| 框架 | Next.js 15（App Router） + TypeScript |
| 样式 | TailwindCSS + 自定义 CSS 令牌（tokens/glass/motion） |
| 状态 | React state + localStorage（lz-string 压缩） |
| AI 接口 | OpenAI Compatible API（玩家自带 Base URL / API Key / Model） |
| 测试 | vitest（26 文件 / 201 用例） |
| 端口 | 开发环境 :3456，避免冲突 |

---

## 三、项目目录规范

```text
AI_TransitLove/
├── src/
│   ├── app/
│   │   ├── api/ai/chat/route.ts        # AI 聊天代理路由
│   │   ├── api/ai/models/route.ts      # 模型列表 API
│   │   ├── day1/page.tsx               # Day1+ 页面入口
│   │   ├── page.tsx                    # 首页（Onboarding 入口）
│   │   └── layout.tsx
│   ├── components/
│   │   ├── DailyFlow.tsx               # 每日流程主控（纯编排层，≤400行）
│   │   ├── Day0Flow.tsx                # Day0 事前录制流程
│   │   ├── OnboardingFlow.tsx          # 报名配置流程
│   │   ├── PostGameEpilogue.tsx        # 后日谈页面
│   │   └── dailyFlow/                  # DailyFlow 子组件（按 phase 拆分）
│   │       ├── DailyFlowStepRenderer.tsx
│   │       ├── DailyFlowShell.tsx
│   │       ├── DailyFlowPanels.tsx
│   │       ├── DailyFlowFinalChoicePhase.tsx
│   │       ├── DailyFlowPostShowPhase.tsx
│   │       ├── DailyFlowModuleSheet.tsx
│   │       ├── NightStatusBar.tsx
│   │       ├── AnonymousXChatPanel.tsx
│   │       ├── DateTargetSelectPanel.tsx
│   │       └── PhaseContinueButton.tsx
│   ├── core/                           # 引擎层（独占写权）
│   │   ├── DayManager.ts               # 日期/阶段管理
│   │   ├── GameState.ts                # 全局状态
│   │   ├── ProgramSchedule.ts          # 21 天节目流程
│   │   ├── XSystem.ts                  # X 关系追踪
│   │   ├── PrivilegeCards.ts           # 特权卡系统
│   │   ├── attributeEngine.ts          # 属性引擎入口
│   │   ├── attributeDefense.ts         # 五步防御管线
│   │   ├── attributeLedger.ts          # 变化账本
│   │   ├── attributeRules.ts           # 单笔区间表
│   │   ├── attributeFlags.ts           # 阈值标志派生
│   │   └── AttributeUpdater.ts         # 属性更新器
│   ├── hooks/
│   │   ├── useDayState.ts              # 存档/导航状态层
│   │   └── useAiGeneration.ts          # AI 生成器 hooks
│   ├── lib/
│   │   ├── ai.ts                       # API 封装 + reasoning 兼容
│   │   ├── aiJson.ts                   # JSON 预处理容错
│   │   ├── dayPrompt.ts                # 主叙事提示词构建器
│   │   ├── day0Prompt.ts               # Day0 提示词
│   │   ├── epiloguePrompt.ts           # 后日谈提示词
│   │   ├── postShowPhases.ts           # 后日谈四阶段定义
│   │   ├── postShowPhasePrompt.ts      # 后日谈阶段提示词
│   │   ├── characterRegistry.ts        # 男嘉宾注册表（唯一来源）
│   │   ├── femaleCastRegistry.ts       # 女嘉宾预设库（8人池）
│   │   ├── storage.ts                  # 核心存档
│   │   ├── safeStorage.ts              # 安全存储（失败浮出）
│   │   ├── saveManager.ts              # 导出/导入
│   │   ├── slotStorage.ts              # 多槽位
│   │   ├── dailyFlowSteps.ts           # 每日步骤纯函数
│   │   ├── dailyCollectors.ts          # 存档数据收集
│   │   ├── danmaku.ts                  # 弹幕数据层
│   │   ├── fanfic.ts                   # 同人数据层
│   │   ├── forumStorage.ts             # 论坛（含昵称池 51 条）
│   │   ├── observationStorage.ts       # 观察室数据存储
│   │   ├── xPerspective.ts             # X 视角数据层
│   │   ├── anonymousXChat.ts           # 匿名X短信
│   │   ├── anonymousXChatPrompt.ts     # 匿名X短信提示词
│   │   ├── heartSignal.ts              # 心动短信
│   │   ├── heartSignalPrompt.ts        # 心动短信提示词
│   │   └── postShowStorage.ts          # 后日谈存储
│   ├── styles/
│   │   ├── tokens.css                  # 设计令牌（含夜间变体）
│   │   ├── glass.css                   # 毛玻璃 + .narrative-text
│   │   └── motion.css                  # 动效体系
│   └── types/
│       ├── dayTypes.ts                 # DaySave/DayStats
│       ├── day0Types.ts                # Day0Save
│       └── game.ts                     # GameSave + 类型 re-export
├── test/                               # 26 测试文件 / 201 用例
└── updateplan/                         # 开发日志与迭代记录
```

---

## 四、关键数据结构

### 4.1 GameSave（报名阶段存档）

```typescript
type GameSave = {
  api: {
    baseUrl: string;
    apiKey: string;
    model: string;
  };
  player: {
    name: string;
    age: string;
    job: string;
    mbti: string;
    appearanceKeywords: string[];
    personalityTags: string[];
    extraDescription: string;
  };
  ex: {
    selectedMaleCast: string;   // 选择的男嘉宾名
    relationshipDuration: string;
    breakupTime: string;
    breakupReason: string;
    currentRelationshipState: string;
  };
  breakupStory: BreakupStory;
  unsentLetter: UnsentLetter;
  xIntroLetterMaterial: XIntroLetterMaterial;
  preMeetingInterview: PreMeetingInterview;
  // ⚠️ P0-1 关键字段：5 位女嘉宾抽取结果，Day1 提示词必须注入
  selectedFemaleCast: FemaleCastMember[];
};
```

### 4.2 DaySave（每日存档，version=2）

```typescript
type DaySave = {
  version: 2;
  day: number;
  phase: DayPhase;
  uiStepIndex: number;          // 持久化，刷新不丢步骤
  narrative: string;
  summaryNarrative: string;
  nightStatus: NightStatusData; // 玩家采访 Q&A，必须注入日终总结
  heartSignalHistory: HeartSignalRecord[];
  stats: DayStats;              // 0-100 单轨
  changeLedger: ChangeLedger;   // 跨调用账本，跨天清零
  memoryDigest: string[];       // 纪要序列（append-only）
  xPerspective: string;
};
```

### 4.3 FemaleCastMember（女嘉宾，来自 femaleCastRegistry.ts）

```typescript
type FemaleCastMember = {
  name: string;
  age: number;
  job: string;
  mbti: string;
  personality: string;
  breakupReason: string;
  xName: string;               // 绑定的男嘉宾（玩家X除外）
};
```

---

## 五、提示词三段式架构（A6，必须保持）

```
[稳定前缀（字节级不变，保护前缀缓存）]
  - 游戏世界观、角色设定、规则铁律
  - 玩家基础资料、X 信息、女嘉宾列表
  - 沉浸铁律、属性禁止输出规则、玩家对白代理规则

[慢变中段（纪要序列 append-only）]
  - memoryDigest：已发生关键事件摘要
  - heartSignalHistory：历史短信记录

[动态尾段（每次生成前更新）]
  - 当日节目安排（docs/05 对应天）
  - 当前属性值
  - 玩家前日采访回答（如有）
  - 昨日穿搭
  - 随机事件指令
```

**铁律**：稳定前缀字节级不变；随机化、动态内容只放尾段。

---

## 六、女嘉宾出场规范（P0-1 核心修复）

### 6.1 生成时机

1. 玩家完成报名（OnboardingFlow 最后一步）时触发
2. `femaleCastRegistry.ts` 中的 8 人池随机抽取 5 位（职业尽量不重复）
3. 为每位被选女嘉宾绑定一位男嘉宾作为其 X（不得重复使用玩家的 X）
4. 结果写入 `GameSave.selectedFemaleCast`，存入 localStorage

### 6.2 Day1 提示词注入规范

```typescript
// dayPrompt.ts 中 Day1 稳定前缀必须包含：
const femaleCastSection = `
【本季除玩家外的5位女性出演者】
${game.selectedFemaleCast.map((f, i) => `
${i + 1}. ${f.name}｜${f.mbti}｜${f.age}岁｜职业暂保密
   性格标签：${f.personality}
   （Day14前禁止透露其X关系，仅公开姓名/MBTI/兴趣爱好）
`).join('')}

【Day1剧情铁律】
- 必须描写12位出演者陆续入住：玩家 + 5位女嘉宾 + 6位男嘉宾
- 每位女嘉宾至少有一段具体的入住反应或自我介绍描写
- 男嘉宾不得全部围绕玩家，必须展现独立的好奇与互动
- 仅公开姓名、MBTI、兴趣爱好，禁止透露年龄、职业、X关系
`;
```

### 6.3 验收清单

- [ ] Day1 剧情中所有 12 位出演者均有出场
- [ ] 5 位女嘉宾有姓名、MBTI 介绍
- [ ] 女嘉宾之间有互动（不只是背景板）
- [ ] 男嘉宾之间有独立互动
- [ ] 无年龄/职业/X 泄露
- [ ] `test/dayLoop.smoke.test.ts` 覆盖 Day1 出演者完整性断言

---

## 七、属性变化防御管线（五步，不可绕过）

```
AI 输出属性变化
    ↓
① schema 校验（字段白名单/类型/丢弃 NaN）
    ↓
② 单笔区间截断（按 docs/04 区间表）
    ↓
③ 每日账本裁剪（当日净变化 ≤30，非 forced 事件）
    ↓
④ forced 事件豁免通道（撞见/被拒/约会暧昧高峰）
    ↓
⑤ 末端 clamp(0, 100) → 落库 + 审计日志
```

---

## 八、JSON 容错规范（P0-3）

`src/lib/aiJson.ts` 中的解析器必须依次尝试：

1. 直接解析完整文本
2. 提取 Markdown fenced JSON（```json ... ```）
3. 提取最外层 `{...}` 对象
4. 提取最外层 `[...]` 数组（论坛/观察室）
5. 全部失败时：发起格式修复请求（不是重新完整生成）
6. 修复请求失败时：以节目内口径提示用户，不暴露"JSON/模型"等幕后词

---

## 九、模块提示词禁止规则（P0-2）

以下规则必须出现在**每一个**模块的 system prompt 中：

```text
【属性数值禁止规则】
不得在输出内容中出现任何属性名（心动值、信任值、情感能量、观众缘、
情报值、嫉妒值）或量化数字（+5、-10、70分、数值、属性等）。
统一以定性描写替代：
- "两人之间有些微妙的氛围"而非"心动值升至70"
- "她今天看起来状态不太好"而非"情感能量-15"
- "大家对他的印象明显变好了"而非"观众缘+10"
```

适用模块：观察室、弹幕、论坛、同人、X 视角

---

## 十、存档版本与升档约定

| Schema | 当前版本 | 升档策略 |
|--------|---------|---------|
| DaySave | version: 2 | 破坏性变更时旧档隔离+导出逃生口，不写迁移函数 |
| GameSave | version: 1 | additive 字段扩展不升版本 |
| Day0Save | version: 1 | additive 字段扩展不升版本 |

**存储纪律**：所有 `localStorage.setItem` 必须通过 `safeSetItem` 封装，配额超限浮出 `StorageErrorToast`，不得静默丢失。

---

## 十一、UI 规范摘要

| 规范项 | 要求 |
|--------|------|
| 整体风格 | 粉蓝紫渐变 + 毛玻璃拟态（韩综氛围） |
| 色调基准 | 以开场页和 Day0 为全局统一基准 |
| 剧情正文字号 | ≥16px（移动），17px（桌面），用 `.narrative-text` |
| 模块抽屉 | BottomSheet 半屏（观察室/论坛/同人）/ 近全屏暗场（X视角）|
| X 视角文字 | 暗场背景下用 `text-white/90`，对比度 ≥4.5:1 |
| 触控目标 | ≥44×44pt |
| 加载态 | 骨架屏（GeneratingPlaceholder），节目内口径文案 |
| 禁止 | 工业风、赛博朋克、极简商务风、突兀高饱和按钮 |
| 移动端 | 375px 无横向滚动 |

---

## 十二、测试覆盖要求

| 测试文件 | 覆盖内容 | 要求 |
|----------|---------|------|
| `test/dayLoop.smoke.test.ts` | Day1 12 位出演者 | 必须断言 5 位女嘉宾出现 |
| `test/e2b-smoke.test.ts` | Day0→Day21→后日谈端到端 | 5/5 全通过 |
| `test/femaleCast.test.ts` | 女嘉宾抽取+X绑定 | 全覆盖 |
| `test/day21.test.ts` | Day21 无心动短信 | 必须覆盖 |
| `test/attributeLeakScan.test.ts` | 5 模块沉浸铁律 | 必须覆盖 |
| `test/aiJson.test.ts` | 17 种异常场景 | 全覆盖 |
| `test/encounter.test.ts` | 撞见判定+能量惩罚 | 全覆盖 |
| `test/privilegeCards.test.ts` | 特权卡全生命周期 | 全覆盖 |

**三绿门（每次交付前必跑）**：
```bash
npx tsc --noEmit && npx vitest run && npm run build
```

---

## 十三、开发禁止事项

- 禁止：一次性开发超出当前迭代范围的功能
- 禁止：把 API Key 硬编码在任何代码中
- 禁止：在任何玩家可见界面出现幕后词
- 禁止：存档字段做破坏性变更而不隔离旧档
- 禁止：提示词的稳定前缀做字节级改动（破坏前缀缓存）
- 禁止：跳过三绿门验证直接声称完成
- 禁止：让属性变化绕过五步防御管线直接赋值
- 禁止：Day14 前在任何内容中泄露 X 关系
