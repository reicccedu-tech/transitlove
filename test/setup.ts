/**
 * Vitest 全局 setup（E2a · 质量保障）
 *
 * 源码（storage.ts / DayManager.ts 等）在浏览器里直接访问 `window.localStorage`。
 * Node 环境下没有 window，这里挂一个 in-memory 的 localStorage / window shim，
 * 让现有存储逻辑无需改造即可在测试中运行；每个测试前自动清空，保证隔离。
 */
import { beforeEach, afterEach } from "vitest";
import { installMemoryStorage, resetMemoryStorage } from "./memoryStorage";

installMemoryStorage();

beforeEach(() => {
  resetMemoryStorage();
});

afterEach(() => {
  resetMemoryStorage();
});
