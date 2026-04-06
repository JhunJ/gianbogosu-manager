"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";

type Props = {
  documentId: string;
  documentTitle: string;
  onImported: () => void;
};

export function ExportImport({ documentId, documentTitle, onImported }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importMode, setImportMode] = useState<"replace" | "merge">("replace");

  const exportDoc = (format: "md" | "json") => {
    const url = `/api/documents/${documentId}/export?format=${format}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = `${documentTitle || "문서"}.${format === "md" ? "md" : "json"}`;
    a.click();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const content = await file.text();
      const format = file.name.toLowerCase().endsWith(".json") ? "json" : "md";
      const res = await fetch(`/api/documents/${documentId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, content, mode: importMode }),
      });
      const data = await res.json();
      if (data?.ok) {
        onImported();
      }
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className="relative group">
        <button
          type="button"
          className="flex items-center gap-1.5 rounded px-3 py-1.5 text-sm bg-slate-100 text-slate-600 hover:bg-slate-200"
        >
          <Download className="w-4 h-4" /> 내보내기
        </button>
        <div className="absolute right-0 top-full mt-1 hidden group-hover:block w-40 rounded border border-slate-200 bg-white shadow py-1 z-20">
          <button
            type="button"
            onClick={() => exportDoc("md")}
            className="block w-full text-left px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          >
            Markdown (.md)
          </button>
          <button
            type="button"
            onClick={() => exportDoc("json")}
            className="block w-full text-left px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
          >
            JSON (.json)
          </button>
        </div>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.json,text/markdown,application/json"
        className="hidden"
        onChange={handleFile}
      />
      <div className="flex items-center gap-1">
        <select
          value={importMode}
          onChange={(e) => setImportMode(e.target.value as "replace" | "merge")}
          className="rounded border border-slate-300 px-2 py-1 text-xs"
        >
          <option value="replace">덮어쓰기</option>
          <option value="merge">병합</option>
        </select>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="flex items-center gap-1.5 rounded px-3 py-1.5 text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
        >
          <Upload className="w-4 h-4" /> 가져오기
        </button>
      </div>
    </div>
  );
}
