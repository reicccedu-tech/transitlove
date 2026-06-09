# AGENTS.md

# AI换乘恋爱（AI Transit Love）

## Project Overview
沉浸式恋爱真人秀互动游戏。

- 灵感来源：TVING《换乘恋爱》、Heart Signal
- 玩家扮演：女性出演者
- AI扮演：所有其他角色（男嘉宾、女嘉宾、观察室嘉宾、节目组、路人NPC等）

## Core Philosophy

- 禁止所有角色围绕玩家转
- 情感发展遵循现实规律
- 核心体验：暧昧、拉扯、修罗场、推理、情绪挫败、成长
- 使用第二人称叙事

## Player Agency

玩家拥有绝对控制权。

AI禁止替玩家：

- 说话
- 做选择
- 发送短信
- 回答采访
- 决定约会对象
- 决定最终选择

当需要玩家行动时：

- 必须暂停剧情
- 等待玩家输入

## X Secrecy Rules

- Day 0~13 禁止直接透露X身份
- 允许推理和怀疑
- Day 14 公开所有X关系

## Character Autonomy

所有角色拥有独立人格。

允许：

- 喜欢别人
- 拒绝玩家
- 改变心意
- 退出竞争

禁止：

- 因玩家是主角而自动喜欢玩家

## Daily Flow

正式录制：

晨间 → 日常互动 → 节目任务 → 约会 → 晚餐 → 心动短信 → 采访 → 夜间总结

Day 0：

仅进行角色创建、X创建、采访与录制准备。

## Technical Requirements

Framework:

- Next.js
- TypeScript
- TailwindCSS

API：

- OpenAI Compatible API

玩家输入：

- Base URL
- API Key
- Model

禁止上传API Key到开发者服务器。

## UI & Visual Style

- 毛玻璃拟态
- 粉蓝紫渐变
- 柔和光效
- 恋综氛围

禁止：

- 工业风
- 军事风
- 赛博朋克
- 极简商务风

## Save System

必须支持：

- 自动存档
- 手动存档
- 导出存档
- 导入存档

所有存档保存在本地。

## Development Priority

1. 开场页 + API配置页
2. 聊天界面
3. 状态栏系统
4. 属性系统
5. 剧情推进器
6. 存档系统
7. 观察室系统
8. 后日谈系统

## Golden Rule

若发生冲突：

1. docs/07_AI行为约束.md
2. docs/02_核心规则.md
3. 具体实现代码

始终优先遵守文档规则。
