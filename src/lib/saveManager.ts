/**
 * Save Manager — 导出 / 导入所有游戏存档
 *
 * 聚合 localStorage 中所有 "ai-transit-love:" 前缀的 key，
 * 打包成单一 JSON 文件供用户下载，或从 JSON 文件还原到 localStorage。
 */

const STORAGE_PREFIX = "ai-transit-love:";

export interface SaveBundle {
  version: 1;
  exportedAt: string;
  gameName: string;
  currentDay: number;
  playerName: string;
  storage: Record<string, string>;
}

/**
 * 收集所有 ai-transit-love: 前缀的 localStorage 数据，
 * 并附加元信息（导出时间、当前天数、玩家名）。
 */
export function exportSave(): SaveBundle {
  const storage: Record<string, string> = {};

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      storage[key] = localStorage.getItem(key) ?? "";
    }
  }

  // 提取元信息
  let currentDay = 1;
  let playerName = "";
  try {
    const rawDay = storage["ai-transit-love:current-day"];
    if (rawDay) currentDay = Number.parseInt(rawDay, 10) || 1;
  } catch {
    // ignore
  }
  try {
    const rawSave = storage["ai-transit-love:mvp-save"];
    if (rawSave) {
      const envelope = JSON.parse(rawSave);
      playerName = envelope?.data?.player?.name ?? "";
    }
  } catch {
    // ignore
  }

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    gameName: "换乘恋爱〈TheBoyZ〉",
    currentDay,
    playerName,
    storage,
  };
}

/**
 * 将 SaveBundle 下载为 JSON 文件。
 */
export function downloadSave() {
  const bundle = exportSave();
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 19);
  const filename = `transit-love-save-Day${bundle.currentDay}-${timestamp}.json`;

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 解析导入的 JSON 文件内容，校验格式。
 * 返回 SaveBundle 或抛出错误。
 */
export function parseSaveFile(content: string): SaveBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("文件格式无效：不是有效的 JSON");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("文件格式无效：缺少数据");
  }

  const bundle = parsed as Record<string, unknown>;

  if (bundle.version !== 1) {
    throw new Error(`不支持的存档版本：${bundle.version}`);
  }

  if (!bundle.storage || typeof bundle.storage !== "object") {
    throw new Error("文件格式无效：缺少 storage 数据");
  }

  return bundle as unknown as SaveBundle;
}

/**
 * 将 SaveBundle 中的所有数据写入 localStorage。
 * 返回导入的 key 数量。
 */
export function restoreSave(bundle: SaveBundle): number {
  let count = 0;
  for (const [key, value] of Object.entries(bundle.storage)) {
    if (key.startsWith(STORAGE_PREFIX) && typeof value === "string") {
      localStorage.setItem(key, value);
      count++;
    }
  }
  return count;
}

/**
 * 检查当前是否有任何存档数据。
 */
export function hasAnySaveData(): boolean {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      return true;
    }
  }
  return false;
}

/**
 * 清除所有游戏存档数据（用于重新开始前的安全清理）。
 */
export function clearAllSaveData(): number {
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORAGE_PREFIX)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => localStorage.removeItem(key));
  return keysToRemove.length;
}
