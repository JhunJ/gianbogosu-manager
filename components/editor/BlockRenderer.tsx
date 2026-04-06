"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { Block } from "./BlockEditor";
import { FlowchartEditor, type FlowchartData } from "@/components/diagrams/FlowchartEditor";
import { TableBlockEditor } from "@/components/editor/TableBlockEditor";
import { normalizeSpacingAfterSymbols } from "@/lib/text/normalize-spacing";

type BlockContent =
  | { roman?: string; subtitle?: string }
  | { text?: string }
  | { rows?: unknown[][] }
  | { nodes?: unknown; edges?: unknown; topRight?: string }
  | { code?: string }
  | {
      src?: string;
      caption?: string;
      widthPercent?: number;
      marginTop?: number;
      marginBottom?: number;
      marginLeft?: number;
      marginRight?: number;
    };

type Props = {
  block: Block;
  documentId: string;
  onUpdate: (content: unknown) => void;
};

function insertAtCursor(el: HTMLTextAreaElement, text: string) {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const next = el.value.slice(0, start) + text + el.value.slice(end);
  return { next, cursor: start + text.length };
}

const CIRCLED = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫", "⑬", "⑭", "⑮", "⑯", "⑰", "⑱", "⑲", "⑳"];
const ROMAN_OPTIONS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
  "XVI",
  "XVII",
  "XVIII",
  "XIX",
  "XX",
];

type InsertMode = "paren" | "circled" | "billiard" | "square";
type FormatMode = "bold" | "bluebold" | "underline";

function RomanSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const root = rootRef.current;
      if (!root) return;
      if (!root.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full rounded border border-slate-300 px-2 py-1 text-sm text-left flex items-center justify-between bg-white"
      >
        <span>{value || "선택"}</span>
        <span className="text-slate-400">▾</span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full rounded border border-slate-300 bg-white shadow max-h-[150px] overflow-y-auto">
          {ROMAN_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
              className={`block w-full px-2 py-1 text-left text-sm hover:bg-slate-100 ${
                value === option ? "bg-slate-100 font-semibold text-slate-800" : "text-slate-700"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function nextParenNumber(text: string): number {
  const matches = Array.from(text.matchAll(/(^|\n)\s*(\d+)\)\s/g));
  const max = matches.reduce((acc, m) => Math.max(acc, Number(m[2] || 0)), 0);
  return max + 1;
}

function nextCircledChar(text: string): string {
  let maxIdx = -1;
  CIRCLED.forEach((c, idx) => {
    if (text.includes(c)) maxIdx = Math.max(maxIdx, idx);
  });
  return CIRCLED[Math.min(maxIdx + 1, CIRCLED.length - 1)];
}

function buildInsertText(mode: InsertMode, text: string, atFreshLine: boolean): string {
  if (mode === "paren") return `${nextParenNumber(text)}) `;
  if (mode === "circled") return `${atFreshLine ? "    " : ""}${nextCircledChar(text)} `;
  if (mode === "square") return `${atFreshLine ? "    " : ""}▪ `;
  return "※ ";
}

function QuickInsertButtons({
  onInsert,
  onFormat,
  onFormatMouseDown,
}: {
  onInsert: (mode: InsertMode) => void;
  onFormat?: (mode: FormatMode) => void;
  onFormatMouseDown?: () => void;
}) {
  const tokens: { mode: InsertMode; label: string }[] = [
    { mode: "paren", label: "1)" },
    { mode: "circled", label: "①" },
    { mode: "billiard", label: "※" },
    { mode: "square", label: "▪" },
  ];
  return (
    <div className="mb-2 flex flex-wrap gap-1">
      {tokens.map((token) => (
        <button
          key={token.mode}
          type="button"
          onClick={() => onInsert(token.mode)}
          className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
        >
          {token.label}
        </button>
      ))}
      {onFormat && (
        <>
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onFormatMouseDown?.();
            }}
            onClick={() => onFormat("bold")}
            className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
            title="굵게"
          >
            B
          </button>
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onFormatMouseDown?.();
            }}
            onClick={() => onFormat("bluebold")}
            className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-[#0000FF] hover:bg-slate-50"
            title="파란 굵게"
          >
            Blue B
          </button>
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onFormatMouseDown?.();
            }}
            onClick={() => onFormat("underline")}
            className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-bold text-slate-900 underline decoration-slate-900 hover:bg-slate-50"
            title="검은 밑줄"
          >
            Black U
          </button>
        </>
      )}
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

type MarkerPart = { text: string; bold: boolean; bluebold: boolean; underline: boolean };

function splitMarkerParts(text: string): MarkerPart[] {
  const parts: MarkerPart[] = [];
  let buffer = "";
  let bold = false;
  let bluebold = false;
  let underline = false;
  let i = 0;
  const pushBuffer = () => {
    if (!buffer) return;
    parts.push({ text: buffer, bold, bluebold, underline });
    buffer = "";
  };

  while (i < text.length) {
    const token = text.slice(i, i + 2);
    if (token === "**" || token === "%%" || token === "__") {
      pushBuffer();
      if (token === "**") bold = !bold;
      if (token === "%%") bluebold = !bluebold;
      if (token === "__") underline = !underline;
      i += 2;
      continue;
    }
    buffer += text[i];
    i += 1;
  }
  pushBuffer();
  return parts;
}

function markersToHtml(text: string): string {
  const parts = splitMarkerParts(text);
  const html = parts
    .map((p) => {
      let inner = escapeHtml(p.text);
      if (p.bold) inner = `<strong>${inner}</strong>`;
      if (p.bluebold) {
        inner = `<span class="inline-blue-strong" style="color:#190AFF;font-weight:700;">${inner}</span>`;
      }
      if (p.underline) {
        inner = `<span class="inline-black-underline" style="text-decoration:underline;text-decoration-color:#111111;">${inner}</span>`;
      }
      return inner;
    })
    .join("");
  return html.replace(/\n/g, "<br>");
}

function nodeToMarker(node: ChildNode): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (!(node instanceof HTMLElement)) return "";
  if (node.tagName === "BR") return "\n";

  const childText = Array.from(node.childNodes).map(nodeToMarker).join("");
  if (node.classList.contains("inline-blue-strong")) return `%%${childText}%%`;
  if (node.classList.contains("inline-black-underline")) return `__${childText}__`;
  if (node.tagName === "STRONG" || node.tagName === "B") return `**${childText}**`;
  if (node.tagName === "U") return `__${childText}__`;

  if (node.tagName === "DIV" || node.tagName === "P") return `${childText}\n`;
  return childText;
}

function htmlToMarkers(html: string): string {
  const container = document.createElement("div");
  container.innerHTML = html;
  return Array.from(container.childNodes)
    .map(nodeToMarker)
    .join("")
    .replace(/\u00a0/g, " ")
    .replace(/\n{3,}/g, "\n\n");
}

function isTargetFormatElement(el: HTMLElement, mode: FormatMode): boolean {
  if (mode === "bluebold") return el.classList.contains("inline-blue-strong");
  if (mode === "underline") return el.classList.contains("inline-black-underline") || el.tagName === "U";
  const tag = el.tagName;
  return tag === "STRONG" || tag === "B";
}

function findCommonFormatAncestor(
  range: Range,
  root: HTMLElement,
  mode: FormatMode,
): HTMLElement | null {
  let cur: Node | null = range.startContainer;
  while (cur && cur !== root) {
    if (cur instanceof HTMLElement && isTargetFormatElement(cur, mode) && cur.contains(range.endContainer)) {
      return cur;
    }
    cur = cur.parentNode;
  }
  return null;
}

function unwrapElement(el: HTMLElement) {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}

function insertLineBreakAtCursor() {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const br = document.createElement("br");
  range.insertNode(br);
  const tail = document.createTextNode("");
  br.parentNode?.insertBefore(tail, br.nextSibling);
  range.setStart(tail, tail.textContent?.length ?? 0);
  range.setEnd(tail, tail.textContent?.length ?? 0);
  sel.removeAllRanges();
  sel.addRange(range);
}

function wrapSelection(tag: "strong" | "span", className?: string) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  if (range.collapsed) return false;
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (className === "inline-blue-strong") {
    el.style.color = "#190AFF";
    el.style.fontWeight = "700";
  }
  if (className === "inline-black-underline") {
    el.style.textDecoration = "underline";
    el.style.textDecorationColor = "#111111";
  }
  try {
    range.surroundContents(el);
  } catch {
    const content = range.extractContents();
    el.appendChild(content);
    range.insertNode(el);
  }
  sel.removeAllRanges();
  const newRange = document.createRange();
  newRange.selectNodeContents(el);
  newRange.collapse(false);
  sel.addRange(newRange);
  return true;
}

function ParagraphBlockEditor({ text, onUpdate }: { text: string; onUpdate: (content: { text: string }) => void }) {
  const textRef = useRef<HTMLDivElement | null>(null);
  const lastTextRef = useRef(text);
  const savedRangeRef = useRef<Range | null>(null);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    if (el.innerHTML.length === 0 || text !== lastTextRef.current) {
      el.innerHTML = markersToHtml(text);
      lastTextRef.current = text;
    }
  }, [text]);

  useEffect(() => {
    const root = textRef.current;
    if (!root) return;
    const onSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (range.collapsed) return;
      if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;
      try {
        savedRangeRef.current = range.cloneRange();
      } catch {
        savedRangeRef.current = null;
      }
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  const syncToModel = () => {
    const el = textRef.current;
    if (!el) return;
    const normalized = normalizeSpacingAfterSymbols(htmlToMarkers(el.innerHTML));
    lastTextRef.current = normalized;
    onUpdate({ text: normalized });
  };

  const applyFormat = (mode: FormatMode) => {
    const root = textRef.current;
    const sel = window.getSelection();
    if (!root || !sel) return;
    let range: Range | null = sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    if (!range || range.collapsed || !root.contains(range.startContainer) || !root.contains(range.endContainer)) {
      const saved = savedRangeRef.current;
      if (saved && root.contains(saved.startContainer) && root.contains(saved.endContainer)) {
        sel.removeAllRanges();
        sel.addRange(saved);
        range = saved;
        root.focus();
      } else {
        return;
      }
    }
    savedRangeRef.current = null;

    const activeAncestor = findCommonFormatAncestor(range, root, mode);
    if (activeAncestor) {
      unwrapElement(activeAncestor);
      syncToModel();
      return;
    }

    const wrapped =
      mode === "bold"
        ? wrapSelection("strong")
        : mode === "bluebold"
          ? wrapSelection("span", "inline-blue-strong")
          : wrapSelection("span", "inline-black-underline");
    if (wrapped) syncToModel();
  };

  return (
    <div>
      <QuickInsertButtons
        onFormat={applyFormat}
        onInsert={(mode) => {
          const el = textRef.current;
          if (!el) {
            const insertText = buildInsertText(mode, text, true);
            onUpdate({ text: normalizeSpacingAfterSymbols(text + insertText) });
            return;
          }
          const sel = window.getSelection();
          const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
          const leftOnLine = range ? range.startContainer.textContent?.slice(0, range.startOffset) ?? "" : "";
          const atFreshLine = leftOnLine.trim().length === 0;
          const insertText = buildInsertText(mode, text, atFreshLine);
          document.execCommand("insertText", false, insertText);
          syncToModel();
        }}
      />
      <div
        ref={textRef}
        contentEditable
        suppressContentEditableWarning
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            insertLineBreakAtCursor();
            syncToModel();
          }
        }}
        onInput={syncToModel}
        className="w-full min-h-[80px] bg-transparent border-none focus:outline-none focus:ring-0 p-0 whitespace-pre-wrap"
        style={{ whiteSpace: "pre-wrap", paddingLeft: "1.2em" }}
      />
    </div>
  );
}

function BlockRendererInner({ block, documentId, onUpdate }: Props) {
  const content = (block.content || {}) as BlockContent;

  if (block.type === "section-header") {
    const roman = "roman" in content ? String(content.roman ?? "") : "";
    const subtitle = "subtitle" in content ? String(content.subtitle ?? "") : "";
    return (
      <div className="space-y-2">
        <p className="text-[11px] text-slate-500">본문 소제목 (로마자 + 회색 텍스트)</p>
        <div className="grid grid-cols-12 gap-2">
          <label className="col-span-3 text-xs text-slate-600 flex flex-col gap-1">
            <span>로마자</span>
            <RomanSelect
              value={roman}
              onChange={(nextRoman) => onUpdate({ roman: nextRoman, subtitle })}
            />
          </label>
          <label className="col-span-9 text-xs text-slate-600 flex flex-col gap-1">
            <span>소제목</span>
            <input
              type="text"
              value={subtitle}
              onChange={(e) =>
                onUpdate({
                  roman,
                  subtitle: normalizeSpacingAfterSymbols(e.target.value),
                })
              }
              className="rounded border border-slate-300 px-2 py-1 text-sm"
              placeholder="현황 및 문제점"
            />
          </label>
        </div>
      </div>
    );
  }

  if (block.type === "heading") {
    const text = "text" in content ? String(content.text ?? "") : "";
    return (
      <input
        type="text"
        value={text}
        onChange={(e) => onUpdate({ text: normalizeSpacingAfterSymbols(e.target.value) })}
        className="text-xl font-bold w-full bg-transparent border-none focus:outline-none focus:ring-0 p-0"
        placeholder="제목"
      />
    );
  }

  if (block.type === "paragraph") {
    const text = "text" in content ? String(content.text ?? "") : "";
    return <ParagraphBlockEditor text={text} onUpdate={(next) => onUpdate(next)} />;
  }

  if (block.type === "list") {
    const raw = "text" in content && typeof content.text === "string" ? content.text : "";
    const items = raw ? raw.split("\n") : [""];
    const updateItem = (i: number, val: string) => {
      const next = [...items];
      next[i] = normalizeSpacingAfterSymbols(val);
      onUpdate({ text: next.join("\n") });
    };
    const appendItem = () => onUpdate({ text: [...items, ""].join("\n") });
    const appendWithPrefix = (mode: InsertMode) => {
      const all = items.join("\n");
      const prefix = buildInsertText(mode, all, true);
      onUpdate({ text: normalizeSpacingAfterSymbols([...items, prefix].join("\n")) });
    };
    return (
      <div>
        <QuickInsertButtons onInsert={appendWithPrefix} />
        <ul className="list-disc list-inside space-y-1">
          {items.map((item, i) => (
            <li key={i} className="flex gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(i, e.target.value)}
                className="flex-1 bg-transparent border-none focus:outline-none p-0 text-sm"
              />
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={appendItem}
              className="text-slate-400 hover:text-slate-600 text-sm"
            >
              + 항목 추가
            </button>
          </li>
        </ul>
      </div>
    );
  }

  if (block.type === "table") {
    const rows = "rows" in content && Array.isArray(content.rows) ? content.rows : [["", ""]];
    return <TableBlockEditor rows={rows} onUpdate={(next) => onUpdate(next)} />;
  }

  if (block.type === "flowchart") {
    const hasFlow =
      "nodes" in content && "edges" in content && Array.isArray(content.nodes) && Array.isArray(content.edges);
    const flowValue = hasFlow ? ({ nodes: content.nodes, edges: content.edges } as FlowchartData) : null;
    return (
      <div className="space-y-2">
        <FlowchartEditor
          value={flowValue}
          onChange={(data) => onUpdate({ nodes: data.nodes, edges: data.edges })}
        />
        <p className="text-[11px] text-slate-500">
          각 단계는 위에서부터 <strong>헤더 → 이미지(선택) → 이미지 아래 설명</strong> 순입니다. <strong>강조하기</strong>를 켜면 해당 단계만 파란 테두리·헤더 파란색·본문 굵게로 출력됩니다. 이미지는 표 셀과 같이 확대/이동해 맞출 수 있습니다.
        </p>
      </div>
    );
  }

  if (block.type === "image") {
    const src = "src" in content ? String(content.src ?? "") : "";
    const caption = "caption" in content ? String(content.caption ?? "") : "";
    const widthPercent =
      "widthPercent" in content && typeof content.widthPercent === "number" ? content.widthPercent : 100;
    const marginTop = "marginTop" in content && typeof content.marginTop === "number" ? content.marginTop : 8;
    const marginBottom =
      "marginBottom" in content && typeof content.marginBottom === "number" ? content.marginBottom : 8;
    const marginLeft = "marginLeft" in content && typeof content.marginLeft === "number" ? content.marginLeft : 0;
    const marginRight = "marginRight" in content && typeof content.marginRight === "number" ? content.marginRight : 0;
    const updateImage = (next: Partial<{ src: string; caption: string; widthPercent: number; marginTop: number; marginBottom: number; marginLeft: number; marginRight: number }>) =>
      onUpdate({
        src,
        caption,
        widthPercent,
        marginTop,
        marginBottom,
        marginLeft,
        marginRight,
        ...next,
      });

    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2">
            <span>이미지 파일</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  const result = typeof reader.result === "string" ? reader.result : "";
                  if (result) updateImage({ src: result });
                };
                reader.readAsDataURL(file);
              }}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2">
            <span>캡션(선택)</span>
            <input
              type="text"
              value={caption}
              onChange={(e) => updateImage({ caption: normalizeSpacingAfterSymbols(e.target.value) })}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
              placeholder="이미지 설명"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>너비(%)</span>
            <input
              type="number"
              min={20}
              max={100}
              value={widthPercent}
              onChange={(e) => updateImage({ widthPercent: Math.max(20, Math.min(100, Number(e.target.value) || 100)) })}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>상단 여백(px)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={marginTop}
              onChange={(e) => updateImage({ marginTop: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>하단 여백(px)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={marginBottom}
              onChange={(e) => updateImage({ marginBottom: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>좌측 여백(px)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={marginLeft}
              onChange={(e) => updateImage({ marginLeft: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            <span>우측 여백(px)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={marginRight}
              onChange={(e) => updateImage({ marginRight: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })}
              className="rounded border border-slate-300 px-2 py-1 text-sm"
            />
          </label>
        </div>
        {src ? (
          <img
            src={src}
            alt={caption || "업로드 이미지 미리보기"}
            className="rounded border border-slate-200 max-h-64 object-contain bg-slate-50"
          />
        ) : (
          <div className="rounded border border-dashed border-slate-300 p-4 text-xs text-slate-500">이미지를 업로드해 주세요.</div>
        )}
      </div>
    );
  }

  return (
    <div className="text-slate-400 text-sm">
      알 수 없는 블록: {block.type}
    </div>
  );
}

export const BlockRenderer = memo(BlockRendererInner);
