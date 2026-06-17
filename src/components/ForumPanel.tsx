"use client";

import { useState, useEffect, type CSSProperties } from "react";
import {
  MessageSquare,
  ThumbsUp,
  Send,
  TrendingUp,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  ForumPost,
  loadForumState,
  getHotPosts,
  likePost,
  addComment,
  generateMockPosts,
  addPost,
} from "@/lib/forumStorage";

interface ForumPanelProps {
  day: number;
  onComplete: () => void;
  onRefreshAI?: () => void;
}

function PostCard({
  post,
  index = 0,
  onLike,
  onAddComment,
}: {
  post: ForumPost;
  index?: number;
  onLike: () => void;
  onAddComment: (content: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [commentContent, setCommentContent] = useState("");
  const [showCommentInput, setShowCommentInput] = useState(false);

  const handleSubmitComment = () => {
    if (commentContent.trim()) {
      onAddComment(commentContent);
      setCommentContent("");
      setShowCommentInput(false);
    }
  };

  return (
    <div
      className="rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 p-4 mb-4"
      style={{ "--i": index } as CSSProperties}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <h4 className="font-semibold text-[#312938]">{post.title}</h4>
          <p className="text-xs text-[#8b7a8c]">
            {post.author} · Day{post.day} ·{" "}
            {new Date(post.createdAt).toLocaleDateString()}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-xs text-[#7a6b7d]">
          <TrendingUp className="h-3 w-3" />
          {post.hotScore}
        </span>
      </div>

      <p className="text-sm text-[#4c4252] mb-3">{post.content}</p>

      {post.effects && (
        <div className="flex flex-wrap gap-2 mb-3">
          {post.effects.audienceAffinity && (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-600">
              观众缘 +{post.effects.audienceAffinity}
            </span>
          )}
          {post.effects.affection && (
            <span className="inline-flex items-center gap-1 rounded-full bg-pink-100 px-2 py-0.5 text-xs font-medium text-pink-600">
              心动值 +{post.effects.affection}
            </span>
          )}
          {post.effects.trust && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-600">
              信任值 +{post.effects.trust}
            </span>
          )}
        </div>
      )}

      <div className="flex items-center gap-4 text-sm">
        <button
          onClick={onLike}
          className="flex items-center gap-1 text-[#7a6b7d] hover:text-pink-500 transition-colors"
        >
          <ThumbsUp className="h-4 w-4" />
          <span>{post.likes}</span>
        </button>
        <button
          onClick={() => setShowCommentInput(!showCommentInput)}
          className="flex items-center gap-1 text-[#7a6b7d] hover:text-purple-500 transition-colors"
        >
          <MessageSquare className="h-4 w-4" />
          <span>{post.comments.length}</span>
        </button>
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-1 text-[#7a6b7d] hover:text-purple-500 transition-colors ml-auto"
        >
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
          <span>{expanded ? "收起评论" : "查看评论"}</span>
        </button>
      </div>

      {expanded && post.comments.length > 0 && (
        <div className="mt-3 pt-3 border-t border-purple-100">
          <div className="space-y-2">
            {post.comments.map((comment) => (
              <div key={comment.id} className="flex items-start gap-2">
                <span className="text-xs font-medium text-[#7a6b7d] flex-shrink-0">
                  {comment.author}:
                </span>
                <p className="text-xs text-[#4c4252]">{comment.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {showCommentInput && (
        <div className="mt-3 pt-3 border-t border-purple-100">
          <div className="flex gap-2">
            <input
              type="text"
              value={commentContent}
              onChange={(e) => setCommentContent(e.target.value)}
              placeholder="写下你的评论..."
              className="flex-1 soft-input rounded-lg px-3 py-2 text-sm"
              onKeyDown={(e) => e.key === "Enter" && handleSubmitComment()}
            />
            <button
              onClick={handleSubmitComment}
              disabled={!commentContent.trim()}
              className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="h-4 w-4" />
              发送
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ForumPanel({ day, onComplete, onRefreshAI }: ForumPanelProps) {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const forumState = loadForumState();
    const dayPosts = getHotPosts(5);

    if (dayPosts.length === 0) {
      const mockPosts = generateMockPosts(day);
      mockPosts.forEach((post) => addPost(post));
      setPosts(mockPosts);
    } else {
      setPosts(dayPosts);
    }
    setLoading(false);
  }, [day]);

  const handleLike = (postId: string) => {
    likePost(postId);
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, likes: post.likes + 1 } : post,
      ),
    );
  };

  const handleAddComment = (postId: string, content: string) => {
    addComment(postId, "玩家", content);
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              comments: [
                ...post.comments,
                {
                  id: `${postId}-${Date.now()}`,
                  author: "玩家",
                  content,
                  likes: 0,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : post,
      ),
    );
  };

  const handleRefresh = async () => {
    if (onRefreshAI) {
      setRefreshing(true);
      try {
        await onRefreshAI();
        // Re-read from storage after AI generation
        const dayPosts = getHotPosts(5);
        setPosts(dayPosts);
      } finally {
        setRefreshing(false);
      }
    } else {
      // Fallback to mock data
      setRefreshing(true);
      const mockPosts = generateMockPosts(day);
      mockPosts.forEach((post) => addPost(post));
      setPosts((prev) => [...mockPosts, ...prev].slice(0, 10));
      setRefreshing(false);
    }
  };

  return (
    <section className="glass-panel anim-slide-up rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-[#c084fc]" />
          <h3 className="text-lg font-semibold text-[#312938]">观众论坛</h3>
          <span className="inline-flex rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-600">
            Day{day}
          </span>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-1 text-sm text-[#7a6b7d] hover:text-purple-500 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          {refreshing ? "生成中..." : "刷新"}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <RefreshCw className="h-8 w-8 text-purple-500 animate-spin" />
        </div>
      ) : (
        <div className="stagger-parent space-y-2">
          {posts.length === 0 ? (
            <div className="text-center py-8">
              <MessageSquare className="h-12 w-12 text-[#d1d5db] mx-auto mb-3" />
              <p className="text-sm text-[#8b7a8c]">暂无帖子</p>
            </div>
          ) : (
            posts.map((post, i) => (
              <PostCard
                key={post.id}
                post={post}
                index={i}
                onLike={() => handleLike(post.id)}
                onAddComment={(content) => handleAddComment(post.id, content)}
              />
            ))
          )}
        </div>
      )}

      <button
        onClick={onComplete}
        className="press-feedback mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 px-6 py-4 font-semibold text-white shadow-lg transition-all hover:shadow-xl"
      >
        继续
      </button>
    </section>
  );
}
