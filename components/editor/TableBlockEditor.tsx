"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type TableCellData,
  type TableCellImageState,
  TABLE_IMAGE_DEFAULT_VIEW_H,
  defaultImageState,
  parseTableRows,
  serializeTableRows,
} from "@/lib/table/table-cells";
import { normalizeSpacingAfterSymbols } from "@/lib/text/normalize-spacing";

type Props = {
  rows: unknown;
  onUpdate: (content: { rows: (string | TableCellData)[][] }) => void;
};

const MIN_SCALE = 0.2;
const MAX_SCALE = 8;
const MIN_DIST_FROM_CENTER = 28;
/** 호스트 영역 최소 높이(px) — 편집·핸들 여유 */
const MIN_HOST_HEIGHT = 48;

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

type ScaleCorner = "nw" | "ne" | "sw" | "se";

const SCALE_HANDLE_CURSOR: Record<ScaleCorner, string> = {
  nw: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  se: "nwse-resize",
};

function ImageScaleHandle({
  corner,
  editActive,
  onPointerDown,
}: {
  corner: ScaleCorner;
  editActive: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
}) {
  if (!editActive) return null;
  const pos =
    corner === "nw"
      ? "left-0 top-0 -translate-x-1/2 -translate-y-1/2"
      : corner === "ne"
        ? "right-0 top-0 translate-x-1/2 -translate-y-1/2"
        : corner === "sw"
          ? "left-0 bottom-0 -translate-x-1/2 translate-y-1/2"
          : "right-0 bottom-0 translate-x-1/2 translate-y-1/2";
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label="이미지 확대·축소"
      className={`absolute z-20 h-3.5 w-3.5 rounded-sm border-2 border-blue-600 bg-white shadow-sm hover:bg-blue-50 ${pos}`}
      style={{ cursor: SCALE_HANDLE_CURSOR[corner], touchAction: "none" }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPointerDown(e);
      }}
    />
  );
}

function CellImageEditor({
  image,
  editActive,
  onImageChange,
  onClearImage,
}: {
  image: TableCellImageState;
  editActive: boolean;
  onImageChange: (next: Partial<TableCellImageState>) => void;
  onClearImage: () => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const scaleDragRef = useRef<{ cx: number; cy: number; startDist: number; startScale: number } | null>(null);

  const viewH = image.viewH ?? TABLE_IMAGE_DEFAULT_VIEW_H;

  useEffect(() => {
    const el = frameRef.current;
    if (!el || !editActive) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.06 : 0.06;
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, image.scale + delta));
      onImageChange({ scale: nextScale });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [editActive, image.scale, onImageChange]);

  const beginScaleDrag = useCallback(
    (e: React.PointerEvent) => {
      const shell = shellRef.current;
      if (!shell) return;
      e.preventDefault();
      e.stopPropagation();
      const r = shell.getBoundingClientRect();
      const cx = (r.left + r.right) / 2;
      const cy = (r.top + r.bottom) / 2;
      let startDist = Math.hypot(e.clientX - cx, e.clientY - cy);
      if (startDist < MIN_DIST_FROM_CENTER) startDist = MIN_DIST_FROM_CENTER;
      scaleDragRef.current = { cx, cy, startDist, startScale: image.scale };

      const onMove = (ev: PointerEvent) => {
        const sess = scaleDragRef.current;
        if (!sess) return;
        const d = Math.hypot(ev.clientX - sess.cx, ev.clientY - sess.cy);
        const next = clamp(sess.startScale * (d / sess.startDist), MIN_SCALE, MAX_SCALE);
        onImageChange({ scale: next });
      };
      const onUp = () => {
        scaleDragRef.current = null;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    [image.scale, onImageChange]
  );

  const onFramePointerDown = (e: React.PointerEvent) => {
    if (!editActive) return;
    if ((e.target as HTMLElement).closest("button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { active: true, sx: e.clientX, sy: e.clientY, ox: image.panX, oy: image.panY };
  };
  const onFramePointerMove = (e: React.PointerEvent) => {
    if (!editActive || !drag.current?.active) return;
    const d = drag.current;
    onImageChange({
      panX: d.ox + (e.clientX - d.sx),
      panY: d.oy + (e.clientY - d.sy),
    });
  };
  const onFramePointerUp = (e: React.PointerEvent) => {
    if (drag.current?.active) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
      } catch {
        /* ignore */
      }
    }
    drag.current = null;
  };

  const bandBorder = "border-[0.35px] border-[#9ca3af]";

  return (
    <div className="mt-1 space-y-1">
      {/* 제목 띠·이미지 상자 동일 폭, 상하좌우 동일 inset (p-2). w-full+mx 혼용으로 셀을 넘지 않도록 래퍼만 패딩. */}
      <div className="box-border w-full min-w-0 max-w-full overflow-hidden p-2">
        {image.showTitleBand && (
          <input
            type="text"
            value={image.title}
            onChange={(e) => onImageChange({ title: normalizeSpacingAfterSymbols(e.target.value) })}
            placeholder="이 이미지 전용 제목"
            className={`block w-full max-w-full rounded-none rounded-t bg-[#e8e8e8] px-2 py-1 text-center text-xs text-slate-800 box-border ${bandBorder}`}
          />
        )}
        <div
          ref={hostRef}
          className={`relative w-full min-w-0 max-w-full ${image.showTitleBand ? "-mt-px" : ""}`}
          style={{ minHeight: Math.max(viewH, MIN_HOST_HEIGHT + 8) }}
        >
          <div
            ref={shellRef}
            className={`relative w-full max-w-full min-w-0 rounded ${editActive ? "ring-2 ring-blue-400/40 ring-offset-1" : ""}`}
            style={{
              height: viewH,
              boxSizing: "border-box",
            }}
          >
          <div
            ref={frameRef}
            className={`relative h-full w-full overflow-hidden bg-white box-border border-[0.35px] border-[#9ca3af] ${
              image.showTitleBand ? "rounded-none rounded-b border-t-0" : "rounded"
            } ${editActive ? "cursor-grab active:cursor-grabbing" : ""}`}
            onPointerDown={onFramePointerDown}
            onPointerMove={onFramePointerMove}
            onPointerUp={onFramePointerUp}
            onPointerLeave={onFramePointerUp}
            style={{ touchAction: editActive ? "none" : undefined }}
          >
            <img
              src={image.src}
              alt=""
              draggable={false}
              className="pointer-events-none select-none"
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                maxWidth: "100%",
                maxHeight: "100%",
                width: "auto",
                height: "auto",
                objectFit: "contain",
                transform: `translate(-50%, -50%) translate(${image.panX}px, ${image.panY}px) scale(${image.scale})`,
                transformOrigin: "center center",
              }}
            />
          </div>
          {(["nw", "ne", "sw", "se"] as const).map((c) => (
            <ImageScaleHandle key={c} corner={c} editActive={editActive} onPointerDown={beginScaleDrag} />
          ))}
        </div>
        </div>
      </div>
      {editActive && (
        <p className="px-1 text-[10px] leading-tight text-slate-500">
          상자 크기는 고정입니다. 모서리 핸들 드래그·휠로 안쪽 이미지만 확대/축소하고, 안쪽 드래그로 위치를 옮깁니다.
        </p>
      )}
      <div className="flex flex-wrap gap-1 px-1">
        <button
          type="button"
          onClick={() =>
            onImageChange({
              panX: 0,
              panY: 0,
              scale: 1,
            })
          }
          className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-50"
        >
          위치·배율 초기화
        </button>
        <button type="button" onClick={onClearImage} className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-red-600 hover:bg-red-50">
          이미지 제거
        </button>
      </div>
    </div>
  );
}

export function TableBlockEditor({ rows, onUpdate }: Props) {
  const cells = parseTableRows(rows);
  const [editImageFor, setEditImageFor] = useState<string | null>(null);

  const pushRows = useCallback(
    (next: TableCellData[][]) => {
      onUpdate({ rows: serializeTableRows(next) as (string | TableCellData)[][] });
    },
    [onUpdate]
  );

  const updateCell = (ri: number, ci: number, cell: TableCellData) => {
    const next = cells.map((r, i) => (i === ri ? r.map((c, j) => (j === ci ? cell : c)) : r));
    pushRows(next);
  };

  const updateText = (ri: number, ci: number, text: string) => {
    const c = cells[ri][ci];
    updateCell(ri, ci, { ...c, text: normalizeSpacingAfterSymbols(text) });
  };

  const setImage = (ri: number, ci: number, src: string) => {
    const c = cells[ri][ci];
    updateCell(ri, ci, { ...c, image: defaultImageState(src) });
    setEditImageFor(`${ri}-${ci}`);
  };

  const clearImage = (ri: number, ci: number) => {
    const c = cells[ri][ci];
    const { image: _, ...rest } = c;
    updateCell(ri, ci, { text: rest.text });
    setEditImageFor((k) => (k === `${ri}-${ci}` ? null : k));
  };

  const patchImage = (ri: number, ci: number, patch: Partial<TableCellImageState>) => {
    const c = cells[ri][ci];
    if (!c.image) return;
    updateCell(ri, ci, { ...c, image: { ...c.image, ...patch } });
  };

  const addRow = () => {
    const w = cells[0]?.length ?? 2;
    pushRows([...cells, Array.from({ length: w }, () => ({ text: "" }))]);
  };

  const addCol = () => {
    pushRows(cells.map((r) => [...r, { text: "" }]));
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <tbody>
          {cells.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => {
                const key = `${ri}-${ci}`;
                const isHead = ri === 0;
                const editOn = editImageFor === key;
                return (
                  <td
                    key={ci}
                    className={`border border-slate-300 p-1 align-top min-w-0 ${isHead ? "bg-[#e7f4f6]/80" : ""}`}
                  >
                    <input
                      type="text"
                      value={cell.text}
                      onChange={(e) => updateText(ri, ci, e.target.value)}
                      className={`w-full bg-transparent border-none focus:outline-none p-0.5 text-sm ${isHead ? "text-center font-bold" : ""}`}
                    />
                    <div className="mt-1 flex flex-wrap gap-1">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-50">
                        <span>사진 첨부</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = "";
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              const result = typeof reader.result === "string" ? reader.result : "";
                              if (result) setImage(ri, ci, result);
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {cell.image?.src && (
                        <>
                          <button
                            type="button"
                            onClick={() => patchImage(ri, ci, { showTitleBand: !cell.image!.showTitleBand })}
                            className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-50"
                          >
                            {cell.image.showTitleBand ? "이 이미지 제목 띠 끄기" : "이 이미지 제목 띠 켜기"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditImageFor((k) => (k === key ? null : key))}
                            className={`rounded border px-1.5 py-0.5 text-[10px] ${
                              editOn
                                ? "border-blue-500 bg-blue-50 text-blue-800"
                                : "border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            편집 활성화
                          </button>
                        </>
                      )}
                    </div>
                    {cell.image?.src && (
                      <CellImageEditor
                        image={cell.image}
                        editActive={editOn}
                        onImageChange={(p) => patchImage(ri, ci, p)}
                        onClearImage={() => clearImage(ri, ci)}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={addRow} className="text-xs text-slate-500 hover:text-slate-700">
          + 행
        </button>
        <button type="button" onClick={addCol} className="text-xs text-slate-500 hover:text-slate-700">
          + 열
        </button>
      </div>
    </div>
  );
}
