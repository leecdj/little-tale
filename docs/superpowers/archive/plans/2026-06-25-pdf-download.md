# PDF 다운로드 구현 플랜 (pre-Kakao A)

> **For agentic workers:** 이 플랜은 task 단위로 실행한다. 각 task = 변경/검증/커밋. Steps는 `- [ ]` 체크박스.

**Goal:** 결제 완료(소유)한 동화책을 PreviewStory에서 **인앱 PDF로 다운로드**(표지 + 20페이지, 한글 정상 렌더).

**Architecture:** 한글 폰트 임베딩을 피하려고 **html2canvas로 각 페이지 DOM을 이미지로 렌더 → jsPDF.addImage**. 무거운 라이브러리는 **동적 import**로 초기 번들에서 제외. Supabase storage 이미지는 **dataURL preload**로 CORS 회피.

**Tech Stack:** `jspdf`, `html2canvas` (동적 import), React 18 + TS, 기존 `src/pages/PreviewStory.tsx` 통합.

---

## ⚠️ 선행 조건 (Preconditions — 반드시 먼저 확인)

- [ ] **머신 부하 안정**: `uptime`의 load average가 **~8 이하**. (과부하 상태에서 `npm install`은 node_modules 손상 위험 — [DEV-LESSONS L1])
- [ ] **node 툴링 정상**: `npm -v`, `npx -v`, `node_modules/.bin/tsc -v` 전부 즉답.
- [ ] **격리 브랜치**: `git branch feat/pdf-download main && git symbolic-ref HEAD refs/heads/feat/pdf-download` (이 env에선 `checkout` hang).
- [ ] **롤백 준비**: 설치가 꼬이면 즉시 `npm ci` (lock 기준 복원). git reset과 npm install **혼용 금지**.

> 이 플랜은 과거 1회 시도 후 revert됨(node_modules 손상, 코드 문제 아님). 코드 접근법은 검증됨 — **환경만 깨끗하면 안전**.

---

## File Structure

- **Create**: `src/lib/generateStoryPdf.ts` — PDF 생성 헬퍼 (동적 import 내부에서). 순수 로직(파일명·페이지목록·dataURL preload) + 렌더 코어 분리.
- **Create**: `src/lib/generateStoryPdf.test.ts` — 순수 로직 node:test (파일명 sanitize, 페이지 정렬, preload 분기).
- **Modify**: `src/pages/PreviewStory.tsx` — 결제완료 완료영역(~929줄 "🎉 완성" 박스)에 "PDF 다운로드" 버튼 + `handleDownloadPdf` + `isDownloadingPdf` state.
- **Deps**: `package.json` — `jspdf`, `html2canvas` 추가.

> ⚠️ `src/pages/PreviewStory.tsx`는 큰 파일 — Vite dev에서 curl로 직접 받으면 거짓 hang([DEV-LESSONS L3]). 검증은 **브라우저**로.

---

## Task 1: 의존성 설치 + 격리

**Files:** `package.json`, `package-lock.json`

- [ ] **Step 1: 선행조건 재확인** — `uptime` load < 8, `npm -v` 즉답.
- [ ] **Step 2: 격리 브랜치 생성**
```bash
git branch feat/pdf-download main
git symbolic-ref HEAD refs/heads/feat/pdf-download
git branch --show-current   # feat/pdf-download
```
- [ ] **Step 3: 설치** (이것만 deps 변경 — 이후 git reset과 혼용 금지)
```bash
npm install jspdf html2canvas
```
- [ ] **Step 4: 설치 검증**
```bash
node -e "require('jspdf'); require('html2canvas'); console.log('OK')"
git --no-pager diff --stat package.json package-lock.json   # 두 파일만 변경
```
- [ ] **Step 5: 커밋** `chore: add jspdf + html2canvas (PDF 다운로드용)`

---

## Task 2: 순수 로직 헬퍼 + 테스트 (TDD)

**Files:** `src/lib/generateStoryPdf.ts`, `src/lib/generateStoryPdf.test.ts`

순수·테스트 가능한 부분만 먼저 (canvas/PDF 바이너리는 Task 4에서 수동검증).

- [ ] **Step 1: 실패 테스트 작성** — `generateStoryPdf.test.ts`
```ts
import { test } from "node:test";
import assert from "node:assert";
import { pdfFileName, orderPagesForPdf } from "./generateStoryPdf.ts";

test("pdfFileName: 제목 sanitize + .pdf", () => {
  assert.equal(pdfFileName("별이의 모험"), "별이의 모험.pdf");
  assert.equal(pdfFileName("a/b:c*?"), "a_b_c__.pdf");   // 파일시스템 금지문자 → _
  assert.equal(pdfFileName(""), "나의 동화책.pdf");        // 빈 제목 fallback
});

test("orderPagesForPdf: number 오름차순 + imageUrl 없는 페이지 제외 안 함(텍스트만이라도)", () => {
  const pages = [{ number: 3, content: "c" }, { number: 1, content: "a" }, { number: 2, content: "b" }];
  assert.deepEqual(orderPagesForPdf(pages).map(p => p.number), [1, 2, 3]);
});
```
- [ ] **Step 2: 실패 확인** — `node --test src/lib/generateStoryPdf.test.ts` → FAIL (함수 없음)
- [ ] **Step 3: 최소 구현** — `generateStoryPdf.ts` 상단
```ts
export type PdfPage = { number: number; content: string; imageUrl?: string };

export function pdfFileName(title: string): string {
  const base = (title || "").trim() || "나의 동화책";
  return base.replace(/[/\\:*?"<>|]/g, "_") + ".pdf";
}

export function orderPagesForPdf(pages: PdfPage[]): PdfPage[] {
  return [...pages].sort((a, b) => a.number - b.number);
}
```
- [ ] **Step 4: 통과 확인** — `node --test src/lib/generateStoryPdf.test.ts` → PASS
- [ ] **Step 5: 커밋** `feat: generateStoryPdf 순수 로직 + 테스트`

---

## Task 3: CORS-safe 이미지 preload

**Files:** `src/lib/generateStoryPdf.ts`

Supabase storage 이미지는 html2canvas가 캡처하려면 same-origin/CORS 필요 → fetch로 dataURL 변환.

- [ ] **Step 1: preload 헬퍼 추가**
```ts
/** storage URL → dataURL (html2canvas CORS 회피). data: URL은 그대로, 실패 시 undefined */
async function toDataUrl(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  if (url.startsWith("data:")) return url;
  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onloadend = () => resolve(r.result as string);
      r.onerror = () => resolve(undefined);
      r.readAsDataURL(blob);
    });
  } catch { return undefined; }
}
```
- [ ] **Step 2: 빌드 의존 없음** — 순수 브라우저 API. (node:test로는 검증 어려움 → Task 6 수동검증)
- [ ] **Step 3: 커밋** `feat: PDF 이미지 dataURL preload (CORS 회피)`

---

## Task 4: PDF 렌더 코어 (html2canvas → jsPDF)

**Files:** `src/lib/generateStoryPdf.ts`

- [ ] **Step 1: 메인 export 구현** (동적 import는 호출부에서)
```ts
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";

/** 오프스크린 컨테이너에 페이지(그림+한글 글) 렌더 → html2canvas → jsPDF 페이지로 */
export async function generateStoryPdf(
  pages: PdfPage[], title: string, coverUrl?: string,
): Promise<void> {
  const ordered = orderPagesForPdf(pages);
  // 1) 모든 이미지 dataURL preload (CORS)
  const imgs = await Promise.all(ordered.map((p) => toDataUrl(p.imageUrl)));
  const cover = await toDataUrl(coverUrl ?? ordered[0]?.imageUrl);

  // 2) A4 세로, 페이지마다 오프스크린 div 렌더 → 캔버스
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();

  const renderNode = async (html: string, first: boolean) => {
    const host = document.createElement("div");
    host.style.cssText = `position:fixed;left:-9999px;top:0;width:${W}px;height:${H}px;`;
    host.innerHTML = html;
    document.body.appendChild(host);
    try {
      const canvas = await html2canvas(host, { scale: 2, useCORS: true, backgroundColor: "#fff" });
      if (!first) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H);
    } finally { document.body.removeChild(host); }
  };

  // 표지
  await renderNode(coverHtml(title, cover), true);
  // 본문: 그림 + 한글 글 (한 페이지에 그림 위 / 글 아래, 또는 펼침 1장)
  for (let i = 0; i < ordered.length; i++) {
    await renderNode(pageHtml(ordered[i], imgs[i]), false);
  }

  pdf.save(pdfFileName(title));
}
```
- [ ] **Step 2: `coverHtml` / `pageHtml` 작성** — 인라인 스타일(외부 CSS 의존 X), 한글 `font-family` 시스템 폰트, 그림 `object-fit:cover`, 글 줄바꿈/패딩. (실제 디자인은 PreviewStory의 ImagePage/TextPage 스타일 참고 — 단 PDF는 펼침이 아니라 페이지별)
- [ ] **Step 3: 타입 게이트** — `node_modules/.bin/tsc --noEmit -p tsconfig.app.json` (머신 정상 시 수초). exit 0.
- [ ] **Step 4: 커밋** `feat: PDF 렌더 코어 (html2canvas→jsPDF, 동적 import 대상)`

---

## Task 5: PreviewStory 버튼 배선

**Files:** `src/pages/PreviewStory.tsx`

- [ ] **Step 1: state 추가** (다른 useState 옆) — `const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);`
- [ ] **Step 2: 핸들러 추가** (동적 import로 번들 분리)
```ts
const handleDownloadPdf = async () => {
  setIsDownloadingPdf(true);
  try {
    const { generateStoryPdf } = await import("@/lib/generateStoryPdf");
    await generateStoryPdf(storyPagesRef.current, storyTitle, storyPages[0]?.imageUrl);
  } catch (e) {
    console.error("PDF 생성 실패:", e);
    toast({ title: "PDF 생성 실패", description: "잠시 후 다시 시도해주세요.", variant: "destructive" });
  } finally {
    setIsDownloadingPdf(false);
  }
};
```
- [ ] **Step 3: 버튼 배치** — 결제완료 완료영역(`hasPaidDigital && imageGenStats.status !== "running"` 박스, ~929줄)에 "내 책장에서 보기" 옆/아래로:
```tsx
<Button variant="outline" size="lg" onClick={handleDownloadPdf} disabled={isDownloadingPdf} className="w-full">
  <Download className="w-4 h-4 mr-1.5" />
  {isDownloadingPdf ? "PDF 만드는 중…" : "PDF 다운로드"}
</Button>
```
- [ ] **Step 4: 가드** — 모든 페이지에 imageUrl 있을 때만 활성(누락 시 disabled + 안내) 고려. 최소: `disabled={isDownloadingPdf}`.
- [ ] **Step 5: 타입 게이트** — `tsc --noEmit -p tsconfig.app.json` exit 0. `npm test` 50/50 유지.
- [ ] **Step 6: 커밋** `feat: PreviewStory PDF 다운로드 버튼 (결제완료 책)`

---

## Task 6: 수동 검증 (canvas/PDF는 브라우저로만)

- [ ] **Step 1: dev 서버** — `npm run dev` (좀비 8080 먼저 `lsof -i:8080` 확인 — [DEV-LESSONS L2])
- [ ] **Step 2: 결제완료 책** 한 권(또는 책장에서 `/preview/:id`) 열기
- [ ] **Step 3: PDF 다운로드** 클릭 → 파일 저장 확인
- [ ] **Step 4: PDF 열어서 검증**:
  - 표지 + 20페이지 전부 있는지
  - **한글 글자 정상**(깨짐 X — html2canvas 이미지라 폰트 무관)
  - **그림 정상**(CORS로 빠짐 X — storage 이미지 dataURL preload 작동)
  - 페이지 순서 1→20
- [ ] **Step 5: 브라우저 콘솔** 에러 0 확인
- [ ] **Step 6: reviewer 에이전트** 호출 (DoD 채점)

---

## 위험 / 롤백

- **node_modules 손상**(L1): 설치 후 dev 깨지면 `npm ci`로 복원. git reset 혼용 금지.
- **CORS로 이미지 빠짐**: Supabase storage 버킷 public + `toDataUrl` fetch 작동 확인. 실패 시 이미지 자리 빈칸 → preload 실패 로깅.
- **한글 깨짐**: html2canvas 접근법이 방어(이미지 렌더). 만약 깨지면 폰트 로딩 타이밍(웹폰트 await) 확인.
- **번들 비대**: 동적 import 확인 — `import("@/lib/generateStoryPdf")`가 별도 청크인지 빌드로 확인.
- **전체 롤백**: 격리 브랜치 버리면 끝 (`git symbolic-ref HEAD refs/heads/main` + 브랜치 삭제).

## 배포

- 프런트만 (edge function 무관) → **supabase 배포 불필요**. main 머지 → Vercel 자동.
