"use client";

import { MessageSquareLock, Send } from "lucide-react";

interface AnonymousXChatPanelProps {
  dateTarget: string;
  question: string;
  reply: string;
  busy: boolean;
  onQuestionChange: (value: string) => void;
  onSend: () => void;
}

export function AnonymousXChatPanel({
  dateTarget,
  question,
  reply,
  busy,
  onQuestionChange,
  onSend,
}: AnonymousXChatPanelProps) {
  const canSend = question.trim().length > 0 && !busy && !reply.trim();

  return (
    <section className="glass-panel anim-fade-in-up rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <MessageSquareLock className="h-5 w-5 text-[#a78bfa]" />
        <h3 className="text-lg font-semibold text-[#312938]">匿名短信交流</h3>
      </div>
      <p className="text-sm leading-relaxed text-[#7a6b7d]">
        节目组安排你在私密空间，向
        <span className="font-medium text-[#5f5566]"> {dateTarget} </span>
        的前任发送一条匿名提问。对方将以匿名短信回复——你并不知道 TA 是谁。
      </p>

      {!reply.trim() ? (
        <div className="space-y-3">
          <label className="block text-sm font-medium text-[#5f5566]">
            你的匿名提问
          </label>
          <textarea
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            rows={4}
            maxLength={280}
            placeholder="可以问与今晚约会对象相关的问题…"
            className="w-full resize-none rounded-xl border border-purple-100 bg-white/70 px-4 py-3 text-sm leading-relaxed text-[#312938] placeholder:text-[#b8a9bc] focus:border-pink-300 focus:outline-none focus:ring-2 focus:ring-pink-100"
          />
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            className="press-feedback flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-3 font-semibold text-white shadow-lg transition-all hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {busy ? "等待匿名回复…" : "发送匿名提问"}
          </button>
        </div>
      ) : (
        <div className="space-y-3 stagger-parent">
          <div
            className="glass-quiet-card anim-fade-in-up rounded-lg p-3 text-sm leading-relaxed"
            style={{ "--i": 0 } as React.CSSProperties}
          >
            <span className="mr-2 inline-flex rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-600">
              你 · 匿名
            </span>
            {question}
          </div>
          <div
            className="glass-quiet-card anim-fade-in-up rounded-lg p-3 text-sm leading-relaxed"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            <span className="mr-2 inline-flex rounded-full bg-pink-100 px-2 py-0.5 text-xs font-semibold text-pink-600">
              匿名回复
            </span>
            {reply}
          </div>
        </div>
      )}
    </section>
  );
}
