"use client";

import { useState, useRef, useEffect } from "react";
import {
  Download,
  Upload,
  Trash2,
  CheckCircle,
  AlertCircle,
  FileDown,
  FileUp,
  Save,
  FolderOpen,
  Pencil,
  Clock,
  User,
  Plus,
} from "lucide-react";
import {
  downloadSave,
  parseSaveFile,
  restoreSave,
  hasAnySaveData,
  clearAllSaveData,
  type SaveBundle,
} from "@/lib/saveManager";
import {
  listSlots,
  saveToSlot,
  loadFromSlot,
  deleteSlot,
  renameSlot,
  saveAsNewSlot,
  canCreateSlot,
  getMaxSlots,
  getActiveSlotId,
  type SaveSlotMeta,
} from "@/lib/slotStorage";

interface SaveManagerPanelProps {
  onImportComplete?: () => void;
}

export function SaveManagerPanel({ onImportComplete }: SaveManagerPanelProps) {
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [importPreview, setImportPreview] = useState<SaveBundle | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [slots, setSlots] = useState<SaveSlotMeta[]>([]);
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [newSlotName, setNewSlotName] = useState("");
  const [renamingSlotId, setRenamingSlotId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [view, setView] = useState<"slots" | "file">("slots");

  const refreshSlots = () => {
    setSlots(listSlots());
    setActiveSlotId(getActiveSlotId());
  };

  useEffect(() => {
    refreshSlots();
  }, []);

  const showStatus = (type: "success" | "error", msg: string) => {
    setStatus(type);
    setMessage(msg);
    setTimeout(() => {
      setStatus("idle");
      setMessage("");
    }, 3000);
  };

  // === Slot operations ===

  const handleSaveNewSlot = () => {
    if (!newSlotName.trim()) {
      showStatus("error", "请输入存档名称");
      return;
    }
    if (!canCreateSlot()) {
      showStatus("error", `存档槽位已满（最多${getMaxSlots()}个）`);
      return;
    }

    const meta = saveAsNewSlot(newSlotName.trim());
    if (meta) {
      showStatus("success", `已保存到新槽位：${meta.name}`);
      setNewSlotName("");
      refreshSlots();
    } else {
      showStatus("error", "保存失败");
    }
  };

  const handleSaveToSlot = (slotId: string) => {
    const meta = saveToSlot(slotId, "current");
    showStatus("success", `已覆盖保存：${meta.name}`);
    refreshSlots();
  };

  const handleLoadSlot = (slotId: string) => {
    if (!window.confirm("加载存档将覆盖当前进度，确定吗？")) return;

    try {
      const count = loadFromSlot(slotId);
      showStatus("success", `已加载存档（${count}项数据）`);
      refreshSlots();
      onImportComplete?.();
    } catch (err) {
      showStatus(
        "error",
        `加载失败：${err instanceof Error ? err.message : "未知错误"}`,
      );
    }
  };

  const handleDeleteSlot = (slotId: string) => {
    if (!window.confirm("确定要删除这个存档吗？此操作不可撤销。")) return;
    deleteSlot(slotId);
    showStatus("success", "存档已删除");
    refreshSlots();
  };

  const handleStartRename = (slot: SaveSlotMeta) => {
    setRenamingSlotId(slot.id);
    setRenameValue(slot.name);
  };

  const handleConfirmRename = () => {
    if (renamingSlotId && renameValue.trim()) {
      renameSlot(renamingSlotId, renameValue.trim());
      showStatus("success", "已重命名");
      refreshSlots();
    }
    setRenamingSlotId(null);
    setRenameValue("");
  };

  // === File operations ===

  const handleFileExport = () => {
    try {
      if (!hasAnySaveData()) {
        showStatus("error", "没有可导出的存档数据");
        return;
      }
      downloadSave();
      showStatus("success", "存档已导出，请查看下载文件");
    } catch (err) {
      showStatus(
        "error",
        `导出失败：${err instanceof Error ? err.message : "未知错误"}`,
      );
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const bundle = parseSaveFile(content);
      setImportPreview(bundle);
      setStatus("idle");
      setMessage("");
    } catch (err) {
      showStatus(
        "error",
        `文件解析失败：${err instanceof Error ? err.message : "未知错误"}`,
      );
      setImportPreview(null);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleImportConfirm = () => {
    if (!importPreview) return;

    try {
      const count = restoreSave(importPreview);
      showStatus(
        "success",
        `成功导入 ${count} 项存档数据（Day${importPreview.currentDay}）`,
      );
      setImportPreview(null);
      onImportComplete?.();
      refreshSlots();
    } catch (err) {
      showStatus(
        "error",
        `导入失败：${err instanceof Error ? err.message : "未知错误"}`,
      );
    }
  };

  const handleClearAll = () => {
    if (!window.confirm("确定要清除所有存档数据吗？此操作不可撤销。")) return;

    clearAllSaveData();
    showStatus("success", "已清除所有存档数据");
    refreshSlots();
    onImportComplete?.();
  };

  return (
    <section className="glass-panel rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <FileDown className="h-5 w-5 text-[#c084fc]" />
        <h3 className="text-lg font-semibold text-[#312938]">存档管理</h3>
      </div>

      {/* View toggle */}
      <div className="flex rounded-lg bg-gray-100 p-1 mb-4">
        <button
          onClick={() => setView("slots")}
          className={`flex-1 flex items-center justify-center gap-1 py-2 text-sm font-medium rounded-md transition-all ${
            view === "slots"
              ? "bg-white text-purple-700 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Save className="h-4 w-4" />
          槽位存档
        </button>
        <button
          onClick={() => setView("file")}
          className={`flex-1 flex items-center justify-center gap-1 py-2 text-sm font-medium rounded-md transition-all ${
            view === "file"
              ? "bg-white text-purple-700 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <FileUp className="h-4 w-4" />
          文件导入/导出
        </button>
      </div>

      {/* Status message */}
      {status !== "idle" && message && (
        <div
          className={`mb-4 flex items-start gap-2 rounded-lg p-3 text-sm ${
            status === "success"
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {status === "success" ? (
            <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
          )}
          <span>{message}</span>
        </div>
      )}

      {view === "slots" ? (
        /* ==================== Slot View ==================== */
        <div className="space-y-3">
          {/* Quick save */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newSlotName}
              onChange={(e) => setNewSlotName(e.target.value)}
              placeholder="输入存档名称..."
              className="flex-1 soft-input rounded-lg px-3 py-2 text-sm"
              onKeyDown={(e) => e.key === "Enter" && handleSaveNewSlot()}
            />
            <button
              onClick={handleSaveNewSlot}
              disabled={!newSlotName.trim() || !canCreateSlot()}
              className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-2 text-sm font-medium text-white transition-all hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="h-4 w-4" />
              保存
            </button>
          </div>

          {!canCreateSlot() && (
            <p className="text-xs text-[#a89aa9] text-center">
              已达存档上限（{getMaxSlots()}个），请删除旧存档后重试
            </p>
          )}

          {/* Slot list */}
          {slots.length === 0 ? (
            <div className="text-center py-6">
              <Save className="h-10 w-10 text-[#d1d5db] mx-auto mb-2" />
              <p className="text-sm text-[#8b7a8c]">暂无存档</p>
              <p className="text-xs text-[#a89aa9] mt-1">
                输入名称后点击保存，创建第一个存档
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className={`rounded-lg border p-3 transition-all ${
                    slot.id === activeSlotId
                      ? "border-purple-300 bg-purple-50"
                      : "border-gray-200 bg-white hover:border-purple-200"
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0">
                      {renamingSlotId === slot.id ? (
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="flex-1 soft-input rounded px-2 py-1 text-sm"
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleConfirmRename();
                              if (e.key === "Escape") setRenamingSlotId(null);
                            }}
                          />
                          <button
                            onClick={handleConfirmRename}
                            className="text-xs text-purple-600 hover:text-purple-800"
                          >
                            确定
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-[#312938] text-sm truncate">
                            {slot.name}
                          </h4>
                          {slot.id === activeSlotId && (
                            <span className="inline-flex rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-600">
                              当前
                            </span>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-3 mt-1 text-xs text-[#8b7a8c]">
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {slot.playerName || "未知"}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Day{slot.currentDay}
                        </span>
                        <span>
                          {new Date(slot.savedAt).toLocaleDateString("zh-CN")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleLoadSlot(slot.id)}
                      className="flex items-center gap-1 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 px-3 py-1.5 text-xs font-medium text-white transition-all hover:shadow-sm"
                    >
                      <FolderOpen className="h-3 w-3" />
                      加载
                    </button>
                    <button
                      onClick={() => handleStartRename(slot)}
                      className="flex items-center gap-1 rounded-md bg-white border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 transition-all hover:bg-gray-50"
                    >
                      <Pencil className="h-3 w-3" />
                      重命名
                    </button>
                    <button
                      onClick={() => handleDeleteSlot(slot.id)}
                      className="flex items-center gap-1 rounded-md bg-white border border-red-200 px-3 py-1.5 text-xs font-medium text-red-500 transition-all hover:bg-red-50 ml-auto"
                    >
                      <Trash2 className="h-3 w-3" />
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* ==================== File View ==================== */
        <div className="space-y-3">
          {/* Import preview */}
          {importPreview && (
            <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
              <h4 className="font-semibold text-[#312938] mb-2">导入预览</h4>
              <div className="space-y-1 text-sm text-[#5f5566]">
                <p>游戏：{importPreview.gameName}</p>
                <p>玩家：{importPreview.playerName || "未知"}</p>
                <p>进度：Day {importPreview.currentDay}</p>
                <p>
                  导出时间：
                  {new Date(importPreview.exportedAt).toLocaleString("zh-CN")}
                </p>
                <p>存档项数：{Object.keys(importPreview.storage).length}</p>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={handleImportConfirm}
                  className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-2 text-sm font-medium text-white transition-all hover:shadow-md"
                >
                  <Upload className="h-4 w-4" />
                  确认导入
                </button>
                <button
                  onClick={() => setImportPreview(null)}
                  className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-[#7a6b7d] shadow-sm transition-all hover:bg-purple-50"
                >
                  取消
                </button>
              </div>
            </div>
          )}

          <button
            onClick={handleFileExport}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 font-semibold text-white shadow-lg transition-all hover:shadow-xl"
          >
            <Download className="h-5 w-5" />
            导出存档文件
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-[#5f5566] shadow-lg transition-all hover:bg-purple-50"
          >
            <Upload className="h-5 w-5" />
            导入存档文件
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleFileSelect}
            className="hidden"
          />

          <button
            onClick={handleClearAll}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-6 py-3 font-semibold text-red-500 shadow-sm transition-all hover:bg-red-50"
          >
            <Trash2 className="h-5 w-5" />
            清除所有存档
          </button>
        </div>
      )}

      <p className="mt-4 text-center text-xs text-[#a89aa9]">
        {view === "slots"
          ? `最多支持 ${getMaxSlots()} 个存档槽位`
          : "存档以 JSON 文件格式保存，包含所有游戏进度数据"}
      </p>
    </section>
  );
}
