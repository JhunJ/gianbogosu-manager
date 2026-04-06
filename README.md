# 기안문 자동화 (Gianbogosu Manager)

요약·상세 기안문 작성, 다이어그램 편집, 코멘트, 버전관리, Cursor용 내보내기/가져오기를 지원하는 웹 앱입니다.

## 기능

- **프로젝트·문서·블록 CRUD**: 프로젝트 생성 시 템플릿 선택(요약/상세), 문서·블록 추가/수정/삭제
- **블록 에디터**: 제목, 문단, 목록, 표, 플로우차트(React Flow), Mermaid
- **다이어그램 갤러리**: 추진계획 단계 플로우 등 예시를 갤러리에서 삽입
- **코멘트**: 문서/블록 단위 코멘트 패널
- **버전 관리**: 문서 스냅샷 저장·복원
- **내보내기/가져오기**: Markdown 또는 JSON으로 내보내기 → Cursor에서 편집 → 파일 업로드로 병합/덮어쓰기

## 실행 방법

```bash
npm install
npm run dev
```

또는 **run.bat** 더블클릭 (의존성 설치 후 개발 서버 실행).

브라우저에서 http://localhost:3000 접속. 첫 로딩 시 DB가 자동 초기화됩니다.

## 기술 스택

- Next.js 14 (App Router), React 18, TypeScript
- Drizzle ORM + SQLite (데이터: `./data/gianbogosu.db`)
- Tailwind CSS, React Flow, Mermaid

## Cursor 연동

1. 문서 편집 화면에서 **내보내기** → Markdown(.md) 또는 JSON(.json) 다운로드
2. Cursor에서 해당 파일을 열고 AI 보조로 편집
3. **가져오기**에서 파일 선택 후 **덮어쓰기** 또는 **병합** 선택
