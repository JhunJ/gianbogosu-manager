"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Trash2, Plus, MessageSquare, Layout, GripVertical } from "lucide-react";
import type { Block } from "./BlockEditor";
import { BlockRenderer } from "./BlockRenderer";

const DIAGRAM_EXAMPLES_CACHE: { list: { id: string; name: string; type: string; content: unknown }[] | null } = { list: null };

type Props = {
  documentId: string;
  blocks: Block[];
  onBlocksChange: (blocks: Block[]) => void;
  onUpdateBlock: (id: string, updates: { type?: string; content?: unknown; order?: number }, debounceMs?: number) => Promise<void>;
  onDeleteBlock: (id: string) => Promise<void>;
  onAddBlock: (type: string, afterOrder?: number, initialContent?: unknown) => Promise<void>;
  onOpenComment?: (blockId: string) => void;
  selectedBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
};

type DiagramExample = { id: string; name: string; type: string; content: unknown };

const BLOCK_TYPES = [
  { value: "section-header", label: "소제목(로마자)" },
  { value: "heading", label: "제목" },
  { value: "paragraph", label: "문단" },
  { value: "list", label: "목록" },
  { value: "table", label: "표" },
  { value: "flowchart", label: "플로우차트" },
  { value: "image", label: "이미지" },
];

export function BlockList({ documentId, blocks, onBlocksChange, onUpdateBlock, onDeleteBlock, onAddBlock, onOpenComment, selectedBlockId, onSelectBlock }: Props) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [diagramExamples, setDiagramExamples] = useState<DiagramExample[]>(() => DIAGRAM_EXAMPLES_CACHE.list ?? []);
  const diagramFetched = useRef(false);
  const handleContentUpdate = useCallback(
    (blockId: string, content: unknown) => {
      void onUpdateBlock(blockId, { content }, 200);
    },
    [onUpdateBlock]
  );

  useEffect(() => {
    if (DIAGRAM_EXAMPLES_CACHE.list) {
      setDiagramExamples(DIAGRAM_EXAMPLES_CACHE.list);
      return;
    }
    if (diagramFetched.current) return;
    diagramFetched.current = true;
    fetch("/api/templates/diagrams")
      .then((r) => r.json())
      .then((list) => {
        const arr = (Array.isArray(list) ? list : []).filter((x) => x?.type !== "mermaid");
        DIAGRAM_EXAMPLES_CACHE.list = arr;
        setDiagramExamples(arr);
      })
      .catch(() => {});
  }, []);

  const reorderBlocks = useCallback(
    async (fromId: string, toIndex: number) => {
      const fromIdx = blocks.findIndex((b) => b.id === fromId);
      if (fromIdx < 0) return;

      let insertIdx = toIndex;
      if (fromIdx < insertIdx) insertIdx -= 1;
      if (insertIdx < 0) insertIdx = 0;
      if (insertIdx > blocks.length - 1) insertIdx = blocks.length - 1;
      if (fromIdx === insertIdx) return;

      const next = [...blocks];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(insertIdx, 0, moved);
      const nextWithOrder = next.map((b, i) => ({ ...b, order: i }));
      onBlocksChange(nextWithOrder);

      const changed = nextWithOrder.filter((b) => {
        const prev = blocks.find((x) => x.id === b.id);
        return prev?.order !== b.order;
      });
      await Promise.all(changed.map((b) => onUpdateBlock(b.id, { order: b.order })));
    },
    [blocks, onBlocksChange, onUpdateBlock]
  );

  const renderDropZone = (index: number) => (
    <div
      key={`drop-${index}`}
      className={`h-2 my-1 rounded transition-all ${
        draggingId
          ? dragOverIndex === index
            ? "bg-blue-400"
            : "bg-slate-200/70 hover:bg-slate-300"
          : "bg-transparent"
      }`}
      onDragOver={(e) => {
        if (!draggingId) return;
        e.preventDefault();
        setDragOverIndex(index);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        if (draggingId) {
          await reorderBlocks(draggingId, index);
        }
        setDraggingId(null);
        setDragOverIndex(null);
      }}
    />
  );

  return (
    <div className="space-y-4">
      {blocks.length === 0 && (
        <div className="rounded-lg border-2 border-dashed border-slate-200 p-8 text-center text-slate-500">
          <p className="mb-4">블록이 없습니다. 아래에서 추가하세요.</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {BLOCK_TYPES.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => onAddBlock(value)}
                className="px-3 py-1.5 rounded bg-slate-100 text-slate-700 text-sm hover:bg-slate-200"
              >
                + {label}
              </button>
            ))}
          </div>
          {diagramExamples.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500 mb-2">다이어그램 갤러리</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {diagramExamples.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() => onAddBlock(ex.type, undefined, ex.content)}
                    className="px-3 py-1.5 rounded bg-blue-50 text-blue-700 text-sm hover:bg-blue-100 flex items-center gap-1"
                  >
                    <Layout className="w-4 h-4" /> {ex.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {blocks.map((block, idx) => (
        <div key={block.id}>
          {renderDropZone(idx)}
          <div
            className="group flex gap-2 items-start"
            onClick={() => onSelectBlock?.(block.id)}
          >
            <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition">
              {onOpenComment && (
                <button
                  type="button"
                  className="p-1 text-slate-400 hover:text-slate-600"
                  title="코멘트"
                  onClick={() => onOpenComment(block.id)}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                className="p-1 text-slate-400 hover:text-slate-600"
                title="삭제"
                onClick={() => onDeleteBlock(block.id)}
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <select
                value={block.type}
                onChange={(e) => void onUpdateBlock(block.id, { type: e.target.value })}
                className="text-xs border border-slate-300 rounded px-2 py-1"
              >
                {BLOCK_TYPES.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className={`flex-1 min-w-0 rounded-lg border bg-white p-3 ${selectedBlockId === block.id ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200"}`}>
              <BlockRenderer
                block={block}
                documentId={documentId}
                onUpdate={(content) => handleContentUpdate(block.id, content)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  setDraggingId(block.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverIndex(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing"
                title="드래그로 순서 이동"
              >
                <GripVertical className="w-4 h-4" />
              </button>
              <button
                type="button"
                className="p-1 text-slate-400 hover:text-slate-600"
                title="아래에 문단 추가"
                onClick={() => void onAddBlock("paragraph", idx)}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ))}
      {blocks.length > 0 && renderDropZone(blocks.length)}
      {blocks.length > 0 && (
        <div className="pt-4 space-y-2">
          <button
            type="button"
            onClick={() => onAddBlock("paragraph", blocks.length - 1)}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-700 text-sm"
          >
            <Plus className="w-4 h-4" /> 블록 추가
          </button>
          {diagramExamples.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {diagramExamples.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onAddBlock(ex.type, blocks.length - 1, ex.content)}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-blue-50 text-blue-700 text-xs hover:bg-blue-100"
                >
                  <Layout className="w-3 h-3" /> {ex.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
