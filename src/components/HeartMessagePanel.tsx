"use client";

import { Heart, MessageSquareHeart, Clock, Send } from "lucide-react";
import { useState, useEffect } from "react";
import { MALE_CAST } from "@/types/game";
import { loadMessageHistory, saveMessageHistory, MessageHistory, ReceivedMessage } from "@/lib/storage";

interface HeartMessagePanelProps {
  recipient: string;
  content: string;
  onRecipientChange: (value: string) => void;
  onContentChange: (value: string) => void;
  onComplete: () => void;
  onSaveHistory?: () => void;
  currentDay: number;
}

export function HeartMessagePanel({
  recipient,
  content,
  onRecipientChange,
  onContentChange,
  onComplete,
  onSaveHistory,
  currentDay,
}: HeartMessagePanelProps) {
  const [history, setHistory] = useState<MessageHistory>({ messages: [] });
  const [showHistory, setShowHistory] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const saved = loadMessageHistory();
    setHistory(saved);
  }, []);

  const handleSend = () => {
    if (!recipient.trim() || !content.trim() || sending) return;

    const newHistory: MessageHistory = {
      messages: [
        ...history.messages,
        {
          day: currentDay,
          from: "玩家",
          to: recipient,
          content,
          timestamp: new Date().toISOString(),
        },
      ],
    };

    saveMessageHistory(newHistory);
    setHistory(newHistory);
    onSaveHistory?.();

    // 高光时刻：信封飞出动效播完再交还流程。
    // prefers-reduced-motion 用户跳过等待，立即完成。
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      onComplete();
      return;
    }
    setSending(true);
    window.setTimeout(() => {
      setSending(false);
      onComplete();
    }, 560);
  };

  const isReady = recipient.trim() && content.trim();

  const receivedMessages = history.messages.filter(
    (msg) => msg.to === "玩家" && msg.day <= currentDay
  );

  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Heart
            className={`h-5 w-5 text-[#f472b6] ${sending ? "anim-heartbeat" : ""}`}
          />
          <h3 className="text-lg font-semibold text-[#312938]">心动短信</h3>
        </div>
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="flex items-center gap-1 text-sm text-[#7a6b7d] hover:text-[#5f5566] transition-colors"
        >
          <MessageSquareHeart className="h-4 w-4" />
          短信历史
        </button>
      </div>

      {showHistory && (
        <div className="mb-4 p-3 rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-100">
          <h4 className="text-sm font-semibold text-[#7a6b7d] mb-2">发送记录</h4>
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {history.messages.filter((m) => m.from === "玩家").length === 0 ? (
              <p className="text-xs text-[#8b7a8c]">暂无发送记录</p>
            ) : (
              history.messages
                .filter((m) => m.from === "玩家")
                .slice()
                .reverse()
                .map((msg, index) => (
                  <div
                    key={index}
                    className="text-xs p-2 bg-white rounded-lg"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-[#5f5566]">Day{msg.day} → {msg.to}</span>
                      <span className="text-[#8b7a8c]">{new Date(msg.timestamp).toLocaleDateString()}</span>
                    </div>
                    <p className="text-[#4c4252]">{msg.content}</p>
                  </div>
                ))
            )}
          </div>
          
          {receivedMessages.length > 0 && (
            <>
              <h4 className="text-sm font-semibold text-[#7a6b7d] mb-2 mt-3">收到的短信</h4>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {receivedMessages.slice().reverse().map((msg: ReceivedMessage, index) => (
                  <div
                    key={index}
                    className="text-xs p-2 bg-white rounded-lg border-l-2 border-purple-300"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-[#5f5566]">Day{msg.day} · 匿名</span>
                    </div>
                    <p className="text-[#4c4252]">{msg.content}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      <div className="mb-4">
        <label className="block text-sm font-medium text-[#5f5566] mb-2">
          选择收件人 <span className="text-red-400">*</span>
        </label>
        <select
          value={recipient}
          onChange={(e) => onRecipientChange(e.target.value)}
          className="soft-input w-full rounded-lg px-4 py-3 text-sm"
        >
          <option value="">请选择...</option>
          {MALE_CAST.map((member) => (
            <option key={member.name} value={member.name}>
              {member.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-[#5f5566] mb-2">
          短信内容 <span className="text-red-400">*</span>
        </label>
        <textarea
          value={content}
          onChange={(e) => onContentChange(e.target.value)}
          placeholder="这一条必须由你亲自写..."
          rows={4}
          className="soft-input w-full min-h-28 resize-y rounded-lg px-4 py-3 text-sm leading-6"
        />
      </div>

      <button
        onClick={handleSend}
        disabled={!isReady || sending}
        className="press-feedback mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Send className={`h-5 w-5 ${sending ? "anim-envelope-out" : ""}`} />
        {sending ? "送达中…" : "发送心动短信"}
      </button>

      <div className="mt-3 flex items-center justify-center gap-2 text-xs text-[#8b7a8c]">
        <Clock className="h-3 w-3" />
        <span>短信发送后将匿名送达对方</span>
      </div>
    </section>
  );
}