"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, FileText, MessageSquare, Layout, Pencil, PanelLeftClose, PanelLeftOpen, ChevronDown, ChevronRight, Plus, Printer, Star, Download } from "lucide-react";
import { BlockEditor } from "@/components/editor/BlockEditor";
import { CommentsPanel } from "@/components/editor/CommentsPanel";
import { VersionHistory } from "@/components/version-history/VersionHistory";
import { ExportImport } from "@/components/export-import-ui/ExportImport";
import { SummaryOutputView, type SummaryViewSettings } from "@/components/editor/SummaryOutputView";

type DocumentFull = {
  id: string;
  title: string;
  projectId: string;
  templateId?: string | null;
  order?: number;
  blocks: { id: string; type: string; content: unknown; order: number }[];
};
type DocumentItem = { id: string; title: string; order: number; templateId?: string | null };
type Project = { id: string; title: string } | null;

type MetaBlockContent = { summaryView?: Partial<SummaryViewSettings> };
type ViewPreset = {
  id: string;
  name: string;
  title: string;
  settings: SummaryViewSettings;
  createdAt: number;
};

const DEFAULT_VIEW_SETTINGS: SummaryViewSettings = {
  teamName: "건축BIM팀",
  dateText: new Date().toISOString().slice(0, 10).replace(/-/g, "."),
  showSummaryBadge: true,
  summaryBadgeText: "요약",
  summaryBadgeLeft: 0,
  pageNumberMarginTop: 0,
  bodyFontWeight: 400,
  titleLetterSpacing: -0.2,
  teamLetterSpacing: 0,
  dateLetterSpacing: 0,
  bodyLetterSpacing: 0,
  bodyLineHeight: 1.5,
  headingLetterSpacing: 0,
  flowLetterSpacing: 0,
  flowMarginLeft: 0,
  flowMarginRight: 0,
  flowItemGap: 8,
  flowHeaderHeight: 20,
  flowBodyHeight: 28,
  tableMarginLeft: 0,
  tableMarginRight: 0,
  tableHeaderHeight: 24,
  tableRowHeight: 30,
  sectionHeaderBandHeight: 26,
  sectionHeaderBottomLineHeight: 1,
  sectionHeaderRomanPadX: 0,
  titleBandTopMargin: 14,
  titleTopLineHeight: 2,
  titleBandHeight: 42,
  titleMetaBandHeight: 17,
  titleTopGap: 2,
  titleBottomGap: 2,
  frameBorderWidth: 0.1,
  framePadTop: 14,
  framePadRight: 18,
  framePadBottom: 14,
  framePadLeft: 18,
  outerPadTop: 14,
  outerPadRight: 34,
  outerPadBottom: 14,
  outerPadLeft: 34,
};

export default function DocPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const docId = params.docId as string;
  const [project, setProject] = useState<Project>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [document, setDocument] = useState<DocumentFull | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentBlockId, setCommentBlockId] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [viewMode, setViewMode] = useState<"output" | "edit">("output");
  const [splitView, setSplitView] = useState(true);
  const [splitRatio, setSplitRatio] = useState(56);
  const [resizing, setResizing] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [activeMapPoint, setActiveMapPoint] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [tableFlowSettingsOpen, setTableFlowSettingsOpen] = useState(true);
  const [pageNumberSettingsOpen, setPageNumberSettingsOpen] = useState(true);
  const [sectionHeaderCommonOpen, setSectionHeaderCommonOpen] = useState(true);
  const [presetSettingsOpen, setPresetSettingsOpen] = useState(true);
  const [metaBlockId, setMetaBlockId] = useState<string | null>(null);
  const [metaReady, setMetaReady] = useState(false);
  const [titleSaving, setTitleSaving] = useState(false);
  const [viewSettings, setViewSettings] = useState<SummaryViewSettings>(DEFAULT_VIEW_SETTINGS);
  const [pageTemplate, setPageTemplate] = useState<"summary" | "detail">("detail");
  const [newPageTitle, setNewPageTitle] = useState("");
  const [addingPage, setAddingPage] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [pageActionError, setPageActionError] = useState<string | null>(null);
  const [changingTypeId, setChangingTypeId] = useState<string | null>(null);
  const [docDescriptions, setDocDescriptions] = useState<Record<string, string>>({});
  const [pageTypes, setPageTypes] = useState<Record<string, "summary" | "detail">>({});
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [draggingDocId, setDraggingDocId] = useState<string | null>(null);
  const [dragOverDocId, setDragOverDocId] = useState<string | null>(null);
  const [paperPreset, setPaperPreset] = useState<"A4" | "A3">("A4");
  const [presetName, setPresetName] = useState("");
  const [viewPresets, setViewPresets] = useState<ViewPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [defaultPresetId, setDefaultPresetId] = useState<string>("");
  const [exportingFavorites, setExportingFavorites] = useState(false);
  const [favoritesExportOpen, setFavoritesExportOpen] = useState(false);
  const printAreaRef = useRef<HTMLDivElement | null>(null);
  const visiblePrintRef = useRef<HTMLDivElement | null>(null);
  const downloadAnchorRef = useRef<HTMLAnchorElement | null>(null);
  const autoAppliedPresetDocRef = useRef<string | null>(null);

  const getProjectPageNumberMargin = useCallback((projectId: string): number | null => {
    try {
      let raw = localStorage.getItem(`project:${projectId}:pageNumberMarginTop`);
      if (raw === null) {
        const legacy = localStorage.getItem(`project:${projectId}:pageNumberGlobal`);
        if (legacy) {
          const parsed = JSON.parse(legacy) as { pageNumberMarginTop?: number };
          if (parsed?.pageNumberMarginTop != null) raw = String(parsed.pageNumberMarginTop);
        }
      }
      if (raw === null) return null;
      const n = Number(raw);
      if (!Number.isFinite(n)) return null;
      return Math.max(0, Math.min(80, n));
    } catch {
      return null;
    }
  }, []);
  const setProjectPageNumberMargin = useCallback((projectId: string, value: number) => {
    try {
      localStorage.setItem(`project:${projectId}:pageNumberMarginTop`, String(value));
    } catch {
      // ignore
    }
  }, []);

  const applyMetaFromDocument = useCallback(
    (doc: DocumentFull) => {
      const metaBlock = doc.blocks.find((b) => b.type === "meta");
      setMetaBlockId(metaBlock?.id ?? null);
      const meta = (metaBlock?.content as MetaBlockContent | undefined)?.summaryView;
      const merged = { ...DEFAULT_VIEW_SETTINGS, ...(meta ?? {}) };
      const globalMargin = getProjectPageNumberMargin(id);
      if (globalMargin !== null) merged.pageNumberMarginTop = globalMargin;
      setViewSettings(merged);
      setMetaReady(true);
    },
    [id, getProjectPageNumberMargin]
  );

  useEffect(() => {
    setMetaReady(false);
    Promise.all([
      fetch(`/api/projects/${id}`).then((r) => r.json()),
      fetch(`/api/projects/${id}/documents`).then((r) => r.json()),
      fetch(`/api/documents/${docId}`).then((r) => r.json()),
    ]).then(([p, docs, doc]) => {
      setProject(p);
      setDocuments(Array.isArray(docs) ? docs : []);
      if (doc?.id) {
        setDocument(doc);
        applyMetaFromDocument(doc);
      } else {
        setDocument(null);
      }
      setLoading(false);
    });
  }, [id, docId, applyMetaFromDocument]);

  useEffect(() => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`doc-descriptions:${id}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === "object") setDocDescriptions(parsed);
    } catch {
      // ignore malformed local storage
    }
  }, [id]);
  useEffect(() => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`doc-view-presets:${id}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as ViewPreset[];
      if (Array.isArray(parsed)) {
        setViewPresets(parsed);
        if (parsed[0]?.id) setSelectedPresetId(parsed[0].id);
      }
    } catch {
      // ignore malformed local storage
    }
  }, [id]);
  useEffect(() => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`doc-view-default-preset:${id}`);
      if (!raw) return;
      setDefaultPresetId(raw);
    } catch {
      // ignore malformed local storage
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`doc-page-types:${id}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, "summary" | "detail">;
      if (parsed && typeof parsed === "object") setPageTypes(parsed);
    } catch {
      // ignore malformed local storage
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`doc-favorites:${id}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      if (parsed && typeof parsed === "object") setFavorites(parsed);
    } catch {
      // ignore malformed local storage
    }
  }, [id]);

  const PANEL_STATE_KEY = (projectId: string) => `doc-settings-panel-state:${projectId}`;
  type PanelOpenState = {
    settingsOpen: boolean;
    tableFlowSettingsOpen: boolean;
    pageNumberSettingsOpen: boolean;
    sectionHeaderCommonOpen: boolean;
    presetSettingsOpen: boolean;
  };
  const skipNextPanelSaveRef = useRef(false);

  useEffect(() => {
    if (!id || !docId) return;
    skipNextPanelSaveRef.current = true;
    try {
      const raw = localStorage.getItem(PANEL_STATE_KEY(id));
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, Partial<PanelOpenState>>;
      if (!parsed || typeof parsed !== "object") return;
      const saved = parsed[docId];
      if (!saved) return;
      if (typeof saved.settingsOpen === "boolean") setSettingsOpen(saved.settingsOpen);
      if (typeof saved.tableFlowSettingsOpen === "boolean") setTableFlowSettingsOpen(saved.tableFlowSettingsOpen);
      if (typeof saved.pageNumberSettingsOpen === "boolean") setPageNumberSettingsOpen(saved.pageNumberSettingsOpen);
      if (typeof saved.sectionHeaderCommonOpen === "boolean") setSectionHeaderCommonOpen(saved.sectionHeaderCommonOpen);
      if (typeof saved.presetSettingsOpen === "boolean") setPresetSettingsOpen(saved.presetSettingsOpen);
    } catch {
      // ignore
    }
  }, [id, docId]);

  useEffect(() => {
    if (!id || !docId) return;
    if (skipNextPanelSaveRef.current) {
      skipNextPanelSaveRef.current = false;
      return;
    }
    try {
      const raw = localStorage.getItem(PANEL_STATE_KEY(id));
      const all: Record<string, PanelOpenState> = raw ? (JSON.parse(raw) as Record<string, PanelOpenState>) || {} : {};
      all[docId] = {
        settingsOpen,
        tableFlowSettingsOpen,
        pageNumberSettingsOpen,
        sectionHeaderCommonOpen,
        presetSettingsOpen,
      };
      localStorage.setItem(PANEL_STATE_KEY(id), JSON.stringify(all));
    } catch {
      // ignore
    }
  }, [id, docId, settingsOpen, tableFlowSettingsOpen, pageNumberSettingsOpen, sectionHeaderCommonOpen, presetSettingsOpen]);

  useEffect(() => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`paper-preset:${id}`);
      if (!raw) return;
      if (raw === "A4" || raw === "A3") setPaperPreset(raw);
    } catch {
      // ignore malformed local storage
    }
  }, [id]);

  const saveDocDescription = (next: Record<string, string>) => {
    setDocDescriptions(next);
    if (!id) return;
    try {
      localStorage.setItem(`doc-descriptions:${id}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };
  const savePageTypes = (next: Record<string, "summary" | "detail">) => {
    setPageTypes(next);
    if (!id) return;
    try {
      localStorage.setItem(`doc-page-types:${id}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };
  const saveFavorites = (next: Record<string, boolean>) => {
    setFavorites(next);
    if (!id) return;
    try {
      localStorage.setItem(`doc-favorites:${id}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };
  const saveViewPresets = (next: ViewPreset[]) => {
    setViewPresets(next);
    if (!id) return;
    try {
      localStorage.setItem(`doc-view-presets:${id}`, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };
  const saveDefaultPresetId = (nextId: string) => {
    setDefaultPresetId(nextId);
    if (!id) return;
    try {
      if (nextId) localStorage.setItem(`doc-view-default-preset:${id}`, nextId);
      else localStorage.removeItem(`doc-view-default-preset:${id}`);
    } catch {
      // ignore storage errors
    }
  };

  const applyPageNumberMarginToProject = useCallback(() => {
    if (id) setProjectPageNumberMargin(id, viewSettings.pageNumberMarginTop);
  }, [id, viewSettings.pageNumberMarginTop, setProjectPageNumberMargin]);

  useEffect(() => {
    if (!metaReady) return;
    const timer = setTimeout(async () => {
      const payload: MetaBlockContent = { summaryView: viewSettings };
      if (metaBlockId) {
        await fetch(`/api/blocks/${metaBlockId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: payload }),
        });
        return;
      }
      const res = await fetch(`/api/documents/${docId}/blocks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "meta", content: payload, order: -999 }),
      });
      const created = await res.json();
      if (created?.id) setMetaBlockId(created.id);
    }, 250);
    return () => clearTimeout(timer);
  }, [docId, metaBlockId, metaReady, viewSettings]);

  const saveDocumentTitle = useCallback(async () => {
    if (!document) return;
    setTitleSaving(true);
    try {
      await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: document.title }),
      });
    } finally {
      setTitleSaving(false);
    }
  }, [docId, document]);

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      const width = window.innerWidth || 1;
      const next = (e.clientX / width) * 100;
      setSplitRatio(Math.min(75, Math.max(25, next)));
    };
    const onUp = () => setResizing(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    globalThis.document.body.style.cursor = "col-resize";
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      globalThis.document.body.style.cursor = "";
    };
  }, [resizing]);

  const applyPresetById = useCallback(async (presetId: string) => {
    if (!presetId) return;
    const target = viewPresets.find((p) => p.id === presetId);
    if (!target) return;
    setViewSettings({ ...target.settings });
    setDocument((prev) => (prev ? { ...prev, title: target.title } : prev));
    setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, title: target.title } : d)));
    await fetch(`/api/documents/${docId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: target.title }),
    });
  }, [docId, viewPresets]);

  const applyPreset = async () => {
    await applyPresetById(selectedPresetId);
  };

  useEffect(() => {
    if (!document?.id) return;
    if (!defaultPresetId) return;
    if (autoAppliedPresetDocRef.current === docId) return;
    if (!viewPresets.some((p) => p.id === defaultPresetId)) return;
    autoAppliedPresetDocRef.current = docId;
    void applyPresetById(defaultPresetId);
  }, [docId, document?.id, defaultPresetId, viewPresets, applyPresetById]);

  if (loading) return <div className="p-8">로딩 중...</div>;
  if (!project || !document) return <div className="p-8">문서를 찾을 수 없습니다.</div>;

  const resolvePageType = (doc: Pick<DocumentItem, "id" | "templateId"> & { order?: number }): "summary" | "detail" => {
    if (pageTypes[doc.id]) return pageTypes[doc.id];
    if (doc.templateId === "summary") return "summary";
    if (doc.templateId === "detail") return "detail";
    return (doc.order ?? 9999) === 0 ? "summary" : "detail";
  };
  const isFirstPage = resolvePageType(document) === "summary";
  const sortedDocs = [...documents].sort((a, b) => a.order - b.order);
  const favoriteDocs = sortedDocs.filter((d) => favorites[d.id]);
  const normalDocs = sortedDocs.filter((d) => !favorites[d.id]);
  const favoritePageOrder = favoriteDocs.reduce<Record<string, number>>((acc, d, idx) => {
    acc[d.id] = idx + 1;
    return acc;
  }, {});
  const currentPageNumber = favoritePageOrder[docId] ?? null;
  const addPage = async () => {
    if (addingPage) return;
    setAddingPage(true);
    setPageActionError(null);
    try {
      const res = await fetch(`/api/projects/${id}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: pageTemplate,
          title: newPageTitle.trim() || undefined,
          order: documents.length,
        }),
      });
      const raw = await res.text();
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      if (!res.ok) {
        const msg =
          (typeof parsed?.error === "string" && parsed.error) ||
          (typeof parsed?.message === "string" && parsed.message) ||
          "페이지 생성에 실패했습니다.";
        throw new Error(msg);
      }
      const created = parsed as DocumentItem | null;
      if (created?.id) {
        setDocuments((prev) => [...prev, created].sort((a, b) => a.order - b.order));
        savePageTypes({
          ...pageTypes,
          [created.id]: pageTemplate,
        });
        setNewPageTitle("");
        router.push(`/project/${id}/doc/${created.id}`);
      } else {
        throw new Error("페이지 생성 응답이 올바르지 않습니다.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "페이지 생성 중 오류가 발생했습니다.";
      setPageActionError(message);
    } finally {
      setAddingPage(false);
    }
  };
  const duplicatePage = async (sourceDocId: string) => {
    if (duplicatingId) return;
    setDuplicatingId(sourceDocId);
    setPageActionError(null);
    try {
      const res = await fetch(`/api/projects/${id}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cloneFromDocumentId: sourceDocId,
          order: documents.length,
        }),
      });
      const raw = await res.text();
      const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      if (!res.ok) {
        const msg =
          (typeof parsed?.error === "string" && parsed.error) ||
          (typeof parsed?.message === "string" && parsed.message) ||
          "페이지 복제에 실패했습니다.";
        throw new Error(msg);
      }
      const created = parsed as DocumentItem | null;
      if (created?.id) {
        setDocuments((prev) => [...prev, created].sort((a, b) => a.order - b.order));
        const source = documents.find((d) => d.id === sourceDocId);
        const nextType = source ? resolvePageType(source) : "detail";
        savePageTypes({
          ...pageTypes,
          [created.id]: nextType,
        });
        router.push(`/project/${id}/doc/${created.id}`);
      } else {
        throw new Error("페이지 복제 응답이 올바르지 않습니다.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "페이지 복제 중 오류가 발생했습니다.";
      setPageActionError(message);
    } finally {
      setDuplicatingId(null);
    }
  };
  const printOutput = () => {
    const html = visiblePrintRef.current?.innerHTML || printAreaRef.current?.innerHTML;
    if (!html) return;
    const pageSize = paperPreset === "A3" ? "A3 landscape" : "A4 landscape";
    const printWidth = paperPreset === "A3" ? "408mm" : "285mm";
    const printHeight = paperPreset === "A3" ? "285mm" : "198mm";
    const popup = window.open("", "_blank", "width=1400,height=900");
    if (!popup) return;
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8" />
      <title>출력</title>
      <style>
        @page { size: ${pageSize}; margin: 6mm; }
        html, body { margin: 0; padding: 0; text-rendering: geometricPrecision; -webkit-font-smoothing: antialiased; }
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .summary-page-wrap {
          padding: 0 !important;
          margin: 0 !important;
          background: transparent !important;
          min-height: auto !important;
          height: auto !important;
        }
        .summary-a4 {
          box-shadow: none !important;
          margin: 0 auto !important;
          width: ${printWidth} !important;
          max-width: ${printWidth} !important;
          height: ${printHeight} !important;
          min-height: ${printHeight} !important;
          break-inside: avoid;
          page-break-inside: avoid;
          overflow: hidden !important;
        }
      </style>
    </head><body>${html}
      <script>
        (function () {
          function fitHost(host, content) {
            if (!host || !content) return;
            var cs = window.getComputedStyle(host);
            var padTop = parseFloat(cs.paddingTop || '0') || 0;
            var padBottom = parseFloat(cs.paddingBottom || '0') || 0;
            var available = Math.max(0, (host.getBoundingClientRect().height || 0) - padTop - padBottom - 2);
            if (!available) return;

            var scale = 1;
            content.style.transformOrigin = 'top left';
            content.style.transform = 'scale(1)';
            content.style.width = '100%';

            // Iterative fitting: measure real rendered height and reduce until it fits.
            var guard = 0;
            var rendered = content.getBoundingClientRect().height;
            while (rendered > available && scale > 0.45 && guard < 80) {
              scale -= 0.01;
              content.style.transform = 'scale(' + scale + ')';
              content.style.width = (100 / scale) + '%';
              rendered = content.getBoundingClientRect().height;
              guard += 1;
            }
          }
          function fitOnePage() {
            var hosts = document.querySelectorAll('.summary-inner-frame, .summary-body-plain');
            hosts.forEach(function (host) {
              var content = host.querySelector('.summary-content-fit');
              if (!content) return;
              fitHost(host, content);
            });
          }
          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              fitOnePage();
              setTimeout(fitOnePage, 40);
            });
          });
        })();
      </script>
    </body></html>`);
    popup.document.close();
    popup.focus();
    setTimeout(() => {
      popup.print();
      popup.close();
    }, 550);
  };

  const exportFavorites = async (format: "html" | "docx") => {
    if (favoriteDocs.length === 0 || exportingFavorites) return;
    setExportingFavorites(true);
    setFavoritesExportOpen(false);
    try {
      const res = await fetch(`/api/projects/${id}/export-favorites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docIds: favoriteDocs.map((d) => d.id),
          format,
          viewSettings: viewSettings,
          paperSize: paperPreset,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string })?.error ?? "내보내기 실패");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition");
      const match = disposition?.match(/filename\*?=(?:UTF-8'')?([^;\s]+)/);
      const ext = format === "html" ? "html" : "docx";
    const filename = match ? decodeURIComponent(match[1].replace(/^"|"$/g, "")) : `즐겨찾기.${ext}`;
      const url = URL.createObjectURL(blob);
      const a = downloadAnchorRef.current;
      if (a) {
        a.href = url;
        a.download = filename;
        a.click();
      } else {
        window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        return;
      }
      URL.revokeObjectURL(url);
    } catch (e) {
      setPageActionError(e instanceof Error ? e.message : "즐겨찾기 내보내기 실패");
    } finally {
      setExportingFavorites(false);
    }
  };

  const toggleFavorite = (targetDocId: string) => {
    const next = { ...favorites, [targetDocId]: !favorites[targetDocId] };
    if (!next[targetDocId]) delete next[targetDocId];
    saveFavorites(next);
  };
  const persistOrders = async (nextDocs: DocumentItem[]) => {
    await Promise.all(
      nextDocs.map((d, idx) =>
        fetch(`/api/documents/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: idx }),
        }),
      ),
    );
  };
  const reorderWithinGroup = async (group: "favorite" | "normal", targetDocId: string) => {
    if (!draggingDocId || draggingDocId === targetDocId) return;
    const sourceGroup = group === "favorite" ? favoriteDocs : normalDocs;
    if (!sourceGroup.find((d) => d.id === draggingDocId)) return;
    const from = sourceGroup.findIndex((d) => d.id === draggingDocId);
    const to = sourceGroup.findIndex((d) => d.id === targetDocId);
    if (from < 0 || to < 0 || from === to) return;
    const moved = [...sourceGroup];
    const [item] = moved.splice(from, 1);
    moved.splice(to, 0, item);
    const nextFavorites = group === "favorite" ? moved : favoriteDocs;
    const nextNormals = group === "normal" ? moved : normalDocs;
    const combined = [...nextFavorites, ...nextNormals].map((d, idx) => ({ ...d, order: idx }));
    setDocuments((prev) => prev.map((d) => combined.find((n) => n.id === d.id) ?? d));
    try {
      await persistOrders(combined);
    } finally {
      setDraggingDocId(null);
      setDragOverDocId(null);
    }
  };
  const changePageType = async (targetDocId: string, nextType: "summary" | "detail") => {
    setChangingTypeId(targetDocId);
    try {
      const nextMap = { ...pageTypes, [targetDocId]: nextType };
      savePageTypes(nextMap);
      await fetch(`/api/documents/${targetDocId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: nextType }),
      });
      setDocuments((prev) =>
        prev.map((d) => (d.id === targetDocId ? { ...d, templateId: nextType } : d)),
      );
      if (targetDocId === docId) {
        setDocument((prev) => (prev ? { ...prev, templateId: nextType } : prev));
      }
    } finally {
      setChangingTypeId(null);
    }
  };
  const addDescription = (targetDocId: string) => {
    const current = docDescriptions[targetDocId] ?? "";
    const value = window.prompt("페이지 설명을 입력하세요.", current);
    if (value === null) return;
    const trimmed = value.trim();
    const next = { ...docDescriptions };
    if (!trimmed) {
      delete next[targetDocId];
    } else {
      next[targetDocId] = trimmed;
    }
    saveDocDescription(next);
  };
  const saveCurrentAsPreset = () => {
    if (!document) return;
    const name = presetName.trim() || `설정 ${new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}`;
    const created: ViewPreset = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      title: document.title || "제목",
      settings: { ...viewSettings },
      createdAt: Date.now(),
    };
    const next = [created, ...viewPresets];
    saveViewPresets(next);
    setSelectedPresetId(created.id);
    setPresetName("");
  };
  const deletePreset = () => {
    if (!selectedPresetId) return;
    const next = viewPresets.filter((p) => p.id !== selectedPresetId);
    saveViewPresets(next);
    if (defaultPresetId === selectedPresetId) saveDefaultPresetId("");
    setSelectedPresetId(next[0]?.id ?? "");
  };

  const structuredBlocks = document.blocks.filter((b) => b.type !== "freeform" && b.type !== "meta");
  const mapPointClass = (n: number, tone: "blue" | "indigo" = "blue") =>
    `absolute rounded-full text-white text-[10px] px-1.5 py-0.5 transition ${
      tone === "blue" ? "bg-blue-600" : "bg-indigo-600"
    } ${activeMapPoint === n ? "ring-2 ring-offset-1 ring-yellow-400 scale-110 z-10" : ""}`;
  const settingsPanel = (
    <div className="max-w-3xl mx-auto px-4 pb-6">
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={() => setPresetSettingsOpen((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <p className="text-xs font-semibold text-slate-700">설정 저장/불러오기</p>
          {presetSettingsOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
        </button>
        {presetSettingsOpen && (
          <div className="space-y-2 mt-3">
            <label className="text-xs text-slate-600 flex flex-col gap-1">
              <span>현재 페이지 제목</span>
              <input
                type="text"
                value={document.title}
                onChange={(e) => setDocument((d) => (d ? { ...d, title: e.target.value } : null))}
                onBlur={() => void saveDocumentTitle()}
                className="rounded border border-slate-300 px-2 py-1 text-sm"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="저장할 설정 이름"
                className="col-span-2 rounded border border-slate-300 px-2 py-1 text-sm"
              />
              <button
                type="button"
                onClick={saveCurrentAsPreset}
                className="rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm px-2"
              >
                저장
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={selectedPresetId}
                onChange={(e) => setSelectedPresetId(e.target.value)}
                className="col-span-2 rounded border border-slate-300 px-2 py-1 text-sm"
              >
                <option value="">불러올 설정 선택</option>
                {viewPresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void applyPreset()}
                disabled={!selectedPresetId}
                className="rounded bg-blue-50 hover:bg-blue-100 text-blue-700 text-sm px-2 disabled:opacity-50"
              >
                불러오기
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={!!selectedPresetId && selectedPresetId === defaultPresetId}
                disabled={!selectedPresetId}
                onChange={(e) => {
                  if (!selectedPresetId) return;
                  saveDefaultPresetId(e.target.checked ? selectedPresetId : "");
                }}
              />
              <span>선택 설정을 기본값으로 자동 적용</span>
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={deletePreset}
                disabled={!selectedPresetId}
                className="rounded border border-rose-200 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                선택 설정 삭제
              </button>
            </div>
            <p className="text-[11px] text-slate-500">저장된 설정은 같은 프로젝트의 다른 페이지에서도 공통으로 불러올 수 있습니다.</p>
          </div>
        )}
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
        {!isFirstPage ? (
          <div className="text-xs text-slate-600">
            <p className="font-semibold text-slate-700">본문 페이지</p>
            <p className="mt-1">파란 상단 띠/제목 띠/프레임 설정은 첫페이지 전용입니다.</p>
            <p className="mt-1 text-slate-500">본문 페이지 레이아웃은 이후 요청하시는 틀로 별도 적용하겠습니다.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="w-full flex items-center justify-between text-left"
            >
              <p className="text-xs font-semibold text-slate-700">첫페이지 출력 맵 기반 설정</p>
              {settingsOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
            </button>
            {settingsOpen && <div className="space-y-3 mt-3">
          <div className="rounded border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] text-slate-500 mb-2">미니 출력 맵 (번호와 입력 항목 매핑)</p>
            <div className="relative h-80 rounded border border-slate-400 bg-[#ececec] overflow-hidden">
              <div className="absolute left-0 right-0 top-0 h-[14px] bg-[#ececec]" />
              <div className="absolute left-0 right-0 top-[14px] h-[2px] bg-[#4f80bc]" />
              <div className="absolute left-0 right-0 top-[16px] h-11 bg-gradient-to-r from-[#c7daef] via-[#eef4fb] to-[#c7daef] border-b border-[#b5c0cf]" />
              <div className="absolute left-0 right-0 top-[60px] h-[18px] bg-[#2f64a3]" />
              <div className="absolute left-5 right-5 top-[102px] bottom-5 border border-slate-700" />

              <span className={`${mapPointClass(1)} left-2 top-1`}>1</span>
              <span className={`${mapPointClass(2)} right-2 top-[84px]`}>2</span>
              <span className={`${mapPointClass(3)} right-2 top-[120px]`}>3</span>
              <span className={`${mapPointClass(4)} left-[46%] top-[104px]`}>4</span>
              <span className={`${mapPointClass(5)} left-[6px] top-[47%]`}>5</span>
              <span className={`${mapPointClass(6)} right-[6px] top-[47%]`}>6</span>
              <span className={`${mapPointClass(7)} left-[41%] bottom-[16px]`}>7</span>
              <span className={`${mapPointClass(8, "indigo")} left-[50%] top-[86px]`}>8</span>
              <span className={`${mapPointClass(9, "indigo")} left-[2px] top-[58%]`}>9</span>
              <span className={`${mapPointClass(10, "indigo")} right-[2px] top-[58%]`}>10</span>
              <span className={`${mapPointClass(11, "indigo")} left-[52%] bottom-[2px]`}>11</span>
              <span className={`${mapPointClass(12)} right-2 top-[24px]`}>12</span>
              <span className={`${mapPointClass(13)} left-[10%] top-[14px]`}>13</span>
              <span className={`${mapPointClass(14)} left-[90%] top-[62px]`}>14</span>
              <span className="absolute left-[45%] top-[24px] rounded bg-white/80 text-[10px] px-1 py-0.5">제목</span>
              <span className="absolute left-2 top-[62px] rounded bg-white/80 text-[10px] px-1 py-0.5">팀명</span>
              <span className="absolute right-2 top-[62px] rounded bg-white/80 text-[10px] px-1 py-0.5">날짜</span>
            </div>
          </div>

          <div className="rounded border border-slate-200 bg-white p-3">
              <p className="text-[11px] text-slate-500 mb-2">맵 위치별 입력</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2"><span>제목</span><input className="rounded border border-slate-300 px-2 py-1 text-sm" value={document.title} onChange={(e) => setDocument((d) => (d ? { ...d, title: e.target.value } : null))} onBlur={() => void saveDocumentTitle()} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>팀명</span><input className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.teamName} onChange={(e) => setViewSettings((s) => ({ ...s, teamName: e.target.value }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>날짜</span><input className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.dateText} onChange={(e) => setViewSettings((s) => ({ ...s, dateText: e.target.value }))} /></label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex items-center gap-2 col-span-2">
                  <input
                    type="checkbox"
                    checked={viewSettings.showSummaryBadge}
                    onChange={(e) => setViewSettings((s) => ({ ...s, showSummaryBadge: e.target.checked }))}
                  />
                  <span>좌측 상단 요약 배지 표시</span>
                </label>
                <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2">
                  <span>요약 배지 텍스트</span>
                  <input
                    className="rounded border border-slate-300 px-2 py-1 text-sm"
                    value={viewSettings.summaryBadgeText}
                    onChange={(e) => setViewSettings((s) => ({ ...s, summaryBadgeText: e.target.value }))}
                  />
                </label>
                <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2">
                  <span>요약 배지 좌측 여백(px)</span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    className="rounded border border-slate-300 px-2 py-1 text-sm"
                    value={viewSettings.summaryBadgeLeft}
                    onChange={(e) => setViewSettings((s) => ({ ...s, summaryBadgeLeft: Number(e.target.value) }))}
                  />
                </label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>① 띠 위 여백(px)</span><input type="number" min={12} onFocus={() => setActiveMapPoint(1)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleBandTopMargin} onChange={(e) => setViewSettings((s) => ({ ...s, titleBandTopMargin: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑬ 제목 위 띠 두께(px)</span><input type="number" min={1} max={8} step={0.1} onFocus={() => setActiveMapPoint(13)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleTopLineHeight} onChange={(e) => setViewSettings((s) => ({ ...s, titleTopLineHeight: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑫ 제목 띠 높이(px)</span><input type="number" min={28} max={90} onFocus={() => setActiveMapPoint(12)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleBandHeight} onChange={(e) => setViewSettings((s) => ({ ...s, titleBandHeight: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑭ 제목 아래 띠 높이(px)</span><input type="number" min={10} max={36} step={0.5} onFocus={() => setActiveMapPoint(14)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleMetaBandHeight} onChange={(e) => setViewSettings((s) => ({ ...s, titleMetaBandHeight: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>② 제목 위 여백(px)</span><input type="number" min={1} onFocus={() => setActiveMapPoint(2)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleTopGap} onChange={(e) => setViewSettings((s) => ({ ...s, titleTopGap: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>③ 제목 아래 여백(px)</span><input type="number" min={1} onFocus={() => setActiveMapPoint(3)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleBottomGap} onChange={(e) => setViewSettings((s) => ({ ...s, titleBottomGap: Number(e.target.value) }))} /></label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2"><span>프레임 선 두께(px)</span><input type="number" min={0.05} max={2} step={0.01} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.frameBorderWidth} onChange={(e) => setViewSettings((s) => ({ ...s, frameBorderWidth: Number(e.target.value) }))} /></label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>④ 박스 상(px)</span><input type="number" min={14} onFocus={() => setActiveMapPoint(4)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.framePadTop} onChange={(e) => setViewSettings((s) => ({ ...s, framePadTop: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑤ 박스 좌(px)</span><input type="number" min={18} onFocus={() => setActiveMapPoint(5)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.framePadLeft} onChange={(e) => setViewSettings((s) => ({ ...s, framePadLeft: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑥ 박스 우(px)</span><input type="number" min={18} onFocus={() => setActiveMapPoint(6)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.framePadRight} onChange={(e) => setViewSettings((s) => ({ ...s, framePadRight: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑦ 박스 하(px)</span><input type="number" min={14} onFocus={() => setActiveMapPoint(7)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.framePadBottom} onChange={(e) => setViewSettings((s) => ({ ...s, framePadBottom: Number(e.target.value) }))} /></label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑧ 외곽 상(px)</span><input type="number" min={6} onFocus={() => setActiveMapPoint(8)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.outerPadTop} onChange={(e) => setViewSettings((s) => ({ ...s, outerPadTop: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑨ 외곽 좌(px)</span><input type="number" min={12} onFocus={() => setActiveMapPoint(9)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.outerPadLeft} onChange={(e) => setViewSettings((s) => ({ ...s, outerPadLeft: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑩ 외곽 우(px)</span><input type="number" min={12} onFocus={() => setActiveMapPoint(10)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.outerPadRight} onChange={(e) => setViewSettings((s) => ({ ...s, outerPadRight: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>⑪ 외곽 하(px)</span><input type="number" min={6} onFocus={() => setActiveMapPoint(11)} onBlur={() => setActiveMapPoint(null)} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.outerPadBottom} onChange={(e) => setViewSettings((s) => ({ ...s, outerPadBottom: Number(e.target.value) }))} /></label>
              </div>
            </div>

          <div className="rounded border border-slate-200 bg-white p-3">
              <p className="text-[11px] text-slate-500 mb-2">세부 수치(자간)</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>제목 자간(px)</span><input type="number" step={0.1} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.titleLetterSpacing} onChange={(e) => setViewSettings((s) => ({ ...s, titleLetterSpacing: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>팀명 자간(px)</span><input type="number" step={0.1} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.teamLetterSpacing} onChange={(e) => setViewSettings((s) => ({ ...s, teamLetterSpacing: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>날짜 자간(px)</span><input type="number" step={0.1} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.dateLetterSpacing} onChange={(e) => setViewSettings((s) => ({ ...s, dateLetterSpacing: Number(e.target.value) }))} /></label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>본문 자간(px)</span><input type="number" step={0.1} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.bodyLetterSpacing} onChange={(e) => setViewSettings((s) => ({ ...s, bodyLetterSpacing: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>본문 두께(Weight)</span><input type="number" step={10} min={350} max={500} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.bodyFontWeight} onChange={(e) => setViewSettings((s) => ({ ...s, bodyFontWeight: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>본문 줄간격</span><input type="number" step={0.1} min={1.1} max={2.4} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.bodyLineHeight} onChange={(e) => setViewSettings((s) => ({ ...s, bodyLineHeight: Number(e.target.value) }))} /></label>
                <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>소제목 자간(px)</span><input type="number" step={0.1} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.headingLetterSpacing} onChange={(e) => setViewSettings((s) => ({ ...s, headingLetterSpacing: Number(e.target.value) }))} /></label>
                <label className="text-xs text-slate-600 flex flex-col gap-1"><span>도식 자간(px)</span><input type="number" step={0.1} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.flowLetterSpacing} onChange={(e) => setViewSettings((s) => ({ ...s, flowLetterSpacing: Number(e.target.value) }))} /></label>
              </div>
            </div>
        </div>}
            {settingsOpen && titleSaving && <p className="mt-2 text-[11px] text-slate-400">제목 저장 중...</p>}
          </div>
        )}
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={() => setTableFlowSettingsOpen((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <p className="text-xs font-semibold text-slate-700">표/도식 여백 설정</p>
          {tableFlowSettingsOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
        </button>
        {tableFlowSettingsOpen && (
          <div className="grid grid-cols-2 gap-2 mt-3">
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>표 좌 여백(px)</span><input type="number" min={0} max={120} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.tableMarginLeft} onChange={(e) => setViewSettings((s) => ({ ...s, tableMarginLeft: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>표 우 여백(px)</span><input type="number" min={0} max={120} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.tableMarginRight} onChange={(e) => setViewSettings((s) => ({ ...s, tableMarginRight: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>표 헤더 높이(px)</span><input type="number" min={18} max={60} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.tableHeaderHeight} onChange={(e) => setViewSettings((s) => ({ ...s, tableHeaderHeight: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>표 행 높이(px)</span><input type="number" min={22} max={72} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.tableRowHeight} onChange={(e) => setViewSettings((s) => ({ ...s, tableRowHeight: Number(e.target.value) }))} /></label>
            <div className="col-span-2 border-t border-slate-200 mt-2 pt-2" />
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>도식 좌 여백(px)</span><input type="number" min={0} max={120} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.flowMarginLeft} onChange={(e) => setViewSettings((s) => ({ ...s, flowMarginLeft: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>도식 우 여백(px)</span><input type="number" min={0} max={120} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.flowMarginRight} onChange={(e) => setViewSettings((s) => ({ ...s, flowMarginRight: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>도식 간격(px)</span><input type="number" min={0} max={30} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.flowItemGap} onChange={(e) => setViewSettings((s) => ({ ...s, flowItemGap: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1"><span>도식 헤더 높이(px)</span><input type="number" min={14} max={60} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.flowHeaderHeight} onChange={(e) => setViewSettings((s) => ({ ...s, flowHeaderHeight: Number(e.target.value) }))} /></label>
            <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2"><span>도식 본문 높이(px)</span><input type="number" min={18} max={80} className="rounded border border-slate-300 px-2 py-1 text-sm" value={viewSettings.flowBodyHeight} onChange={(e) => setViewSettings((s) => ({ ...s, flowBodyHeight: Number(e.target.value) }))} /></label>
          </div>
        )}
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={() => setPageNumberSettingsOpen((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <p className="text-xs font-semibold text-slate-700">페이지 숫자 설정</p>
          {pageNumberSettingsOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
        </button>
        {pageNumberSettingsOpen && (
          <div className="grid grid-cols-2 gap-2 mt-3">
            <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2">
              <span>위 여백(px) — 즐겨찾기 페이지 전체 공통</span>
              <div className="flex gap-2 items-end">
                <input
                  type="number"
                  min={0}
                  max={80}
                  className="rounded border border-slate-300 px-2 py-1 text-sm flex-1"
                  value={viewSettings.pageNumberMarginTop}
                  onChange={(e) => setViewSettings((s) => ({ ...s, pageNumberMarginTop: Number(e.target.value) }))}
                />
                <button
                  type="button"
                  onClick={applyPageNumberMarginToProject}
                  className="rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm px-3 py-1.5 shrink-0"
                >
                  적용
                </button>
              </div>
            </label>
          </div>
        )}
      </div>
      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={() => setSectionHeaderCommonOpen((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <p className="text-xs font-semibold text-slate-700">본문 소제목 공통 설정</p>
          {sectionHeaderCommonOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
        </button>
        {sectionHeaderCommonOpen && (
          <div className="grid grid-cols-2 gap-2 mt-3">
            <label className="text-xs text-slate-600 flex flex-col gap-1">
              <span>배경 칸 높이(px)</span>
              <input
                type="number"
                min={20}
                max={60}
                className="rounded border border-slate-300 px-2 py-1 text-sm"
                value={viewSettings.sectionHeaderBandHeight}
                onChange={(e) => setViewSettings((s) => ({ ...s, sectionHeaderBandHeight: Number(e.target.value) }))}
              />
            </label>
            <label className="text-xs text-slate-600 flex flex-col gap-1">
              <span>하단 회색선 두께(px)</span>
              <input
                type="number"
                min={1}
                max={4}
                step={0.5}
                className="rounded border border-slate-300 px-2 py-1 text-sm"
                value={viewSettings.sectionHeaderBottomLineHeight}
                onChange={(e) =>
                  setViewSettings((s) => ({ ...s, sectionHeaderBottomLineHeight: Number(e.target.value) }))
                }
              />
            </label>
            <label className="text-xs text-slate-600 flex flex-col gap-1 col-span-2">
              <span>로마자 좌우여백(px)</span>
              <input
                type="number"
                min={0}
                max={20}
                className="rounded border border-slate-300 px-2 py-1 text-sm"
                value={viewSettings.sectionHeaderRomanPadX}
                onChange={(e) => setViewSettings((s) => ({ ...s, sectionHeaderRomanPadX: Number(e.target.value) }))}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen">
      <a ref={downloadAnchorRef} href="#" download aria-hidden className="hidden" />
      <aside className={`${sidebarCollapsed ? "w-0" : "w-64"} transition-all duration-200 border-r border-slate-200 bg-white flex flex-col overflow-hidden`}>
        <div className="p-4 border-b border-slate-200">
          <Link
            href={`/project/${id}`}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> 프로젝트
          </Link>
          <h2 className="mt-2 font-semibold text-slate-800 truncate" title={project.title}>
            {project.title}
          </h2>
          <div className="mt-2">
            <p className="text-[11px] text-slate-500 mb-1">용지 설정</p>
            <div className="relative inline-flex rounded-full border border-slate-300 bg-slate-100 p-0.5 text-xs">
              <span
                className={`absolute top-0.5 h-[22px] w-[48px] rounded-full bg-white shadow transition-all ${
                  paperPreset === "A4" ? "left-0.5" : "left-[50px]"
                }`}
              />
              <button
                type="button"
                className={`relative z-10 h-[22px] w-[48px] rounded-full ${paperPreset === "A4" ? "text-slate-800" : "text-slate-500"}`}
                onClick={() => {
                  setPaperPreset("A4");
                  localStorage.setItem(`paper-preset:${id}`, "A4");
                }}
              >
                A4
              </button>
              <button
                type="button"
                className={`relative z-10 h-[22px] w-[48px] rounded-full ${paperPreset === "A3" ? "text-slate-800" : "text-slate-500"}`}
                onClick={() => {
                  setPaperPreset("A3");
                  localStorage.setItem(`paper-preset:${id}`, "A3");
                }}
              >
                A3
              </button>
            </div>
          </div>
        </div>
        <div className="p-3 border-b border-slate-200 space-y-2">
          <p className="text-[11px] font-semibold text-slate-600">페이지 추가</p>
          <select
            value={pageTemplate}
            onChange={(e) => setPageTemplate(e.target.value as "summary" | "detail")}
            className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="summary">첫페이지 템플릿</option>
            <option value="detail">본문 페이지 템플릿</option>
          </select>
          <input
            type="text"
            value={newPageTitle}
            onChange={(e) => setNewPageTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void addPage()}
            placeholder="페이지 제목(선택)"
            className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
          />
          <button
            type="button"
            onClick={() => void addPage()}
            disabled={addingPage}
            className="w-full rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm py-1.5 flex items-center justify-center gap-1 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> {addingPage ? "추가 중..." : "템플릿 페이지 추가"}
          </button>
          {pageActionError && <p className="text-[11px] text-rose-600 break-words">{pageActionError}</p>}
        </div>
        <nav className="flex-1 overflow-auto p-2">
          {favoriteDocs.length > 0 && <p className="px-2 pb-1 text-[11px] font-semibold text-amber-600">즐겨찾기</p>}
          {favoriteDocs.map((doc) => (
            <div
              key={doc.id}
              draggable
              onDragStart={() => setDraggingDocId(doc.id)}
              onDragEnd={() => {
                setDraggingDocId(null);
                setDragOverDocId(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDocId(doc.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                void reorderWithinGroup("favorite", doc.id);
              }}
              className={`group rounded ${doc.id === docId ? "bg-slate-100" : "hover:bg-slate-50"} ${
                dragOverDocId === doc.id ? "ring-1 ring-blue-300" : ""
              }`}
            >
              <div className="flex items-center gap-1 px-2 py-1">
                <Link
                  href={`/project/${id}/doc/${doc.id}`}
                  className={`flex-1 min-w-0 flex items-center gap-2 rounded px-1 py-1 text-sm ${
                    doc.id === docId ? "text-slate-900 font-medium" : "text-slate-700"
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">{doc.title}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFavorite(doc.id)}
                  className="rounded p-1 text-amber-500 hover:bg-slate-200"
                  title="즐겨찾기"
                >
                  <Star className="w-3.5 h-3.5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={() => void duplicatePage(doc.id)}
                  className="opacity-0 group-hover:opacity-100 transition rounded p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200"
                  title="페이지 복제"
                  aria-label="페이지 복제"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="px-3 pb-2">
                <button
                  type="button"
                  onClick={() => addDescription(doc.id)}
                  className="rounded px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                  설명추가
                </button>
                <select
                  value={resolvePageType(doc)}
                  onChange={(e) => void changePageType(doc.id, e.target.value as "summary" | "detail")}
                  disabled={changingTypeId === doc.id}
                  className="ml-1 rounded px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-600 border border-slate-200"
                >
                  <option value="summary">첫페이지</option>
                  <option value="detail">본문</option>
                </select>
                {duplicatingId === doc.id && <span className="ml-1 text-[10px] text-slate-400">복제 중...</span>}
                {changingTypeId === doc.id && <span className="ml-1 text-[10px] text-slate-400">유형 변경 중...</span>}
                {docDescriptions[doc.id] && (
                  <p className="mt-1 text-[11px] text-slate-500 break-words">{docDescriptions[doc.id]}</p>
                )}
              </div>
            </div>
          ))}
          {normalDocs.length > 0 && <p className="px-2 py-1 text-[11px] font-semibold text-slate-500">일반 목록</p>}
          {normalDocs.map((doc) => (
            <div
              key={doc.id}
              draggable
              onDragStart={() => setDraggingDocId(doc.id)}
              onDragEnd={() => {
                setDraggingDocId(null);
                setDragOverDocId(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDocId(doc.id);
              }}
              onDrop={(e) => {
                e.preventDefault();
                void reorderWithinGroup("normal", doc.id);
              }}
              className={`group rounded ${doc.id === docId ? "bg-slate-100" : "hover:bg-slate-50"} ${
                dragOverDocId === doc.id ? "ring-1 ring-blue-300" : ""
              }`}
            >
              <div className="flex items-center gap-1 px-2 py-1">
                <Link
                  href={`/project/${id}/doc/${doc.id}`}
                  className={`flex-1 min-w-0 flex items-center gap-2 rounded px-1 py-1 text-sm ${
                    doc.id === docId ? "text-slate-900 font-medium" : "text-slate-700"
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">{doc.title}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFavorite(doc.id)}
                  className="rounded p-1 text-slate-400 hover:text-amber-500 hover:bg-slate-200"
                  title="즐겨찾기"
                >
                  <Star className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void duplicatePage(doc.id)}
                  className="opacity-0 group-hover:opacity-100 transition rounded p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200"
                  title="페이지 복제"
                  aria-label="페이지 복제"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="px-3 pb-2">
                <button
                  type="button"
                  onClick={() => addDescription(doc.id)}
                  className="rounded px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                  설명추가
                </button>
                <select
                  value={resolvePageType(doc)}
                  onChange={(e) => void changePageType(doc.id, e.target.value as "summary" | "detail")}
                  disabled={changingTypeId === doc.id}
                  className="ml-1 rounded px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-600 border border-slate-200"
                >
                  <option value="summary">첫페이지</option>
                  <option value="detail">본문</option>
                </select>
                {duplicatingId === doc.id && <span className="ml-1 text-[10px] text-slate-400">복제 중...</span>}
                {changingTypeId === doc.id && <span className="ml-1 text-[10px] text-slate-400">유형 변경 중...</span>}
                {docDescriptions[doc.id] && (
                  <p className="mt-1 text-[11px] text-slate-500 break-words">{docDescriptions[doc.id]}</p>
                )}
              </div>
            </div>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-auto bg-slate-50 flex">
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-center justify-between gap-2 py-2 px-4 border-b border-slate-200 bg-white shrink-0">
            <div className="flex rounded-lg border border-slate-200 p-0.5 bg-slate-100">
              <button
                type="button"
                onClick={() => setSidebarCollapsed((v) => !v)}
                className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:text-slate-800"
                title={sidebarCollapsed ? "왼쪽 패널 펼치기" : "왼쪽 패널 접기"}
              >
                {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("output")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${viewMode === "output" ? "bg-white text-slate-800 shadow" : "text-slate-600 hover:text-slate-800"}`}
              >
                <Layout className="w-4 h-4" /> 출력 보기
              </button>
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${viewMode === "edit" ? "bg-white text-slate-800 shadow" : "text-slate-600 hover:text-slate-800"}`}
              >
                <Pencil className="w-4 h-4" /> 편집
              </button>
              <button
                type="button"
                onClick={() => setSplitView((v) => !v)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${splitView ? "bg-white text-slate-800 shadow" : "text-slate-600 hover:text-slate-800"}`}
              >
                동시보기
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={printOutput}
                className="flex items-center gap-1.5 rounded px-3 py-1.5 text-sm bg-slate-100 text-slate-600 hover:bg-slate-200"
                title="A4 가로 인쇄"
              >
                <Printer className="w-4 h-4" /> 출력
              </button>
              {favoriteDocs.length > 0 && (
                <div className="relative group">
                  <button
                    type="button"
                    onClick={() => setFavoritesExportOpen((v) => !v)}
                    disabled={exportingFavorites}
                    className="flex items-center gap-1.5 rounded px-3 py-1.5 text-sm bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 disabled:opacity-50"
                    title="즐겨찾기 페이지만 출력 보기 형식으로 내보내기"
                  >
                    <Download className="w-4 h-4" /> 즐겨찾기 내보내기
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  {favoritesExportOpen && (
                    <>
                      <div className="fixed inset-0 z-10" aria-hidden onClick={() => setFavoritesExportOpen(false)} />
                      <div className="absolute right-0 top-full mt-1 w-56 rounded border border-slate-200 bg-white shadow-lg py-1 z-20">
                        <button
                          type="button"
                          onClick={() => void exportFavorites("html")}
                          className="block w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                        >
                          HTML (출력 보기 형식)
                        </button>
                        <button
                          type="button"
                          onClick={() => void exportFavorites("docx")}
                          className="block w-full text-left px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                          title="워드(.docx) 형식으로 저장됩니다."
                        >
                          워드 문서 (.docx)
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <ExportImport
                documentId={docId}
                documentTitle={document.title}
                onImported={async () => {
                  const res = await fetch(`/api/documents/${docId}`);
                  const doc = await res.json();
                  if (doc?.blocks) {
                    setDocument((d) => (d ? { ...d, blocks: doc.blocks, title: doc.title ?? d.title } : null));
                    applyMetaFromDocument(doc as DocumentFull);
                  }
                  setEditorKey((k) => k + 1);
                }}
              />
              <VersionHistory
                documentId={docId}
                onRestored={async () => {
                  const res = await fetch(`/api/documents/${docId}`);
                  const doc = await res.json();
                  if (doc?.blocks) {
                    setDocument((d) => (d ? { ...d, blocks: doc.blocks } : null));
                    applyMetaFromDocument(doc as DocumentFull);
                  }
                  setEditorKey((k) => k + 1);
                }}
              />
              <button
                type="button"
                onClick={() => { setCommentsOpen((o) => !o); setCommentBlockId(null); }}
                className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-sm ${commentsOpen ? "bg-slate-200 text-slate-800" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
              >
                <MessageSquare className="w-4 h-4" /> 코멘트
              </button>
            </div>
          </div>
          {splitView ? (
            <div className="flex-1 min-h-0 flex">
              <div style={{ width: `${splitRatio}%` }} className="min-w-0 overflow-auto bg-white border-r border-slate-200">
                <div ref={visiblePrintRef}>
                  <SummaryOutputView
                    title={document.title}
                    blocks={structuredBlocks}
                    settings={viewSettings}
                    selectedBlockId={selectedBlockId}
                    pageType={isFirstPage ? "first" : "body"}
                    pageNumber={currentPageNumber}
                  />
                </div>
              </div>
              <div
                className="w-1.5 cursor-col-resize bg-slate-200 hover:bg-blue-300 active:bg-blue-400 shrink-0"
                onMouseDown={() => setResizing(true)}
                title="드래그로 화면 비율 조정"
              />
              <div style={{ width: `${100 - splitRatio}%` }} className="min-w-0 overflow-auto">
                {settingsPanel}
                <BlockEditor
                  key={editorKey}
                  projectId={id}
                  documentId={docId}
                  title={document.title}
                  initialBlocks={structuredBlocks}
                  onTitleChange={(title) => setDocument((d) => (d ? { ...d, title } : null))}
                  onBlocksChange={(nextBlocks) =>
                    setDocument((d) => (d ? { ...d, blocks: [...nextBlocks, ...d.blocks.filter((b) => b.type === "meta")] } : null))
                  }
                  onOpenComment={(blockId) => { setCommentBlockId(blockId); setCommentsOpen(true); }}
                  selectedBlockId={selectedBlockId}
                  onSelectBlock={setSelectedBlockId}
                />
              </div>
            </div>
          ) : viewMode === "output" ? (
            <div className="flex-1 overflow-auto bg-white">
              <div ref={visiblePrintRef}>
                <SummaryOutputView
                  title={document.title}
                  blocks={structuredBlocks}
                  settings={viewSettings}
                  selectedBlockId={selectedBlockId}
                  pageType={isFirstPage ? "first" : "body"}
                  pageNumber={currentPageNumber}
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-auto">
              {settingsPanel}
              <BlockEditor
                key={editorKey}
                projectId={id}
                documentId={docId}
                title={document.title}
                initialBlocks={structuredBlocks}
                onTitleChange={(title) => setDocument((d) => (d ? { ...d, title } : null))}
                onBlocksChange={(nextBlocks) =>
                  setDocument((d) => (d ? { ...d, blocks: [...nextBlocks, ...d.blocks.filter((b) => b.type === "meta")] } : null))
                }
                onOpenComment={(blockId) => { setCommentBlockId(blockId); setCommentsOpen(true); }}
                selectedBlockId={selectedBlockId}
                onSelectBlock={setSelectedBlockId}
              />
            </div>
          )}
        </div>
        {commentsOpen && (
          <CommentsPanel
            documentId={docId}
            selectedBlockId={commentBlockId}
            onClose={() => setCommentsOpen(false)}
          />
        )}
        <div className="hidden" aria-hidden>
          <div ref={printAreaRef}>
            <SummaryOutputView
              title={document.title}
              blocks={structuredBlocks}
              settings={viewSettings}
              selectedBlockId={null}
              pageType={isFirstPage ? "first" : "body"}
              pageNumber={currentPageNumber}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
