"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Edge, Node } from "reactflow";
import { FlowSubImageEditor } from "@/components/diagrams/FlowSubImageEditor";
import { FLOW_EMPHASIS_HEADER_BG, FLOW_PREVIEW_EMPHASIS_BLUE } from "@/lib/flowchart/flow-brand";
import {
  defaultFlowSubImage,
  parseFlowSubImage,
  type FlowSubImageState,
} from "@/lib/flowchart/flow-sub-image";

export type FlowchartData = { nodes: Node[]; edges: Edge[] };

type FlowStep = {
  id: string;
  label: string;
  sublabel: string;
  subImage?: FlowSubImageState;
  /** 강조: 굵은 파란 테두리·헤더 파란 글씨·본문 굵게 */
  emphasized?: boolean;
};

type Props = {
  value: FlowchartData | null;
  onChange: (data: FlowchartData) => void;
  readOnly?: boolean;
};

function toSteps(value: FlowchartData | null): FlowStep[] {
  const nodes = (value?.nodes ?? []) as Node[];
  if (!nodes.length) {
    return [
      { id: "1", label: "단계 1", sublabel: "" },
      { id: "2", label: "단계 2", sublabel: "" },
    ];
  }
  return [...nodes]
    .sort((a, b) => (a.position?.x ?? 0) - (b.position?.x ?? 0))
    .map((n, i) => {
      const d = (n.data ?? {}) as { label?: string; sublabel?: string; subImage?: unknown; emphasized?: unknown };
      const subImage = parseFlowSubImage(d.subImage);
      const emphasized = d.emphasized === true;
      return {
        id: String(n.id ?? i + 1),
        label: d.label ?? `단계 ${i + 1}`,
        sublabel: d.sublabel ?? "",
        ...(subImage ? { subImage } : {}),
        ...(emphasized ? { emphasized: true } : {}),
      };
    });
}

function toFlowData(steps: FlowStep[]): FlowchartData {
  const nodes: Node[] = steps.map((s, i) => ({
    id: s.id,
    type: "default",
    position: { x: i * 220, y: 0 },
    data: {
      label: s.label,
      sublabel: s.sublabel,
      ...(s.subImage ? { subImage: s.subImage } : {}),
      ...(s.emphasized ? { emphasized: true } : {}),
    },
    style: { textAlign: "center" },
  }));
  const edges: Edge[] = steps.slice(0, -1).map((s, i) => ({
    id: `e-${s.id}-${steps[i + 1].id}`,
    source: s.id,
    target: steps[i + 1].id,
  }));
  return { nodes, edges };
}

export function FlowchartEditor({ value, onChange, readOnly }: Props) {
  const [steps, setSteps] = useState<FlowStep[]>(() => toSteps(value));
  const [dirty, setDirty] = useState(false);
  const [editSubImageFor, setEditSubImageFor] = useState<string | null>(null);
  const signature = useMemo(
    () =>
      JSON.stringify(
        (value?.nodes ?? [])
          .map((n) => {
            const d = (n.data ?? {}) as { label?: string; sublabel?: string; subImage?: unknown; emphasized?: unknown };
            return {
              id: n.id,
              x: n.position?.x ?? 0,
              label: d.label ?? "",
              sublabel: d.sublabel ?? "",
              subImage: d.subImage ?? null,
              emphasized: d.emphasized === true,
            };
          })
          .sort((a, b) => a.x - b.x)
      ),
    [value]
  );

  useEffect(() => {
    setSteps(toSteps(value));
    setDirty(false);
  }, [signature]); // sync only when external data meaningfully changes

  const applyChanges = useCallback(() => {
    onChange(toFlowData(steps));
    setDirty(false);
  }, [onChange, steps]);

  useEffect(() => {
    if (readOnly || !dirty) return;
    const t = setTimeout(() => {
      applyChanges();
    }, 250);
    return () => clearTimeout(t);
  }, [dirty, applyChanges, readOnly]);

  const addStep = () => {
    setSteps((prev) => {
      const nextNo = prev.length + 1;
      return [...prev, { id: String(Date.now()), label: `단계 ${nextNo}`, sublabel: "" }];
    });
    setDirty(true);
  };

  const pickSubImageFile = (id: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result ?? "");
      if (!src) return;
      setSteps((prev) =>
        prev.map((step) => (step.id === id ? { ...step, subImage: defaultFlowSubImage(src) } : step))
      );
      setDirty(true);
      setEditSubImageFor(id);
    };
    reader.readAsDataURL(file);
  };

  const updateStep = (id: string, patch: Partial<FlowStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    setDirty(true);
  };

  const removeStep = (id: string) => {
    setSteps((prev) => (prev.length <= 1 ? prev : prev.filter((s) => s.id !== id)));
    setDirty(true);
  };

  return (
    <div className="w-full rounded border border-slate-200 bg-slate-50 p-2 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-slate-500">좌→우 단계형 편집</p>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={applyChanges}
              disabled={!dirty}
              className="rounded bg-blue-600 border border-blue-700 px-2 py-1 text-xs text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              출력 반영
            </button>
            <button
              type="button"
              onClick={addStep}
              className="rounded bg-white border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
            >
              + 단계 추가
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto p-1">
        {steps.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className={`min-w-[120px] max-w-[140px] rounded bg-white px-2 py-1.5 text-center text-xs overflow-hidden ${
                s.emphasized ? "border-2 shadow-sm" : "border border-slate-300"
              }`}
              style={
                s.emphasized ? { borderColor: FLOW_PREVIEW_EMPHASIS_BLUE } : undefined
              }
            >
              <div
                className={`font-bold px-1 py-0.5 -mx-2 -mt-1.5 mb-1 border-b-2 ${
                  s.emphasized ? "" : "text-slate-800 border-transparent"
                }`}
                style={
                  s.emphasized
                    ? {
                        backgroundColor: FLOW_EMPHASIS_HEADER_BG,
                        color: FLOW_PREVIEW_EMPHASIS_BLUE,
                        borderBottomColor: FLOW_PREVIEW_EMPHASIS_BLUE,
                      }
                    : undefined
                }
              >
                {s.label || `단계 ${i + 1}`}
              </div>
              {s.subImage?.src ? (
                <FlowSubImageEditor
                  image={s.subImage}
                  readOnly
                  embeddedPreview
                  editActive={false}
                  onToggleEdit={() => {}}
                  onImageChange={() => {}}
                  onClearImage={() => {}}
                  onPickFile={() => {}}
                />
              ) : null}
              <div className={s.emphasized ? "font-bold text-slate-900" : "text-slate-500"}>
                {s.sublabel.trim() ? s.sublabel : s.subImage?.src ? "\u00a0" : "-"}
              </div>
            </div>
            {i < steps.length - 1 && <span className="text-slate-500 text-xs">▶</span>}
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="border-t border-slate-200 bg-white p-2 space-y-3">
          {steps.map((s, i) => (
            <div key={s.id} className="space-y-2 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
              <div className="grid grid-cols-[1fr_auto] gap-2 items-start">
                <input
                  className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                  value={s.label}
                  onChange={(e) => updateStep(s.id, { label: e.target.value })}
                  placeholder={`단계 ${i + 1} 상단(헤더)`}
                />
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => updateStep(s.id, { emphasized: !s.emphasized })}
                    className={`rounded px-2 py-1 text-xs whitespace-nowrap ${
                      s.emphasized
                        ? "border-2 border-[#0000FF] bg-white font-semibold text-[#0000FF]"
                        : "border border-slate-300 text-slate-600 hover:bg-slate-50"
                    }`}
                    title="출력에서 파란 테두리·헤더 파란색·본문 굵게"
                  >
                    {s.emphasized ? "강조 끄기" : "강조하기"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      removeStep(s.id);
                      setEditSubImageFor((cur) => (cur === s.id ? null : cur));
                    }}
                    className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                    title="단계 삭제"
                  >
                    삭제
                  </button>
                </div>
              </div>
              <FlowSubImageEditor
                image={s.subImage}
                readOnly={false}
                editActive={editSubImageFor === s.id}
                onToggleEdit={() =>
                  setEditSubImageFor((cur) => (cur === s.id ? null : s.id))
                }
                onPickFile={(file) => pickSubImageFile(s.id, file)}
                onImageChange={(patch) => {
                  if (!s.subImage) return;
                  updateStep(s.id, { subImage: { ...s.subImage, ...patch } });
                }}
                onClearImage={() => {
                  updateStep(s.id, { subImage: undefined });
                  setEditSubImageFor((cur) => (cur === s.id ? null : cur));
                }}
              />
              <input
                className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                value={s.sublabel}
                onChange={(e) => updateStep(s.id, { sublabel: e.target.value })}
                placeholder={`단계 ${i + 1} 이미지 아래 설명`}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
