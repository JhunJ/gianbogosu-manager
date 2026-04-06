"use client";

import { useEffect, useState } from "react";
import mermaid from "mermaid";

type Props = {
  code: string;
  id: string;
};

export function MermaidBlock({ code, id }: Props) {
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code.trim()) {
      setSvg("");
      setError(null);
      return;
    }
    let cancelled = false;
    mermaid.initialize({ startOnLoad: false, securityLevel: "loose" });
    const renderId = `mermaid-${id.replace(/[^a-z0-9]/gi, "-")}`;
    mermaid
      .render(renderId, code)
      .then(({ svg: s }) => {
        if (!cancelled) {
          setSvg(s);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(String(err?.message ?? err));
          setSvg("");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [code, id]);

  if (!code.trim()) {
    return (
      <div className="text-slate-400 text-sm py-4">Mermaid 코드를 입력하세요.</div>
    );
  }
  if (error) {
    return (
      <div className="text-red-600 text-sm py-2">
        <pre className="whitespace-pre-wrap break-words">{error}</pre>
      </div>
    );
  }
  return (
    <div
      className="flex justify-center overflow-auto py-4 [&>svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
