"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Send, Trash2 } from "lucide-react";

type Comment = {
  id: string;
  documentId: string;
  blockId: string | null;
  author: string;
  body: string;
  createdAt: string;
};

type Props = {
  documentId: string;
  selectedBlockId: string | null;
  onClose?: () => void;
};

export function CommentsPanel({ documentId, selectedBlockId, onClose }: Props) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [author, setAuthor] = useState("");
  const [newBody, setNewBody] = useState("");

  const fetchComments = () => {
    const url = selectedBlockId
      ? `/api/documents/${documentId}/comments?blockId=${encodeURIComponent(selectedBlockId)}`
      : `/api/documents/${documentId}/comments`;
    fetch(url)
      .then((r) => r.json())
      .then(setComments)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    fetchComments();
  }, [documentId, selectedBlockId]);

  const addComment = async () => {
    if (!newBody.trim()) return;
    const res = await fetch(`/api/documents/${documentId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        blockId: selectedBlockId,
        author: author || "익명",
        body: newBody.trim(),
      }),
    });
    const created = await res.json();
    if (created.id) {
      setComments((c) => [...c, created]);
      setNewBody("");
    }
  };

  const deleteComment = async (id: string) => {
    await fetch(`/api/comments/${id}`, { method: "DELETE" });
    setComments((c) => c.filter((x) => x.id !== id));
  };

  return (
    <div className="w-80 border-l border-slate-200 bg-white flex flex-col h-full">
      <div className="p-3 border-b border-slate-200 flex items-center justify-between">
        <span className="font-medium text-slate-800 flex items-center gap-2">
          <MessageSquare className="w-4 h-4" /> 코멘트
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 text-sm"
          >
            닫기
          </button>
        )}
      </div>
      <div className="flex-1 overflow-auto p-3 space-y-4">
        {selectedBlockId && (
          <p className="text-xs text-slate-500">선택 블록에 대한 코멘트</p>
        )}
        {loading ? (
          <p className="text-sm text-slate-500">로딩 중...</p>
        ) : comments.length === 0 ? (
          <p className="text-sm text-slate-500">코멘트가 없습니다.</p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className="rounded-lg border border-slate-200 p-2 bg-slate-50"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">
                  {c.author}
                </span>
                <button
                  type="button"
                  onClick={() => deleteComment(c.id)}
                  className="p-0.5 text-slate-400 hover:text-red-600"
                  title="삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-sm text-slate-800 mt-1 whitespace-pre-wrap break-words">
                {c.body}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                {c.createdAt ? new Date(c.createdAt).toLocaleString("ko-KR") : ""}
              </p>
            </div>
          ))
        )}
      </div>
      <div className="p-3 border-t border-slate-200 space-y-2">
        <input
          type="text"
          placeholder="작성자 (선택)"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <textarea
          placeholder="코멘트 입력..."
          value={newBody}
          onChange={(e) => setNewBody(e.target.value)}
          rows={2}
          className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
        <button
          type="button"
          onClick={addComment}
          disabled={!newBody.trim()}
          className="w-full flex items-center justify-center gap-1 rounded bg-blue-600 text-white py-1.5 text-sm hover:bg-blue-700 disabled:opacity-50"
        >
          <Send className="w-4 h-4" /> 등록
        </button>
      </div>
    </div>
  );
}
