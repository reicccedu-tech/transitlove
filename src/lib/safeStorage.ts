/**
 * 安全存储层（F1 · 存档容量与丢档可见化）
 *
 * 目标：
 * 1. 写入失败不再被 `catch {}` 静默吞掉——捕获 QuotaExceededError 等，
 *    通过错误注册表浮出到 UI，让玩家可感知"录制档案空间不足"（节目内口径，禁幕后词）。
 * 2. 大体积存档（5 槽位全量快照）用 lz-string 压缩，缓解 5MB 上限压力；
 *    读取自动识别压缩/未压缩，向后兼容旧档。
 *
 * 纯逻辑层，不渲染 UI；UI 通过 onStorageError 订阅错误并自行呈现。
 */

import { compressToUTF16, decompressFromUTF16 } from "lz-string";

/** 压缩值前缀标记（用于读取时识别是否为本层压缩写入）。 */
const LZ_PREFIX = "LZ1:";

export type StorageErrorKind = "quota" | "unavailable" | "unknown";

export interface StorageErrorDetail {
  kind: StorageErrorKind;
  /** 触发错误的存储 key。 */
  key: string;
  /** 节目内口径的可读提示（禁幕后词，可直接展示给玩家）。 */
  message: string;
  /** 原始错误对象（调试用，不展示给玩家）。 */
  cause?: unknown;
}

export interface StorageWriteResult {
  ok: boolean;
  error?: StorageErrorDetail;
}

type StorageErrorListener = (detail: StorageErrorDetail) => void;

const listeners = new Set<StorageErrorListener>();

/**
 * 订阅存储错误（写入失败 / 配额超限）。返回取消订阅函数。
 * UI 层调用以浮出可感知的提示，替代此前的静默吞档。
 */
export function onStorageError(listener: StorageErrorListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitStorageError(detail: StorageErrorDetail): void {
  for (const listener of listeners) {
    try {
      listener(detail);
    } catch {
      // 监听器自身异常不应影响存储流程
    }
  }
}

/** 判定是否为配额超限错误（跨浏览器兼容）。 */
export function isQuotaExceeded(err: unknown): boolean {
  if (!(err instanceof Error) && typeof err !== "object") {
    return false;
  }
  const e = err as { name?: string; code?: number };
  return (
    e?.name === "QuotaExceededError" ||
    e?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e?.code === 22 ||
    e?.code === 1014
  );
}

function describeError(kind: StorageErrorKind, key: string, cause?: unknown): StorageErrorDetail {
  const message =
    kind === "quota"
      ? "录制档案的存储空间已满，最新进度可能未能留存。建议导出档案以备份后清理旧存档。"
      : kind === "unavailable"
        ? "当前环境无法写入录制档案存储。"
        : "录制档案保存时发生异常，最新进度可能未能留存。";
  return { kind, key, message, cause };
}

/**
 * 安全写入 localStorage。失败时不抛出、不静默：返回结果并向订阅者浮出错误。
 */
export function safeSetItem(key: string, value: string): StorageWriteResult {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ok: false, error: describeError("unavailable", key) };
  }
  try {
    window.localStorage.setItem(key, value);
    return { ok: true };
  } catch (err) {
    const kind: StorageErrorKind = isQuotaExceeded(err) ? "quota" : "unknown";
    const detail = describeError(kind, key, err);
    emitStorageError(detail);
    return { ok: false, error: detail };
  }
}

/**
 * 压缩写入：将字符串用 lz-string 压缩后存储（带 LZ 前缀标记）。
 * 适合大体积全量快照（如槽位 bundle）。失败处理同 safeSetItem。
 */
export function safeSetItemCompressed(key: string, value: string): StorageWriteResult {
  const packed = LZ_PREFIX + compressToUTF16(value);
  return safeSetItem(key, packed);
}

/**
 * 读取并自动解压：识别 LZ 前缀则解压，否则按未压缩旧档原样返回（向后兼容）。
 * 返回 null 表示 key 不存在或解压失败。
 */
export function getItemDecompressed(key: string): string | null {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }
  const raw = window.localStorage.getItem(key);
  if (raw === null) {
    return null;
  }
  if (raw.startsWith(LZ_PREFIX)) {
    const decompressed = decompressFromUTF16(raw.slice(LZ_PREFIX.length));
    return decompressed ?? null;
  }
  // 旧档：未压缩 JSON，原样返回
  return raw;
}

/** 估算 localStorage 当前占用字节数（UTF-16，按字符×2 估算）。 */
export function estimateUsageBytes(): number {
  if (typeof window === "undefined" || !window.localStorage) {
    return 0;
  }
  let total = 0;
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key === null) continue;
    const value = window.localStorage.getItem(key) ?? "";
    total += (key.length + value.length) * 2;
  }
  return total;
}

/** 多数浏览器 localStorage 上限约 5MB。 */
export const ESTIMATED_QUOTA_BYTES = 5 * 1024 * 1024;

/** 占用是否已接近上限（默认 ≥85% 触发预警，建议导出备份）。 */
export function isStorageNearCapacity(threshold = 0.85): boolean {
  return estimateUsageBytes() >= ESTIMATED_QUOTA_BYTES * threshold;
}
