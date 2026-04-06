"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { FileDown } from "lucide-react";

const PLACEHOLDER = `제목을 첫 줄에 쓰고, 아래처럼 번호나 제목으로 구분해 쓰면 요약 형식으로 자동 변환됩니다.

1. 현황 및 문제점
1) 건축 주요 업무는 2D 도면 기반으로 운영(현장 도면 검토, 변경도면 대용, 시공도면 제작)
2) 반복적인 도면 검토로 인한 현장 부담 경감 필요

2. 해결방안
1) 2D 도면 기반 반복 작업 자동화
2) 건축BIM팀 주도의 자체 PoC 수행

3. 추진계획
1) 개발항목: ① 2D 기반 3D 자동 모델링, ② 파일 위치 자동추출, ③ 구조일람 변경내용 자동 파악
2) 개발기간: 2026.03~2026.12
3) 개발단계 (아래 변환 시 플로우차트로 자동 삽입됨)

4. 향후계획
1) 2D 정보 활용 범위 확대
2) 안정적 운영을 위한 개발 협력체계 구축`;

type Props = {
  documentId: string;
  initialText: string;
  freeformBlockId: string | null;
  onConverted: () => void;
  onSaved?: () => void;
};

export function FreeformEditor({ documentId, initialText, freeformBlockId, onConverted, onSaved }: Props) {
  const [text, setText] = useState(initialText || "");
  const [converting, setConverting] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    if (!text.trim() && !freeformBlockId) return;
    saveTimeoutRef.current = setTimeout(async () => {
      if (freeformBlockId) {
        await fetch(`/api/blocks/${freeformBlockId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: { text } }),
        });
      } else {
        const res = await fetch(`/api/documents/${documentId}/blocks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "freeform", content: { text }, order: 0 }),
        });
        if (res.ok) onSaved?.();
      }
      saveTimeoutRef.current = null;
    }, 1500);
    return () => { if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, [text, documentId, freeformBlockId, onSaved]);

  const convertToSummary = useCallback(async () => {
    setConverting(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/convert-to-summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ freeformText: text }),
      });
      const data = await res.json();
      if (data?.ok) {
        onConverted();
      }
    } finally {
      setConverting(false);
    }
  }, [documentId, text, onConverted]);

  return (
    <div className="max-w-3xl mx-auto py-8 px-4">
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          자유롭게 작성한 뒤 &quot;요약 형식으로 변환&quot;을 누르면 제목·현황/해결방안/추진계획/향후계획 구조와 개발단계 플로우차트가 자동으로 만들어집니다.
        </p>
        <button
          type="button"
          onClick={convertToSummary}
          disabled={converting}
          className="flex items-center gap-2 rounded-lg bg-blue-600 text-white px-4 py-2 text-sm hover:bg-blue-700 disabled:opacity-50 shrink-0"
        >
          <FileDown className="w-4 h-4" />
          {converting ? "변환 중..." : "요약 형식으로 변환"}
        </button>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={PLACEHOLDER}
        className="w-full min-h-[480px] rounded-lg border border-slate-200 bg-white p-4 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 font-sans text-[15px] leading-relaxed resize-y"
        spellCheck
      />
    </div>
  );
}
