"use client";

/**
 * 存档错误浮层（F1 · 丢档可见化）
 *
 * 订阅 safeStorage 的 onStorageError，把"录制档案保存失败/空间不足"以节目内口径
 * 浮出给玩家（替代此前的静默吞档），并提供「导出档案」逃生口（downloadSave）。
 * 全局挂载于 RootLayout，不依赖 DailyFlow。
 */

import { useEffect, useState } from "react";
import { onStorageError, type StorageErrorDetail } from "@/lib/safeStorage";
import { downloadSave } from "@/lib/saveManager";
import styles from "./StorageErrorToast.module.css";

export default function StorageErrorToast() {
  const [error, setError] = useState<StorageErrorDetail | null>(null);

  useEffect(() => {
    return onStorageError((detail) => setError(detail));
  }, []);

  if (!error) {
    return null;
  }

  return (
    <div role="alert" aria-live="assertive" className={styles.toast}>
      <p className={styles.msg}>{error.message}</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={`press-feedback ${styles.btn} ${styles.primary}`}
          onClick={() => {
            downloadSave();
          }}
        >
          导出档案备份
        </button>
        <button
          type="button"
          className={`press-feedback ${styles.btn}`}
          onClick={() => setError(null)}
        >
          知道了
        </button>
      </div>
    </div>
  );
}
