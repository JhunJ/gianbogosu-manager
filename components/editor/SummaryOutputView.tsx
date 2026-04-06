"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Block } from "./BlockEditor";
import { normalizeSpacingAfterSymbols } from "@/lib/text/normalize-spacing";
import { applyKoreanPreviewFormatting } from "@/lib/text/preview-typography";
import { TABLE_IMAGE_DEFAULT_VIEW_H, parseTableCell } from "@/lib/table/table-cells";
import { FLOW_PREVIEW_EMPHASIS_BLUE } from "@/lib/flowchart/flow-brand";
import { FLOW_SUB_IMAGE_VIEW_H, parseFlowSubImage } from "@/lib/flowchart/flow-sub-image";

type BlockContent =
  | { roman?: string; subtitle?: string }
  | { text?: string }
  | { rows?: unknown[][] }
  | { nodes?: unknown; edges?: unknown }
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
  title: string;
  blocks: Block[];
  settings?: SummaryViewSettings;
  selectedBlockId?: string | null;
  pageType?: "first" | "body";
  pageNumber?: number | null;
};

export type SummaryViewSettings = {
  teamName: string;
  dateText: string;
  showSummaryBadge: boolean;
  summaryBadgeText: string;
  summaryBadgeLeft: number;
  pageNumberMarginTop: number;
  bodyFontWeight: number;
  titleLetterSpacing: number;
  teamLetterSpacing: number;
  dateLetterSpacing: number;
  bodyLetterSpacing: number;
  bodyLineHeight: number;
  headingLetterSpacing: number;
  flowLetterSpacing: number;
  flowMarginLeft: number;
  flowMarginRight: number;
  flowItemGap: number;
  flowHeaderHeight: number;
  flowBodyHeight: number;
  tableMarginLeft: number;
  tableMarginRight: number;
  tableHeaderHeight: number;
  tableRowHeight: number;
  sectionHeaderBandHeight: number;
  sectionHeaderBottomLineHeight: number;
  sectionHeaderRomanPadX: number;
  titleBandTopMargin: number;
  titleTopLineHeight: number;
  titleBandHeight: number;
  titleMetaBandHeight: number;
  titleTopGap: number;
  titleBottomGap: number;
  frameBorderWidth: number;
  framePadTop: number;
  framePadRight: number;
  framePadBottom: number;
  framePadLeft: number;
  outerPadTop: number;
  outerPadRight: number;
  outerPadBottom: number;
  outerPadLeft: number;
};

const DEFAULT_SETTINGS: SummaryViewSettings = {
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

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function resolveDisplayTitle(title: string): string {
  const cleaned = (title || "").trim();
  if (cleaned) return cleaned;
  return "제목";
}

type StyledPart = { text: string; bold: boolean; bluebold: boolean; underline: boolean };

function stripFormatMarkers(text: string): string {
  return text.replace(/\*\*/g, "").replace(/%%/g, "").replace(/__/g, "");
}

function splitStyledText(text: string): StyledPart[] {
  const parts: StyledPart[] = [];
  let buffer = "";
  let bold = false;
  let bluebold = false;
  let underline = false;
  let i = 0;
  const pushBuffer = () => {
    if (!buffer) return;
    parts.push({ text: stripFormatMarkers(buffer), bold, bluebold, underline });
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

function splitParenParts(text: string): { str: string; inParen: boolean }[] {
  const re = /(\([^)]*\)|（[^）]*）)/g;
  const out: { str: string; inParen: boolean }[] = [];
  let last = 0;
  for (const m of Array.from(text.matchAll(re))) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ str: text.slice(last, idx), inParen: false });
    out.push({ str: m[0], inParen: true });
    last = idx + m[0].length;
  }
  if (last < text.length) out.push({ str: text.slice(last), inParen: false });
  if (out.length === 0) out.push({ str: text, inParen: false });
  return out;
}

/** ※(당구장) 뒤에는 반드시 공백 한 칸 */
function ensureBilliardSpace(text: string): string {
  return normalizeSpacingAfterSymbols(text);
}

/** 괄호 안 텍스트는 9pt, 나머지 11pt. 기본 11pt. */
function TextWithParentheses({ text }: { text: string }) {
  const normalized = ensureBilliardSpace(applyKoreanPreviewFormatting(text));
  const styled = splitStyledText(normalized);
  const isBilliardLine = normalized.trimStart().startsWith("※");
  const bodyFontSize = isBilliardLine ? "9pt" : "11pt";
  const parenFontSize = isBilliardLine ? "7pt" : "9pt";
  return (
    <span className={`summary-body-text ${isBilliardLine ? "summary-billiard-line" : ""}`} style={{ fontSize: bodyFontSize }}>
      {styled.map((seg, si) => {
        const parts = splitParenParts(seg.text);
        return parts.map((p, pi) => {
          const cls = [
            seg.bold ? "summary-strong" : "",
            seg.bluebold ? "summary-blue-strong" : "",
            seg.underline ? "summary-black-underline" : "",
          ]
            .filter(Boolean)
            .join(" ");
          if (p.inParen) {
            return (
              <span
                key={`${si}-${pi}`}
                className={`summary-paren ${cls}`}
                style={{ fontSize: parenFontSize, lineHeight: 1.1, display: "inline" }}
              >
                {p.str}
              </span>
            );
          }
          return (
            <span key={`${si}-${pi}`} className={cls}>
              {p.str}
            </span>
          );
        });
      })}
    </span>
  );
}

function TitleWithParentheses({ text }: { text: string }) {
  const normalized = applyKoreanPreviewFormatting(text);
  const parts = splitParenParts(normalized);
  return (
    <>
      {parts.map((p, i) =>
        p.inParen ? (
          <span key={i} className="summary-title-paren">{p.str}</span>
        ) : (
          <span key={i}>{p.str}</span>
        )
      )}
    </>
  );
}

function SectionHeaderWithParentheses({ text }: { text: string }) {
  const normalized = applyKoreanPreviewFormatting(text);
  const parts = splitParenParts(normalized);
  return (
    <>
      {parts.map((p, i) =>
        p.inParen ? (
          <span key={i} className="summary-section-subtitle-paren">{p.str}</span>
        ) : (
          <span key={i}>{p.str}</span>
        )
      )}
    </>
  );
}

/** 개발단계 플로우: 이미지 규격 (박스 상단 연한 파란선, 검은 테두리, 2줄 텍스트, 화살표) */
const FLOW_LABELS: { line1: string; line2: string }[] = [
  { line1: "자체 PoC", line2: "건축BIM팀 개발" },
  { line1: "적응성 평가", line2: "현장 실증" },
  { line1: "본개발", line2: "디지털전략/개발팀 협업" },
  { line1: "본부 배포", line2: "본사/현장 배포" },
];

function FlowchartOutput({ content }: { content: { nodes?: unknown[]; edges?: unknown[] } | null }) {
  const nodes = content?.nodes as
    | {
        id: string;
        position?: { x?: number };
        data?: { label?: string; sublabel?: string; subImage?: unknown; emphasized?: unknown };
      }[]
    | undefined;
  const ordered = nodes?.length
    ? [...nodes].sort((a, b) => (a.position?.x ?? 0) - (b.position?.x ?? 0))
    : [];
  const useStandard = ordered.length === 0;
  type FlowchartLb = {
    line1: string;
    line2: string;
    subImage?: ReturnType<typeof parseFlowSubImage>;
    emphasized?: boolean;
  };
  const labels: FlowchartLb[] = useStandard
    ? FLOW_LABELS.map((lb) => ({ line1: lb.line1, line2: lb.line2 }))
    : ordered.map((n, i) => ({
        line1: (n.data?.label as string) ?? FLOW_LABELS[i]?.line1 ?? "",
        line2: (n.data?.sublabel as string) ?? FLOW_LABELS[i]?.line2 ?? "",
        subImage: parseFlowSubImage(n.data?.subImage),
        emphasized: n.data?.emphasized === true,
      }));
  const gridCols = labels
    .map((_, i) => (i < labels.length - 1 ? "minmax(0,1fr) 12px" : "minmax(0,1fr)"))
    .join(" ");

  return (
    <div className="summary-flow-row" style={{ gridTemplateColumns: gridCols }}>
      {labels.flatMap((lb, i) => {
        const viewH = lb.subImage?.viewH ?? FLOW_SUB_IMAGE_VIEW_H;
        const box = (
          <div
            key={`box-${i}`}
            className={`summary-flow-box${lb.emphasized ? " summary-flow-box--emphasized" : ""}`}
          >
            <div className="summary-flow-box-top">
              <span className="summary-flow-top-left">{lb.line1}</span>
            </div>
            <div className="summary-flow-box-sub">
              {lb.subImage?.src ? (
                <div className="summary-flow-subimg-media" style={{ height: viewH }}>
                  <div className="summary-flow-subimg-shell" style={{ height: viewH }}>
                    <div className="summary-flow-subimg-frame">
                      <img
                        src={lb.subImage.src}
                        alt=""
                        className="summary-flow-subimg"
                        style={{
                          transform: `translate(-50%, -50%) translate(${lb.subImage.panX}px, ${lb.subImage.panY}px) scale(${lb.subImage.scale})`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ) : null}
              {lb.line2 ? (
                <div
                  className={`summary-flow-sub-text${lb.subImage?.src ? " summary-flow-sub-text--below-img" : ""}`}
                >
                  <TextWithParentheses text={lb.line2} />
                </div>
              ) : null}
              {!lb.line2 && !lb.subImage?.src ? <span className="summary-flow-sub-text">{"\u00a0"}</span> : null}
            </div>
          </div>
        );
        const arrow =
          i < labels.length - 1 ? (
            <div key={`arrow-${i}`} className="summary-flow-arrow" aria-hidden>
              ▶
            </div>
          ) : null;
        return arrow ? [box, arrow] : [box];
      })}
    </div>
  );
}

function renderBlockContent(
  block: Block,
  headingNo?: number,
  sectionHeaderSettings?: Pick<
    SummaryViewSettings,
    "sectionHeaderBandHeight" | "sectionHeaderBottomLineHeight" | "sectionHeaderRomanPadX"
  >,
): React.ReactNode {
  const content = (block.content || {}) as BlockContent;

  if (block.type === "heading") {
    const rawText = "text" in content ? String(content.text ?? "") : "";
    const text = rawText.replace(/^\s*\d+[\.\)]\s*/, "").trim();
    const formatted = applyKoreanPreviewFormatting(text);
    const numbered = `${headingNo ?? 1}. ${formatted}`;
    return (
      <h2 className="summary-heading">
        <TextWithParentheses text={numbered} />
      </h2>
    );
  }

  if (block.type === "section-header") {
    const roman = "roman" in content ? String(content.roman ?? "").trim() : "";
    const subtitle = "subtitle" in content ? String(content.subtitle ?? "").trim() : "";
    const bandHeight = sectionHeaderSettings?.sectionHeaderBandHeight ?? 26;
    const bottomLineHeight = sectionHeaderSettings?.sectionHeaderBottomLineHeight ?? 1;
    const romanPadX = sectionHeaderSettings?.sectionHeaderRomanPadX ?? 0;
    return (
      <div className="summary-section-header-wrap">
        <div className="summary-section-header-band" style={{ minHeight: `${bandHeight}px` }}>
          <span
            className="summary-section-roman-box"
            style={{ minHeight: `${bandHeight}px`, paddingLeft: `${romanPadX}px`, paddingRight: `${romanPadX}px` }}
          >
            {roman || "I"}
          </span>
          <span className="summary-section-subtitle">
            <SectionHeaderWithParentheses text={subtitle || "소제목"} />
          </span>
        </div>
        <div className="summary-section-bottom-line" style={{ height: `${bottomLineHeight}px` }} />
      </div>
    );
  }

  if (block.type === "paragraph") {
    const text = "text" in content ? String(content.text ?? "") : "";
    return (
      <p className="summary-para">
        <TextWithParentheses text={text} />
      </p>
    );
  }

  if (block.type === "list") {
    const raw = "text" in content && typeof content.text === "string" ? content.text : "";
    const items = raw ? raw.split("\n").filter(Boolean) : [];
    return (
      <ul className="summary-list">
        {items.map((item, i) => (
          <li key={i} className="summary-list-item">
            <TextWithParentheses text={item} />
          </li>
        ))}
      </ul>
    );
  }

  if (block.type === "table") {
    const rows = "rows" in content && Array.isArray(content.rows) ? content.rows : [];
    return (
      <div className="summary-table-wrap">
        <table className="summary-table">
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                {Array.isArray(row) &&
                  row.map((raw, ci) => {
                    const cell = parseTableCell(raw);
                    const im = cell.image;
                    return (
                      <td
                        key={ci}
                        className={`summary-table-cell summary-table-cell--clip ${ri === 0 ? "summary-table-cell-head" : ""}`}
                      >
                        {cell.text ? (
                          <div className={ri === 0 ? "summary-table-cell-head-text" : ""}>
                            <TextWithParentheses text={cell.text} />
                          </div>
                        ) : null}
                        {im?.src ? (
                          <div
                            className={`summary-table-cell-img-stack${im.showTitleBand ? " summary-table-cell-img-stack--titled" : ""}`}
                          >
                            {im.showTitleBand ? (
                              <div className="summary-table-cell-img-title">{im.title || "\u00a0"}</div>
                            ) : null}
                            <div
                              className="summary-table-cell-media"
                              style={{ minHeight: im.viewH ?? TABLE_IMAGE_DEFAULT_VIEW_H }}
                            >
                              <div
                                className="summary-table-cell-img-shell"
                                style={{
                                  height: im.viewH ?? TABLE_IMAGE_DEFAULT_VIEW_H,
                                  boxSizing: "border-box",
                                }}
                              >
                                <div className="summary-table-cell-img-frame summary-table-cell-img-frame--fill">
                                  <img
                                    src={im.src}
                                    alt=""
                                    className="summary-table-cell-img"
                                    style={{
                                      transform: `translate(-50%, -50%) translate(${im.panX}px, ${im.panY}px) scale(${im.scale})`,
                                    }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : null}
                      </td>
                    );
                  })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.type === "flowchart") {
    const hasFlow =
      "nodes" in content && "edges" in content && Array.isArray(content.nodes) && Array.isArray(content.edges);
    const flowValue = hasFlow
      ? ({ nodes: content.nodes, edges: content.edges } as { nodes: unknown[]; edges: unknown[] })
      : null;
    return (
      <div className="summary-flow-container">
        <FlowchartOutput content={flowValue} />
      </div>
    );
  }

  if (block.type === "image") {
    const src = "src" in content ? String(content.src ?? "") : "";
    const caption = "caption" in content ? String(content.caption ?? "") : "";
    const widthPercent =
      "widthPercent" in content && typeof content.widthPercent === "number" ? clamp(content.widthPercent, 20, 100) : 100;
    const marginTop =
      "marginTop" in content && typeof content.marginTop === "number" ? clamp(content.marginTop, 0, 120) : 8;
    const marginBottom =
      "marginBottom" in content && typeof content.marginBottom === "number" ? clamp(content.marginBottom, 0, 120) : 8;
    const marginLeft =
      "marginLeft" in content && typeof content.marginLeft === "number" ? clamp(content.marginLeft, 0, 120) : 0;
    const marginRight =
      "marginRight" in content && typeof content.marginRight === "number" ? clamp(content.marginRight, 0, 120) : 0;

    return (
      <figure
        className="summary-image-wrap"
        style={{
          marginTop: `${marginTop}px`,
          marginBottom: `${marginBottom}px`,
          marginLeft: `${marginLeft}px`,
          marginRight: `${marginRight}px`,
        }}
      >
        {src ? (
          <img
            src={src}
            alt={caption || "본문 이미지"}
            className="summary-image"
            style={{ width: `${widthPercent}%` }}
          />
        ) : (
          <div className="summary-image-empty" style={{ width: `${widthPercent}%` }}>
            이미지 없음
          </div>
        )}
        {caption && (
          <figcaption className="summary-image-caption">
            <TextWithParentheses text={caption} />
          </figcaption>
        )}
      </figure>
    );
  }

  return null;
}

export function SummaryOutputView({ title, blocks, settings, selectedBlockId, pageType = "first", pageNumber = null }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [contentScale, setContentScale] = useState(1);

  const recalcScale = useCallback(() => {
    const host = hostRef.current;
    const content = contentRef.current;
    if (!host || !content) return;

    // Measure in natural size first, then apply a fitting scale.
    content.style.transform = "scale(1)";
    content.style.width = "100%";

    const cs = window.getComputedStyle(host);
    const padTop = parseFloat(cs.paddingTop || "0") || 0;
    const padBottom = parseFloat(cs.paddingBottom || "0") || 0;
    const available = Math.max(0, host.clientHeight - padTop - padBottom - 2);
    const needed = content.scrollHeight + 2;
    if (!available || !needed) {
      setContentScale(1);
      return;
    }
    const raw = Math.min(1, (available / needed) * 0.995);
    const next = raw < 0.999 ? Math.max(0.5, raw) : 1;
    setContentScale((prev) => (Math.abs(prev - next) < 0.005 ? prev : next));
  }, []);

  const merged = { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
  const safe = {
    ...merged,
    summaryBadgeLeft: clamp(Number(merged.summaryBadgeLeft), 0, 120),
    pageNumberMarginTop: clamp(Number(merged.pageNumberMarginTop), 0, 80),
    titleLetterSpacing: clamp(Number(merged.titleLetterSpacing), -1, 5),
    teamLetterSpacing: clamp(Number(merged.teamLetterSpacing), -1, 5),
    dateLetterSpacing: clamp(Number(merged.dateLetterSpacing), -1, 5),
    bodyLetterSpacing: clamp(Number(merged.bodyLetterSpacing), -1, 5),
    bodyLineHeight: clamp(Number(merged.bodyLineHeight), 1.1, 2.4),
    bodyFontWeight: clamp(Number(merged.bodyFontWeight), 350, 500),
    headingLetterSpacing: clamp(Number(merged.headingLetterSpacing), -1, 5),
    flowLetterSpacing: clamp(Number(merged.flowLetterSpacing), -1, 5),
    flowMarginLeft: clamp(Number(merged.flowMarginLeft), 0, 120),
    flowMarginRight: clamp(Number(merged.flowMarginRight), 0, 120),
    flowItemGap: clamp(Number(merged.flowItemGap), 0, 30),
    flowHeaderHeight: clamp(Number(merged.flowHeaderHeight), 14, 60),
    flowBodyHeight: clamp(Number(merged.flowBodyHeight), 18, 80),
    tableMarginLeft: clamp(Number(merged.tableMarginLeft), 0, 120),
    tableMarginRight: clamp(Number(merged.tableMarginRight), 0, 120),
    tableHeaderHeight: clamp(Number(merged.tableHeaderHeight), 18, 60),
    tableRowHeight: clamp(Number(merged.tableRowHeight), 22, 72),
    sectionHeaderBandHeight: clamp(Number(merged.sectionHeaderBandHeight), 20, 60),
    sectionHeaderBottomLineHeight: clamp(Number(merged.sectionHeaderBottomLineHeight), 1, 4),
    sectionHeaderRomanPadX: clamp(Number(merged.sectionHeaderRomanPadX), 0, 20),
    titleBandTopMargin: clamp(Number(merged.titleBandTopMargin), 12, 40),
    titleTopLineHeight: clamp(Number(merged.titleTopLineHeight), 1, 8),
    titleBandHeight: clamp(Number(merged.titleBandHeight), 28, 90),
    titleMetaBandHeight: clamp(Number(merged.titleMetaBandHeight), 10, 36),
    titleTopGap: clamp(Number(merged.titleTopGap), 1, 24),
    titleBottomGap: clamp(Number(merged.titleBottomGap), 1, 24),
    frameBorderWidth: clamp(Number(merged.frameBorderWidth), 0.05, 2),
    framePadTop: clamp(Number(merged.framePadTop), 14, 80),
    framePadRight: clamp(Number(merged.framePadRight), 18, 100),
    framePadBottom: clamp(Number(merged.framePadBottom), 14, 80),
    framePadLeft: clamp(Number(merged.framePadLeft), 18, 100),
    outerPadTop: clamp(Number(merged.outerPadTop), 6, 80),
    outerPadRight: clamp(Number(merged.outerPadRight), 12, 120),
    outerPadBottom: clamp(Number(merged.outerPadBottom), 6, 80),
    outerPadLeft: clamp(Number(merged.outerPadLeft), 12, 120),
  };
  const displayTitle = resolveDisplayTitle(title);
  const normalizedBlocks = blocks
    .filter((b) => b.type !== "freeform")
    .sort((a, b) => a.order - b.order)
    .filter((b, idx) => {
      if (b.type !== "heading") return true;
      const text = ((b.content as { text?: string })?.text ?? "").trim();
      if (idx === 0 && text === displayTitle) return false;
      return true;
    });

  useEffect(() => {
    const raf = requestAnimationFrame(recalcScale);
    return () => cancelAnimationFrame(raf);
  }, [recalcScale, blocks, title, settings, pageType]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const ro = new ResizeObserver(() => recalcScale());
    ro.observe(host);
    return () => ro.disconnect();
  }, [recalcScale]);

  return (
    <div
      className="summary-page-wrap"
      style={{
        padding: "16px 0",
        minHeight: "100%",
        background: "#ffffff",
        ["--summary-title-letter-spacing" as string]: `${safe.titleLetterSpacing}px`,
        ["--summary-team-letter-spacing" as string]: `${safe.teamLetterSpacing}px`,
        ["--summary-date-letter-spacing" as string]: `${safe.dateLetterSpacing}px`,
        ["--summary-body-letter-spacing" as string]: `${safe.bodyLetterSpacing}px`,
        ["--summary-body-line-height" as string]: String(safe.bodyLineHeight),
        ["--summary-body-font-weight" as string]: String(safe.bodyFontWeight),
        ["--summary-heading-letter-spacing" as string]: `${safe.headingLetterSpacing}px`,
        ["--summary-flow-letter-spacing" as string]: `${safe.flowLetterSpacing}px`,
        ["--summary-flow-margin-left" as string]: `${safe.flowMarginLeft}px`,
        ["--summary-flow-margin-right" as string]: `${safe.flowMarginRight}px`,
        ["--summary-flow-item-gap" as string]: `${safe.flowItemGap}px`,
        ["--summary-flow-header-height" as string]: `${safe.flowHeaderHeight}px`,
        ["--summary-flow-body-height" as string]: `${safe.flowBodyHeight}px`,
        ["--summary-table-margin-left" as string]: `${safe.tableMarginLeft}px`,
        ["--summary-table-margin-right" as string]: `${safe.tableMarginRight}px`,
        ["--summary-table-header-height" as string]: `${safe.tableHeaderHeight}px`,
        ["--summary-table-row-height" as string]: `${safe.tableRowHeight}px`,
        ["--summary-title-band-top-margin" as string]: `${safe.titleBandTopMargin}px`,
        ["--summary-title-top-line-height" as string]: `${safe.titleTopLineHeight}px`,
        ["--summary-title-band-height" as string]: `${safe.titleBandHeight}px`,
        ["--summary-title-meta-band-height" as string]: `${safe.titleMetaBandHeight}px`,
        ["--summary-title-top-gap" as string]: `${safe.titleTopGap}px`,
        ["--summary-title-bottom-gap" as string]: `${safe.titleBottomGap}px`,
        ["--summary-frame-border-width" as string]: `${safe.frameBorderWidth}px`,
        ["--summary-frame-pad-top" as string]: `${safe.framePadTop}px`,
        ["--summary-frame-pad-right" as string]: `${safe.framePadRight}px`,
        ["--summary-frame-pad-bottom" as string]: `${safe.framePadBottom}px`,
        ["--summary-frame-pad-left" as string]: `${safe.framePadLeft}px`,
        ["--summary-outer-pad-top" as string]: `${safe.outerPadTop}px`,
        ["--summary-outer-pad-right" as string]: `${safe.outerPadRight}px`,
        ["--summary-outer-pad-bottom" as string]: `${safe.outerPadBottom}px`,
        ["--summary-outer-pad-left" as string]: `${safe.outerPadLeft}px`,
        ["--summary-flow-emphasis-blue" as string]: FLOW_PREVIEW_EMPHASIS_BLUE,
      }}
    >
      <style>{`
        .summary-page-wrap { font-family: "Malgun Gothic", "맑은 고딕", sans-serif; }
        .summary-a4 {
          width: 285mm;
          height: 198mm;
          aspect-ratio: 285 / 198;
          max-width: 100%;
          margin: 0 auto;
          background: #ffffff;
          border: none;
          box-sizing: border-box;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          position: relative;
        }
        .summary-badge {
          position: absolute;
          top: 0;
          left: 0;
          z-index: 2;
          min-height: 26px;
          display: inline-flex;
          align-items: center;
          padding: 0 14px;
          background: #2d629c;
          color: #ffffff;
          font-size: 13pt;
          font-weight: 700;
          line-height: 1;
          border-right: 0.7px solid #1f4c7e;
          border-bottom: 0.7px solid #1f4c7e;
        }
        .summary-title-band-top-space {
          height: var(--summary-title-band-top-margin);
          background: #ffffff;
          flex-shrink: 0;
        }
        .summary-topline {
          height: var(--summary-title-top-line-height);
          background: #4f80bc;
          flex-shrink: 0;
        }
        .summary-title-row {
          display: flex;
          justify-content: center;
          align-items: center;
          min-height: var(--summary-title-band-height);
          padding: var(--summary-title-top-gap) 16px var(--summary-title-bottom-gap);
          background: linear-gradient(to right, #c7daef 0%, #dbe8f6 34%, #eef4fb 50%, #dbe8f6 66%, #c7daef 100%);
          color: #111;
          flex-shrink: 0;
          border-bottom: 1px solid #b5c0cf;
        }
        .summary-title-text {
          font-size: 20pt;
          font-weight: 700;
          letter-spacing: var(--summary-title-letter-spacing);
          margin: 0;
        }
        .summary-title-paren {
          font-size: 18pt;
        }
        .summary-meta-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          align-items: center;
          min-height: var(--summary-title-meta-band-height);
          background: #2d629c;
          color: #fff;
          flex-shrink: 0;
        }
        .summary-meta-left,
        .summary-meta-right {
          font-size: 8pt;
          font-weight: 700;
          line-height: 1;
          padding-top: 2px;
          padding-bottom: 3px;
        }
        .summary-meta-left {
          text-align: left;
          padding-left: var(--summary-outer-pad-left);
        }
        .summary-meta-left { letter-spacing: var(--summary-team-letter-spacing); }
        .summary-meta-right {
          text-align: right;
          letter-spacing: var(--summary-date-letter-spacing);
          padding-right: var(--summary-outer-pad-right);
        }
        .summary-sep { height: 0; border-bottom: 1px solid #8c99aa; margin: 0; flex-shrink: 0; }
        .summary-body {
          flex: 1;
          padding: var(--summary-outer-pad-top) var(--summary-outer-pad-right) var(--summary-outer-pad-bottom) var(--summary-outer-pad-left);
          font-size: 11pt;
          line-height: var(--summary-body-line-height);
          color: #111;
          letter-spacing: var(--summary-body-letter-spacing);
        }
        .summary-inner-frame {
          border: var(--summary-frame-border-width) solid #9ca3af;
          min-height: 100%;
          padding: var(--summary-frame-pad-top) var(--summary-frame-pad-right) var(--summary-frame-pad-bottom) var(--summary-frame-pad-left);
          box-sizing: border-box;
          background: #ffffff;
          display: flex;
          flex-direction: column;
          gap: 2px;
          position: relative;
        }
        .summary-inner-frame > div {
          min-width: 0;
        }
        .summary-body-plain {
          min-height: 100%;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .summary-content-fit {
          min-width: 0;
          will-change: transform;
        }
        .summary-content-fit.with-top-badge {
          padding-top: 26px;
        }
        .summary-body-text { font-size: 11pt; white-space: pre-wrap; font-weight: var(--summary-body-font-weight); }
        .summary-strong { font-weight: 700; }
        .summary-blue-strong { font-weight: 700; color: #190aff; }
        .summary-black-underline {
          text-decoration-line: underline;
          text-decoration-color: #111111;
          text-underline-offset: 1.5px;
        }
        .summary-page-number {
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          bottom: 8px;
          font-size: 11pt;
          font-weight: var(--summary-body-font-weight);
          color: #111;
          line-height: 1.2;
        }
        .summary-billiard-line { line-height: 1.35; }
        .summary-paren { font-size: 9pt !important; line-height: 1.1 !important; }
        .summary-heading { font-size: 11pt; font-weight: 700; margin: 16px 0 6px; padding-bottom: 0; border-bottom: 0; color: #000; letter-spacing: var(--summary-heading-letter-spacing); }
        .summary-heading .summary-body-text { font-weight: 700 !important; }
        .summary-para { margin: 0 0 4px; font-size: 11pt; white-space: pre-line; font-weight: var(--summary-body-font-weight); padding-left: 1.2em; }
        .summary-para .summary-paren { font-size: 9pt; }
        .summary-list { margin: 0 0 8px 16px; padding: 0; list-style: none; }
        .summary-list-item { position: relative; padding-left: 0; margin-bottom: 2px; font-size: 11pt; white-space: pre-wrap; font-weight: var(--summary-body-font-weight); }
        .summary-table-wrap {
          margin: 8px var(--summary-table-margin-right) 8px var(--summary-table-margin-left);
          overflow-x: hidden;
        }
        .summary-table { width: 100%; border-collapse: collapse; font-size: 11pt; table-layout: fixed; }
        .summary-table-cell {
          border: 0.35px solid #6b7280;
          padding: 4px 10px;
          min-height: var(--summary-table-row-height);
          font-weight: var(--summary-body-font-weight);
          vertical-align: middle;
        }
        .summary-table-cell--clip {
          min-width: 0;
          overflow: hidden;
        }
        .summary-table-cell-head {
          background: #e7f4f6;
          min-height: var(--summary-table-header-height);
          font-weight: 700;
          text-align: center;
        }
        .summary-table-cell-head .summary-body-text {
          font-weight: 700 !important;
        }
        .summary-table-cell-head-text {
          text-align: center;
        }
        .summary-table-cell-img-stack {
          margin: 8px;
          box-sizing: border-box;
          max-width: 100%;
          min-width: 0;
        }
        .summary-table-cell-img-stack .summary-table-cell-img-title {
          margin: 0;
          width: 100%;
          padding: 5px 8px;
          background: #e8e8e8;
          text-align: center;
          font-size: 9.5pt;
          font-weight: 700;
          border: 0.35px solid #9ca3af;
          color: #111;
          box-sizing: border-box;
          border-radius: 2px 2px 0 0;
        }
        .summary-table-cell-img-stack--titled .summary-table-cell-img-frame {
          border-top: none;
          border-radius: 0 0 2px 2px;
        }
        .summary-table-cell-img-stack:not(.summary-table-cell-img-stack--titled) .summary-table-cell-img-frame {
          border-radius: 2px;
        }
        .summary-table-cell-media {
          margin: 0;
          width: 100%;
          position: relative;
        }
        .summary-table-cell-img-shell {
          margin: 0;
          width: 100%;
          max-width: 100%;
          position: relative;
        }
        .summary-table-cell-img-frame {
          position: relative;
          overflow: hidden;
          min-height: 140px;
          background: #fff;
          border: 0.35px solid #9ca3af;
        }
        .summary-table-cell-img-frame--fill {
          margin: 0;
          height: 100%;
          min-height: 0;
        }
        .summary-table-cell-img {
          position: absolute;
          left: 50%;
          top: 50%;
          max-width: 100%;
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
          transform-origin: center center;
          pointer-events: none;
          user-select: none;
        }
        .summary-block-selected {
          outline: 2px solid #3b82f6;
          outline-offset: 2px;
          border-radius: 2px;
        }
        .summary-flow-container {
          margin: 10px var(--summary-flow-margin-right) 8px var(--summary-flow-margin-left);
        }
        .summary-flow-row { display: grid; align-items: stretch; gap: var(--summary-flow-item-gap); width: 100%; }
        .summary-flow-box {
          border: 0.35px solid #9ca3af;
          background: #ffffff;
          position: relative;
          padding: 0 0 7px;
          text-align: center;
          min-width: 0;
        }
        .summary-flow-box-top {
          display: flex;
          justify-content: center;
          align-items: center;
          align-items: center;
          min-height: var(--summary-flow-header-height);
          background: #e7f4f6;
          border-bottom: 0.35px solid #94a3b8;
          padding: 0 6px;
          box-sizing: border-box;
        }
        .summary-flow-top-left {
          font-size: 9.5pt;
          font-weight: 700;
          letter-spacing: var(--summary-flow-letter-spacing);
          color: #0f172a;
          text-align: center;
        }
        .summary-flow-box-sub {
          font-size: 9.5pt;
          color: #374151;
          letter-spacing: var(--summary-flow-letter-spacing);
          min-height: var(--summary-flow-body-height);
          padding: 6px 0 4px;
          background: #ffffff;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          justify-content: flex-start;
          gap: 4px;
          text-align: center;
        }
        .summary-flow-box-sub .summary-body-text {
          font-size: 9.5pt !important;
        }
        .summary-flow-box-sub .summary-paren {
          font-size: 9pt !important;
        }
        .summary-flow-sub-text {
          width: 100%;
          text-align: center;
          padding: 0 6px;
          box-sizing: border-box;
        }
        .summary-flow-sub-text--below-img {
          border-top: 0.35px solid #9ca3af;
          padding: 6px 6px 0 6px;
          margin-top: 2px;
          box-sizing: border-box;
        }
        .summary-flow-subimg-media {
          margin: 0 auto;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          position: relative;
          box-sizing: border-box;
          padding: 0 6px;
        }
        .summary-flow-subimg-shell {
          margin: 0;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          position: relative;
          box-sizing: border-box;
        }
        .summary-flow-subimg-frame {
          position: relative;
          overflow: hidden;
          height: 100%;
          min-height: 0;
          background: #fff;
          border: 0.35px solid #9ca3af;
          border-radius: 2px;
          box-sizing: border-box;
        }
        .summary-flow-subimg {
          position: absolute;
          left: 50%;
          top: 50%;
          max-width: 100%;
          max-height: 100%;
          width: auto;
          height: auto;
          object-fit: contain;
          transform-origin: center center;
          pointer-events: none;
          user-select: none;
        }
        .summary-flow-box--emphasized {
          border: 2px solid var(--summary-flow-emphasis-blue);
          padding: 0 0 6px;
        }
        .summary-flow-box--emphasized .summary-flow-box-top {
          background: #e8f4fc;
          border-bottom: 2px solid var(--summary-flow-emphasis-blue);
        }
        .summary-flow-box--emphasized .summary-flow-top-left {
          color: var(--summary-flow-emphasis-blue);
          font-weight: 700;
        }
        .summary-flow-box--emphasized .summary-flow-box-sub {
          font-weight: 700;
          color: #111111;
        }
        .summary-flow-box--emphasized .summary-flow-sub-text {
          font-weight: 700;
        }
        .summary-flow-box--emphasized .summary-flow-box-sub .summary-body-text {
          font-weight: 700 !important;
        }
        .summary-flow-box--emphasized .summary-flow-subimg-frame {
          border: 1px solid var(--summary-flow-emphasis-blue);
        }
        .summary-flow-box--emphasized .summary-flow-sub-text--below-img {
          border-top-color: var(--summary-flow-emphasis-blue);
        }
        .summary-flow-arrow {
          display: flex;
          justify-content: center;
          align-items: center;
          font-size: 9.5pt;
          color: #000;
          flex-shrink: 0;
          align-self: stretch;
          transform: translateY(10px);
        }
        .summary-section-header-wrap {
          margin: 10px 0 8px;
        }
        .summary-section-header-band {
          display: flex;
          align-items: center;
          min-height: 26px;
          background: #f2f2f2;
          padding: 0 10px 0 0;
          box-sizing: border-box;
        }
        .summary-section-roman-box {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          min-height: 26px;
          background: #315f97;
          color: #ffffff;
          font-size: 13pt;
          font-weight: 700;
          line-height: 1;
          letter-spacing: 0;
          flex-shrink: 0;
        }
        .summary-section-subtitle {
          font-size: 13pt;
          font-weight: 700;
          color: #111111;
          letter-spacing: -0.15px;
          line-height: 1.15;
          padding-left: 10px;
        }
        .summary-section-subtitle-paren {
          font-size: 11pt;
          font-weight: 700;
        }
        .summary-section-bottom-line {
          width: 100%;
          background: #9ca3af;
        }
        .summary-image-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          width: 100%;
        }
        .summary-image {
          max-width: 100%;
          height: auto;
          display: block;
          object-fit: contain;
        }
        .summary-image-empty {
          min-height: 90px;
          border: 0.7px dashed #cbd5e1;
          color: #94a3b8;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 9pt;
          background: #f8fafc;
        }
        .summary-image-caption {
          font-size: 9pt;
          color: #6b7280;
          text-align: center;
          line-height: 1.3;
        }
        .summary-mermaid { margin: 8px 0; }
        @media print {
          .summary-inner-frame {
            border-width: var(--summary-frame-border-width);
          }
          .summary-block-selected {
            outline: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
        }
      `}</style>
      <div className="summary-a4">
        {pageType === "first" && (
          <>
            <div className="summary-title-band-top-space" />
            <div className="summary-topline" />
            <div className="summary-title-row">
              <h1 className="summary-title-text">
                <TitleWithParentheses text={displayTitle} />
              </h1>
            </div>
            <div className="summary-meta-row">
              <div className="summary-meta-left">{merged.teamName || "건축BIM팀"}</div>
              <div className="summary-meta-right">{merged.dateText || DEFAULT_SETTINGS.dateText}</div>
            </div>
          </>
        )}
        <div className="summary-body">
          <div ref={hostRef} className={pageType === "first" ? "summary-inner-frame" : "summary-body-plain"}>
            {pageType === "first" && merged.showSummaryBadge !== false && (
              <div className="summary-badge" style={{ left: `${safe.summaryBadgeLeft}px` }}>
                {merged.summaryBadgeText || "요약"}
              </div>
            )}
            <div
              ref={contentRef}
              className={`summary-content-fit ${pageType === "first" && merged.showSummaryBadge !== false ? "with-top-badge" : ""}`}
              style={{
                transform: `scale(${contentScale})`,
                transformOrigin: "top left",
                width: contentScale < 0.999 ? `${100 / contentScale}%` : "100%",
              }}
            >
              {(() => {
                let headingNo = 0;
                return normalizedBlocks.map((block) => {
                  if (block.type === "heading") headingNo += 1;
                  return (
                    <div key={block.id} className={selectedBlockId === block.id ? "summary-block-selected" : ""}>
                      {renderBlockContent(block, headingNo, safe)}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
        {typeof pageNumber === "number" && pageNumber > 0 && (
          <div className="summary-page-number" style={{ transform: `translateX(-50%) translateY(${safe.pageNumberMarginTop}px)` }}>- {pageNumber} -</div>
        )}
      </div>
    </div>
  );
}
