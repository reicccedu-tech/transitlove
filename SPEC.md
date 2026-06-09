# SPEC.md

# TBZ换乘恋爱（TBZ Transit Love）MVP开发规格

本文件用于指导 Codex 进入开发阶段。

目标：

先完成一个可以运行、可以预览、可以逐步扩展的最小可行版本（MVP）。

不要一次性实现全部系统。

---

# 一、MVP阶段目标

第一阶段目标：

完成从玩家进入游戏到生成Day0前置内容的基础闭环。

必须实现：

1. 项目初始化
2. API配置页
3. 玩家角色创建页
4. X选择页
5. 分手故事页
6. X介绍信素材页
7. 见面前采访页
8. 本地存档
9. 基础AI请求封装
10. 基础UI主题

---

# 二、第一阶段暂不实现内容

第一阶段不要实现：

- Day1~Day21完整流程
- 观察室系统
- 论坛系统
- 后日谈系统
- 完整属性计算系统
- 完整随机事件系统
- 完整短信系统
- 最终告白系统

这些功能在后续阶段开发。

---

# 三、推荐技术栈

前端框架：

- Next.js
- TypeScript

样式：

- TailwindCSS
- 自定义CSS变量
- 毛玻璃卡片
- 粉蓝紫渐变背景

状态管理：

- React state
- localStorage
- 后续可升级为 IndexedDB

AI接口：

- OpenAI Compatible API

---

# 四、项目目录建议

```text
TBZ-TransitLove/

├─ README.md
├─ AGENTS.md
├─ SPEC.md

├─ docs/

├─ src/
│  ├─ app/
│  ├─ components/
│  ├─ lib/
│  ├─ types/
│  └─ styles/

├─ public/
├─ styles/
└─ saves/
```

---

# 五、MVP页面结构

## 1. Landing Page

功能：

- 展示项目名：TBZ换乘恋爱
- 展示副标题：TBZ Transit Love
- 展示开始按钮
- 展示视觉氛围：粉蓝紫渐变 + 毛玻璃卡片

按钮：

- 开始报名

点击后进入 API配置页。

---

## 2. API配置页

字段：

- API Base URL
- API Key
- Model

要求：

- API Key仅本地保存
- 不上传开发者服务器
- 提供“测试连接”按钮
- 提供“保存并继续”按钮

保存结构：

```json
{
  "baseUrl": "",
  "apiKey": "",
  "model": ""
}
```

---

## 3. 玩家角色创建页

字段：

- 姓名
- 年龄
- 职业
- MBTI
- 外貌关键词
- 性格标签
- 补充描述

要求：

- 外貌关键词最多5个
- 性格标签最多5个
- 补充描述为多行文本
- 页面风格像节目报名表

---

## 4. X选择页

玩家必须从以下六位男性出演者中选择X：

- 金泳勋
- 李贤在
- 李柱延
- 池昌民(Q)
- 金善旴
- 孙英宰(Eric)

选择后填写：

- 恋爱时长
- 分手时间
- 分手原因
- 当前关系状态

---

## 5. 分手故事页

字段：

- 相识过程
- 恋爱过程
- 分手经过
- 分手后的状态
- 最遗憾的事情

---

## 6. 未寄出信页

字段：

- 如果还能说一句话
- 如果重来一次
- 我最想问你的问题
- 至今没说出口的话

该内容用于后续：

- Day0采访
- X见面剧情
- 最终告白
- 后日谈

---

## 7. X介绍信素材页

字段：

- X最喜欢你的地方
- X最讨厌你的地方
- X认为你的优点
- X认为你的缺点
- X觉得最遗憾的事情
- 如果向陌生人介绍你，X会怎么说

系统后续会根据素材润色为 Day1 读信环节的正式信件。

---

## 8. 见面前采访页

节目组随机或固定展示3~5个问题。

基础问题：

- 为什么参加节目？
- 还爱着X吗？
- 最害怕发生什么？
- 如果见到X第一句话会说什么？
- 你希望通过节目得到什么？

玩家必须回答。

---

# 六、MVP数据结构

建议保存为：

```json
{
  "api": {
    "baseUrl": "",
    "apiKey": "",
    "model": ""
  },
  "player": {
    "name": "",
    "age": "",
    "job": "",
    "mbti": "",
    "appearanceKeywords": [],
    "personalityTags": [],
    "extraDescription": ""
  },
  "ex": {
    "selectedMaleCast": "",
    "relationshipDuration": "",
    "breakupTime": "",
    "breakupReason": "",
    "currentRelationshipState": ""
  },
  "breakupStory": {
    "firstMeeting": "",
    "relationshipProcess": "",
    "breakupProcess": "",
    "afterBreakup": "",
    "biggestRegret": ""
  },
  "unsentLetter": {
    "oneMoreSentence": "",
    "ifRestart": "",
    "question": "",
    "unsaidWords": ""
  },
  "xIntroLetterMaterial": {
    "favoritePart": "",
    "dislikedPart": "",
    "strengths": "",
    "weaknesses": "",
    "regret": "",
    "introduction": ""
  },
  "preMeetingInterview": {
    "answers": []
  }
}
```

---

# 七、MVP完成标准

第一阶段完成后，应满足：

- 可以打开本地网页
- 可以进入开场页
- 可以填写API配置
- 可以创建玩家角色
- 可以选择X
- 可以填写分手故事
- 可以填写未寄出信
- 可以填写X介绍信素材
- 可以完成见面前采访
- 所有内容能保存到本地
- 刷新页面后数据不丢失
- UI符合粉蓝紫渐变和毛玻璃风格

---

# 八、后续阶段规划

## 第二阶段：Day0剧情生成

实现：

- 根据玩家信息生成Day0开场
- 与X见面前等待室
- X一对一见面剧情
- 见面后采访
- 生成Day1前置状态

## 第三阶段：正式录制循环

实现：

- Day1~Day21日程
- 晨间状态栏
- 约会任务
- 心动短信
- 夜间采访

## 第四阶段：恋综生态

实现：

- 观察室
- 论坛
- 弹幕
- 观众缘

## 第五阶段：结局与后日谈

实现：

- 最终告白
- 后日谈
- Reunion
- 社交媒体动态

---

# 九、Codex开发注意事项

Codex在开发时必须：

1. 先阅读 README.md
2. 再阅读 AGENTS.md
3. 再阅读 docs/08_UI设计规范.md
4. 再阅读 docs/09_玩家开场配置.md
5. 第一阶段只实现MVP，不要超范围开发

禁止：

- 一次性实现全部系统
- 忽略本地存储安全
- 将API Key写死在代码中
- 把论坛、观察室、后日谈提前塞入MVP
- 改变玩家X只能从六位男嘉宾中选择的规则
