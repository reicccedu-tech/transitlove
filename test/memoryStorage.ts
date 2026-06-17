/**
 * In-memory localStorage shim（E2a）
 *
 * 复刻 Web Storage 的最小可用子集（getItem/setItem/removeItem/clear/key/length），
 * 挂到 globalThis.window 与 globalThis.localStorage 上，使依赖 `window.localStorage`
 * 的源码可在 Node 下原样运行。可单独 import 供需要直接读写存储的测试使用。
 */

class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

let memoryStorage: MemoryStorage | null = null;

/** 安装 shim 到全局（幂等）。 */
export function installMemoryStorage(): MemoryStorage {
  if (!memoryStorage) {
    memoryStorage = new MemoryStorage();
  }

  const g = globalThis as unknown as {
    window?: unknown;
    localStorage?: Storage;
  };

  if (typeof g.window === "undefined") {
    g.window = g as unknown;
  }
  (g.window as { localStorage?: Storage }).localStorage = memoryStorage;
  g.localStorage = memoryStorage;

  return memoryStorage;
}

/** 清空 in-memory 存储（测试隔离用）。 */
export function resetMemoryStorage(): void {
  memoryStorage?.clear();
}

/** 取当前 shim 实例（按需安装）。 */
export function getMemoryStorage(): MemoryStorage {
  return memoryStorage ?? installMemoryStorage();
}
