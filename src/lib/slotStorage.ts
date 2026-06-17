/**
 * Slot Storage — 多槽位存档管理
 *
 * 每个槽位存储一份完整的 SaveBundle 快照。
 * 槽位元信息（名称、日期等）保存在索引中。
 */

import { exportSave, restoreSave, type SaveBundle } from "./saveManager";
import {
  safeSetItem,
  safeSetItemCompressed,
  getItemDecompressed,
} from "./safeStorage";

const SLOT_INDEX_KEY = "ai-transit-love:save-slots-index";
const SLOT_PREFIX = "ai-transit-love:save-slot:";
const ACTIVE_SLOT_KEY = "ai-transit-love:active-slot";
const MAX_SLOTS = 5;

export interface SaveSlotMeta {
  id: string;
  name: string;
  currentDay: number;
  playerName: string;
  savedAt: string;
}

function loadSlotIndex(): SaveSlotMeta[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SLOT_INDEX_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SaveSlotMeta[];
  } catch {
    return [];
  }
}

function saveSlotIndex(index: SaveSlotMeta[]) {
  if (typeof window === "undefined") return;
  // 失败不再静默：safeSetItem 会向 UI 浮出配额错误
  safeSetItem(SLOT_INDEX_KEY, JSON.stringify(index));
}

function getSlotKey(slotId: string): string {
  return `${SLOT_PREFIX}${slotId}`;
}

function loadSlotBundle(slotId: string): SaveBundle | null {
  if (typeof window === "undefined") return null;
  try {
    // 自动识别压缩/未压缩（向后兼容旧的未压缩槽位）
    const raw = getItemDecompressed(getSlotKey(slotId));
    if (!raw) return null;
    return JSON.parse(raw) as SaveBundle;
  } catch {
    return null;
  }
}

function saveSlotBundle(slotId: string, bundle: SaveBundle): boolean {
  if (typeof window === "undefined") return false;
  // 全量快照体积大，压缩存储；失败浮出 UI 而非静默吞档
  const result = safeSetItemCompressed(getSlotKey(slotId), JSON.stringify(bundle));
  return result.ok;
}

/**
 * 获取当前活跃槽位 ID
 */
export function getActiveSlotId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_SLOT_KEY);
}

/**
 * 设置当前活跃槽位
 */
export function setActiveSlotId(slotId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACTIVE_SLOT_KEY, slotId);
}

/**
 * 列出所有已保存的槽位
 */
export function listSlots(): SaveSlotMeta[] {
  return loadSlotIndex().sort((a, b) => a.savedAt.localeCompare(b.savedAt));
}

/**
 * 检查是否还能创建新槽位
 */
export function canCreateSlot(): boolean {
  return loadSlotIndex().length < MAX_SLOTS;
}

/**
 * 获取槽位数量上限
 */
export function getMaxSlots(): number {
  return MAX_SLOTS;
}

/**
 * 保存当前游戏进度到指定槽位（新建或覆盖）
 */
export function saveToSlot(slotId: string, name: string): SaveSlotMeta {
  const bundle = exportSave();
  saveSlotBundle(slotId, bundle);

  const meta: SaveSlotMeta = {
    id: slotId,
    name,
    currentDay: bundle.currentDay,
    playerName: bundle.playerName,
    savedAt: new Date().toISOString(),
  };

  const index = loadSlotIndex();
  const existingIdx = index.findIndex((s) => s.id === slotId);
  if (existingIdx >= 0) {
    index[existingIdx] = meta;
  } else {
    index.push(meta);
  }
  saveSlotIndex(index);
  setActiveSlotId(slotId);

  return meta;
}

/**
 * 从指定槽位加载游戏进度（覆盖当前 localStorage）
 */
export function loadFromSlot(slotId: string): number {
  const bundle = loadSlotBundle(slotId);
  if (!bundle) {
    throw new Error("槽位数据不存在");
  }

  const count = restoreSave(bundle);
  setActiveSlotId(slotId);

  return count;
}

/**
 * 删除指定槽位
 */
export function deleteSlot(slotId: string) {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(getSlotKey(slotId));

  const index = loadSlotIndex().filter((s) => s.id !== slotId);
  saveSlotIndex(index);

  if (getActiveSlotId() === slotId) {
    window.localStorage.removeItem(ACTIVE_SLOT_KEY);
  }
}

/**
 * 重命名指定槽位
 */
export function renameSlot(slotId: string, newName: string) {
  const index = loadSlotIndex();
  const slot = index.find((s) => s.id === slotId);
  if (slot) {
    slot.name = newName;
    saveSlotIndex(index);
  }
}

/**
 * 快速保存：将当前进度保存到活跃槽位，若无则新建
 */
export function quickSave(name?: string): SaveSlotMeta | null {
  const activeId = getActiveSlotId();
  const slotId = activeId ?? `slot-${Date.now()}`;
  const slotName = name ?? generateDefaultName();

  return saveToSlot(slotId, slotName);
}

/**
 * 快速加载：加载活跃槽位的进度
 */
export function quickLoad(): number {
  const activeId = getActiveSlotId();
  if (!activeId) {
    throw new Error("没有活跃的存档槽位");
  }
  return loadFromSlot(activeId);
}

/**
 * 将当前游戏进度快速保存为新槽位
 */
export function saveAsNewSlot(name: string): SaveSlotMeta | null {
  if (!canCreateSlot()) return null;

  const slotId = `slot-${Date.now()}`;
  return saveToSlot(slotId, name);
}

function generateDefaultName(): string {
  const bundle = exportSave();
  const now = new Date();
  const time = `${now.getMonth() + 1}/${now.getDate()} ${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;
  return `Day${bundle.currentDay} ${time}`;
}
