"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  FLOW_SUB_IMAGE_VIEW_H,
  type FlowSubImageState,
} from "@/lib/flowchart/flow-sub-image";

const MIN_SCALE = 0.2;
const MAX_SCALE = 8;
const MIN_DIST_FROM_CENTER = 28;
const MIN_HOST_HEIGHT = 44;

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
      className={`absolute z-20 h-3 w-3 rounded-sm border-2 border-blue-600 bg-white shadow-sm hover:bg-blue-50 ${pos}`}
      style={{ cursor: SCALE_HANDLE_CURSOR[corner], touchAction: "none" }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPointerDown(e);
      }}
    />
  );
}

type Props = {
  image: FlowSubImageState | undefined;
  readOnly?: boolean;
  /** 상단 미리보기 줄 등에서 낮은 뷰포트 */
  embeddedPreview?: boolean;
  editActive: boolean;
  onToggleEdit: () => void;
  onImageChange: (next: Partial<FlowSubImageState>) => void;
  onClearImage: () => void;
  onPickFile: (file: File) => void;
};

export function FlowSubImageEditor({
  image,
  readOnly,
  embeddedPreview,
  editActive,
  onToggleEdit,
  onImageChange,
  onClearImage,
  onPickFile,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const scaleDragRef = useRef<{ cx: number; cy: number; startDist: number; startScale: number } | null>(null);

  const viewH = embeddedPreview ? 48 : (image?.viewH ?? FLOW_SUB_IMAGE_VIEW_H);

  useEffect(() => {
    const el = frameRef.current;
    if (!el || !editActive || !image?.src) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.06 : 0.06;
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, image.scale + delta));
      onImageChange({ scale: nextScale });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [editActive, image?.src, image?.scale, onImageChange]);

  const beginScaleDrag = useCallback(
    (e: React.PointerEvent) => {
      const shell = shellRef.current;
      if (!shell || !image) return;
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
    [image, onImageChange]
  );

  const onFramePointerDown = (e: React.PointerEvent) => {
    if (!editActive || !image) return;
    if ((e.target as HTMLElement).closest("button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { active: true, sx: e.clientX, sy: e.clientY, ox: image.panX, oy: image.panY };
  };
  const onFramePointerMove = (e: React.PointerEvent) => {
    if (!editActive || !drag.current?.active || !image) return;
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

  if (readOnly) {
    if (!image?.src) return null;
    return (
      <div
        className="relative mt-1 w-full overflow-hidden rounded border border-slate-200 bg-white"
        style={{ height: viewH }}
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
    );
  }

  return (
    <div className="mt-1 space-y-1">
      <div className="flex flex-wrap items-center gap-1">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPickFile(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] text-slate-700 hover:bg-slate-50"
        >
          {image?.src ? "이미지 교체" : "하단 이미지"}
        </button>
        {image?.src ? (
          <>
            <button
              type="button"
              onClick={onToggleEdit}
              className={`rounded border px-2 py-0.5 text-[10px] ${
                editActive ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {editActive ? "편집 끝" : "이미지 편집"}
            </button>
            <button
              type="button"
              onClick={onClearImage}
              className="rounded border border-slate-200 px-2 py-0.5 text-[10px] text-red-600 hover:bg-red-50"
            >
              제거
            </button>
          </>
        ) : null}
      </div>

      {image?.src ? (
        <>
          <div className="relative w-full min-w-0" style={{ minHeight: Math.max(viewH, MIN_HOST_HEIGHT) }}>
            <div
              ref={shellRef}
              className={`relative w-full min-w-0 rounded ${editActive ? "ring-2 ring-blue-400/40 ring-offset-1" : ""}`}
              style={{ height: viewH, boxSizing: "border-box" }}
            >
              <div
                ref={frameRef}
                className={`relative h-full w-full overflow-hidden border border-[#9ca3af] bg-white box-border ${
                  editActive ? "cursor-grab active:cursor-grabbing" : ""
                }`}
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
          {editActive && (
            <p className="text-[10px] leading-tight text-slate-500">
              모서리 드래그·휠로 확대/축소, 안쪽 드래그로 위치 이동.
            </p>
          )}
          {editActive && (
            <button
              type="button"
              onClick={() => onImageChange({ panX: 0, panY: 0, scale: 1 })}
              className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-50"
            >
              위치·배율 초기화
            </button>
          )}
        </>
      ) : null}
    </div>
  );
}
