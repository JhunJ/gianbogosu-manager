"use client";

import { useEffect, useState } from "react";
import { History, RotateCcw } from "lucide-react";

type Version = {
  id: string;
  documentId: string;
  snapshot: string;
  memo: string | null;
  createdAt: string;
};

type Props = {
  documentId: string;
  onRestored: () => void;
};

export function VersionHistory({ documentId, onRestored }: Props) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const fetchVersions = () => {
    setLoading(true);
    fetch(`/api/documents/${documentId}/versions`)
      .then((r) => r.json())
      .then(setVersions)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open) fetchVersions();
  }, [documentId, open]);

  const saveVersion = async () => {
    setSaving(true);
    try {
      await fetch(`/api/documents/${documentId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memo: "" }),
      });
      fetchVersions();
    } finally {
      setSaving(false);
    }
  };

  const restore = async (versionId: string) => {
    setRestoring(versionId);
    try {
      const res = await fetch(`/api/documents/${documentId}/versions/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ versionId }),
      });
      if (res.ok) {
        onRestored();
        setOpen(false);
      }
    } finally {
      setRestoring(null);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded px-3 py-1.5 text-sm bg-slate-100 text-slate-600 hover:bg-slate-200"
      >
        <History className="w-4 h-4" /> 버전
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-10"
            aria-hidden
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full mt-1 w-72 rounded-lg border border-slate-200 bg-white shadow-lg z-20 max-h-80 flex flex-col">
            <div className="p-2 border-b border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={saveVersion}
                disabled={saving}
                className="flex-1 rounded bg-blue-600 text-white py-1.5 text-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "저장 중..." : "현재 저장"}
              </button>
            </div>
            <div className="flex-1 overflow-auto p-2">
              {loading ? (
                <p className="text-sm text-slate-500">로딩 중...</p>
              ) : versions.length === 0 ? (
                <p className="text-sm text-slate-500">저장된 버전이 없습니다.</p>
              ) : (
                <ul className="space-y-2">
                  {versions.map((v) => (
                    <li
                      key={v.id}
                      className="rounded border border-slate-200 p-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-500 truncate">
                          {v.createdAt
                            ? new Date(v.createdAt).toLocaleString("ko-KR")
                            : ""}
                        </p>
                        {v.memo && (
                          <p className="text-sm text-slate-700 truncate">
                            {v.memo}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => restore(v.id)}
                        disabled={restoring === v.id}
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                        title="이 버전으로 복원"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
