import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "기안문 자동화",
  description: "요약·상세 기안문 작성, 다이어그램, 코멘트, 버전관리",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
