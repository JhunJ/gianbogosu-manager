"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, FileText, Plus } from "lucide-react";

type Document = { id: string; title: string; order: number; templateId?: string | null };
type Project = { id: string; title: string } | null;

export default function ProjectPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [project, setProject] = useState<Project>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocTemplate, setNewDocTemplate] = useState<"summary" | "detail">("summary");
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const templateLabel = (templateId?: string | null, order?: number) => {
    if (templateId === "summary") return "첫페이지";
    if (templateId === "detail") return "본문";
    if ((order ?? 9999) === 0) return "첫페이지";
    return "일반";
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/projects/${id}`).then((r) => r.json()),
      fetch(`/api/projects/${id}/documents`).then((r) => r.json()),
    ]).then(([p, docs]) => {
      if (cancelled) return;
      const list = Array.isArray(docs) ? docs : [];
      setProject(p);
      setDocuments(list);
      if (list.length > 0) {
        const sorted = [...list].sort((a, b) => a.order - b.order);
        const first = sorted[0];
        if (first?.id) {
          router.replace(`/project/${id}/doc/${first.id}`);
          return;
        }
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  const addDocument = async () => {
    if (!newDocTitle.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(`/api/projects/${id}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newDocTitle.trim() || undefined,
          templateId: newDocTemplate,
          order: documents.length,
        }),
      });
      const doc = await res.json();
      if (doc.id) {
        setDocuments((d) => [...d, doc].sort((a, b) => a.order - b.order));
        setNewDocTitle("");
      }
    } finally {
      setAdding(false);
    }
  };

  const duplicateDocument = async (sourceDocId: string) => {
    if (duplicatingId) return;
    setDuplicatingId(sourceDocId);
    try {
      const res = await fetch(`/api/projects/${id}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cloneFromDocumentId: sourceDocId,
          order: documents.length,
        }),
      });
      const doc = await res.json();
      if (doc?.id) {
        setDocuments((d) => [...d, doc].sort((a, b) => a.order - b.order));
      }
    } finally {
      setDuplicatingId(null);
    }
  };

  if (loading) return <div className="p-8">로딩 중...</div>;
  if (!project) return <div className="p-8">프로젝트를 찾을 수 없습니다.</div>;

  return (
    <div className="flex h-screen">
      <aside className="w-64 border-r border-slate-200 bg-white flex flex-col">
        <div className="p-4 border-b border-slate-200">
          <Link
            href="/"
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> 목록
          </Link>
          <h2 className="mt-2 font-semibold text-slate-800 truncate" title={project.title}>
            {project.title}
          </h2>
        </div>
        <div className="p-2">
          <select
            value={newDocTemplate}
            onChange={(e) => setNewDocTemplate(e.target.value as "summary" | "detail")}
            className="w-full rounded border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="summary">첫페이지 템플릿</option>
            <option value="detail">본문 페이지 템플릿</option>
          </select>
          <input
            type="text"
            placeholder="문서 제목(선택)"
            value={newDocTitle}
            onChange={(e) => setNewDocTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addDocument()}
            className="mt-2 w-full rounded border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={addDocument}
            disabled={adding}
            className="mt-2 w-full flex items-center justify-center gap-1 rounded bg-slate-100 text-slate-700 py-1.5 text-sm hover:bg-slate-200 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> 템플릿 문서 추가
          </button>
        </div>
        <nav className="flex-1 overflow-auto p-2">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="group flex items-center gap-2 rounded px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
            >
              <Link href={`/project/${id}/doc/${doc.id}`} className="flex-1 min-w-0 flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-400" />
                <span className="truncate">
                  {doc.title} <span className="text-[10px] text-slate-400">({templateLabel(doc.templateId, doc.order)})</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => void duplicateDocument(doc.id)}
                className="opacity-0 group-hover:opacity-100 transition rounded p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200"
                title="페이지 복제"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {duplicatingId === doc.id && <span className="text-[10px] text-slate-400">복제 중...</span>}
            </div>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-auto bg-slate-50 flex items-center justify-center text-slate-500">
        문서를 선택하거나 새 문서를 추가하세요.
      </main>
    </div>
  );
}
