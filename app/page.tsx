"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, FileText } from "lucide-react";

type Project = { id: string; title: string; createdAt: string };
type Template = { id: string; name: string };

export default function HomePage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  useEffect(() => {
    fetch("/api/init", { method: "POST" }).then(() => {
      Promise.all([
        fetch("/api/projects").then((r) => r.json()),
        fetch("/api/templates").then((r) => r.json()),
      ]).then(([projs, tmpls]) => {
        setProjects(projs);
        setTemplates(Array.isArray(tmpls) ? tmpls : []);
        setLoading(false);
      });
    });
  }, []);

  const createProject = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          templateId: selectedTemplateId || undefined,
        }),
      });
      const project = await res.json();
      if (project.id) {
        setProjects((p) => [project, ...p]);
        setNewTitle("");
        setSelectedTemplateId("");
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-8">
      <h1 className="text-2xl font-bold text-slate-800 mb-2">
        기안문 자동화
      </h1>
      <p className="text-slate-600 mb-8">
        요약·상세 기안문 작성, 다이어그램, 코멘트, 버전관리
      </p>

      <div className="space-y-4 mb-8">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="새 프로젝트 제목"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && createProject()}
            className="flex-1 rounded-lg border border-slate-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={createProject}
            disabled={creating || !newTitle.trim()}
            className="flex items-center gap-2 rounded-lg bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> 추가
          </button>
        </div>
        {templates.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-slate-600">템플릿:</span>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">없음 (빈 프로젝트)</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-slate-500">로딩 중...</p>
      ) : projects.length === 0 ? (
        <p className="text-slate-500">프로젝트가 없습니다. 위에서 새로 만드세요.</p>
      ) : (
        <ul className="space-y-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/project/${p.id}`}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 hover:bg-slate-50 transition"
              >
                <FileText className="w-5 h-5 text-slate-400" />
                <span className="font-medium">{p.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
