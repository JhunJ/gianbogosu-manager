"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { BlockList } from "./BlockList";

export type Block = { id: string; type: string; content: unknown; order: number };

type Props = {
  projectId: string;
  documentId: string;
  title: string;
  initialBlocks: Block[];
  onTitleChange: (title: string) => void;
  onOpenComment?: (blockId: string) => void;
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
  onBlocksChange?: (blocks: Block[]) => void;
};

type EditorSnapshot = {
  blocks: Block[];
  title: string;
};

function cloneSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
  return {
    blocks: JSON.parse(JSON.stringify(snapshot.blocks)) as Block[],
    title: snapshot.title,
  };
}

export function BlockEditor({ documentId, title, initialBlocks, onTitleChange, onOpenComment, selectedBlockId, onSelectBlock, onBlocksChange }: Props) {
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks);
  const [saving, setSaving] = useState(false);
  const [titleVal, setTitleVal] = useState(title);
  const [historyTick, setHistoryTick] = useState(0);
  const saveTimeoutRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const previewSyncTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blocksRef = useRef<Block[]>(initialBlocks);
  const undoStackRef = useRef<EditorSnapshot[]>([]);
  const redoStackRef = useRef<EditorSnapshot[]>([]);
  const applyingHistoryRef = useRef(false);
  const lastSnapshotRef = useRef<EditorSnapshot>({ blocks: initialBlocks, title });

  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  useEffect(() => {
    const current: EditorSnapshot = { blocks, title: titleVal };
    if (applyingHistoryRef.current) {
      lastSnapshotRef.current = cloneSnapshot(current);
      applyingHistoryRef.current = false;
      return;
    }
    const prevJson = JSON.stringify(lastSnapshotRef.current);
    const currJson = JSON.stringify(current);
    if (prevJson === currJson) return;

    undoStackRef.current.push(cloneSnapshot(lastSnapshotRef.current));
    if (undoStackRef.current.length > 100) undoStackRef.current.shift();
    redoStackRef.current = [];
    lastSnapshotRef.current = cloneSnapshot(current);
    setHistoryTick((v) => v + 1);
  }, [blocks, titleVal]);

  const applySnapshot = useCallback((snapshot: EditorSnapshot) => {
    applyingHistoryRef.current = true;
    setBlocks(snapshot.blocks);
    setTitleVal(snapshot.title);
    onTitleChange(snapshot.title);
  }, [onTitleChange]);

  const undo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    redoStackRef.current.push(cloneSnapshot(lastSnapshotRef.current));
    applySnapshot(cloneSnapshot(prev));
    setHistoryTick((v) => v + 1);
  }, [applySnapshot]);

  const redo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(cloneSnapshot(lastSnapshotRef.current));
    applySnapshot(cloneSnapshot(next));
    setHistoryTick((v) => v + 1);
  }, [applySnapshot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      if (!isCtrl) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (key === "y" || (key === "z" && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  const updateBlock = useCallback(
    async (blockId: string, updates: { type?: string; content?: unknown; order?: number }, debounceMs = 0) => {
      if (updates.content !== undefined && debounceMs > 0) {
        setBlocks((b) =>
          b.map((x) => (x.id === blockId ? { ...x, content: updates.content ?? x.content } : x))
        );
        if (blockId.startsWith("temp-")) return;
        const key = blockId;
        if (saveTimeoutRef.current[key]) clearTimeout(saveTimeoutRef.current[key]);
        saveTimeoutRef.current[key] = setTimeout(async () => {
          await fetch(`/api/blocks/${blockId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updates),
          });
          delete saveTimeoutRef.current[key];
        }, debounceMs);
        return;
      }
      if (blockId.startsWith("temp-")) {
        setBlocks((b) =>
          b.map((x) => (x.id === blockId ? { ...x, ...updates } : x))
        );
        return;
      }
      const res = await fetch(`/api/blocks/${blockId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const updated = await res.json();
      if (updated.id) setBlocks((b) => b.map((x) => (x.id === blockId ? updated : x)));
    },
    []
  );

  const deleteBlock = useCallback(async (blockId: string) => {
    if (blockId.startsWith("temp-")) {
      setBlocks((b) => b.filter((x) => x.id !== blockId));
      return;
    }
    setBlocks((b) => b.filter((x) => x.id !== blockId));
    fetch(`/api/blocks/${blockId}`, { method: "DELETE" }).catch(() => {});
  }, []);

  const addBlock = useCallback(async (type: string, afterOrder?: number, initialContent?: unknown) => {
    const current = blocksRef.current;
    const safeAfter = typeof afterOrder === "number" ? Math.max(-1, Math.min(afterOrder, current.length - 1)) : current.length - 1;
    const order = safeAfter + 1;
    const content = initialContent ?? (type === "paragraph" ? { text: "" } : {});
    const tempId = `temp-${Date.now()}`;
    const tempBlock: Block = { id: tempId, type, content, order };
    setBlocks((prev) => {
      const before = prev.slice(0, order);
      const after = prev.slice(order);
      const reordered = [...before, tempBlock, ...after].map((b, i) => ({ ...b, order: i }));
      return reordered;
    });
    try {
      const res = await fetch(`/api/documents/${documentId}/blocks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, content, order }),
      });
      const newBlock = await res.json();
      if (newBlock.id) {
        setBlocks((prev) =>
          prev.map((b) => (b.id === tempId ? newBlock : b)).map((b, i) => ({ ...b, order: i }))
        );
      } else {
        setBlocks((prev) => prev.filter((b) => b.id !== tempId));
      }
    } catch {
      setBlocks((prev) => prev.filter((b) => b.id !== tempId));
    }
  }, [documentId]);

  const saveTitle = useCallback(async () => {
    setSaving(true);
    try {
      await fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: titleVal }),
      });
      onTitleChange(titleVal);
    } finally {
      setSaving(false);
    }
  }, [documentId, titleVal, onTitleChange]);

  useEffect(() => {
    if (!onBlocksChange) return;
    if (previewSyncTimeoutRef.current) clearTimeout(previewSyncTimeoutRef.current);
    previewSyncTimeoutRef.current = setTimeout(() => {
      onBlocksChange(blocks);
      previewSyncTimeoutRef.current = null;
    }, 120);
    return () => {
      if (previewSyncTimeoutRef.current) clearTimeout(previewSyncTimeoutRef.current);
    };
  }, [blocks, onBlocksChange]);

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={undo}
          disabled={undoStackRef.current.length === 0}
          className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 disabled:opacity-40"
          title="실행 취소 (Ctrl+Z)"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={redoStackRef.current.length === 0}
          className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 disabled:opacity-40"
          title="다시 실행 (Ctrl+Y)"
        >
          Redo
        </button>
        <span className="hidden">{historyTick}</span>
      </div>
      <div className="mb-6">
        <input
          type="text"
          value={titleVal}
          onChange={(e) => setTitleVal(e.target.value)}
          onBlur={saveTitle}
          className="text-2xl font-bold w-full bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-500 focus:outline-none py-1"
        />
        {saving && <span className="text-xs text-slate-400">저장 중...</span>}
      </div>
      <BlockList
        documentId={documentId}
        blocks={blocks}
        onBlocksChange={setBlocks}
        onUpdateBlock={(id, updates, debounceMs) => updateBlock(id, updates, debounceMs)}
        onDeleteBlock={deleteBlock}
        onAddBlock={addBlock}
        onOpenComment={onOpenComment}
        selectedBlockId={selectedBlockId}
        onSelectBlock={onSelectBlock}
      />
    </div>
  );
}
