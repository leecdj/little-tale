/**
 * childSafeErrors.test.ts — "아이 화면에 원문 에러가 안 뜬다" 소스 가드.
 *
 * ## 왜 소스 가드인가 (2026-07-26 감사 W2-5)
 * 에러 문구는 **런타임에만** 드러난다 — typecheck도 유닛테스트도 통과한 채로
 * 아이 화면에 이런 것들이 떴다:
 * - `"연결 오류 / Failed to fetch"` (StoryStudio 토스트)
 * - `"[object Object]"` (`String(e)`가 비-Error를 받았을 때)
 * - `"Settings → Workspace → Usage에서 크레딧을 충전해주세요"`
 *   ← **Lovable 스캐폴드 운영자 문구.** 이 앱에는 그런 화면이 존재하지도 않는다
 * - `"Oops! Page not found"` (영문 404 — 캐치올 라우트라 잘못된 링크가 전부 여기로 온다)
 *
 * 전부 "새 catch를 추가하다가 매퍼를 안 쓰면" 되살아난다. 그래서 정적으로 못박는다.
 * 선례: `legalDocs.test.ts`(법정 문구), `gamePlayTimeout.test.ts`(종료 보장).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(join(src, p), "utf8");

/**
 * 주석을 걷어낸 본문 — 가드는 **실제로 렌더/실행되는 코드**만 봐야 한다.
 * (실제로 필요했다: 옛 영문 문구를 "이걸 고쳤다"고 주석에 인용했더니 가드가 그걸 잡았다.
 *  어설션을 약화시키는 대신 검사 대상을 정확히 좁히는 쪽이 맞다.)
 */
const readCode = (p: string) =>
  read(p)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

test("🔒 사용자 노출 문구에 원시 error.message를 직접 넣지 않는다", () => {
  // toast/setError의 description·본문에 `error.message`를 그대로 꽂는 패턴
  const offenders: string[] = [];
  for (const f of ["pages/StoryStudio.tsx", "components/ReadAloudPlayer.tsx"]) {
    const s = readCode(f);
    for (const m of s.matchAll(/description:\s*[^,\n]*\b(?:e|err|error)\s*\.message/g)) {
      offenders.push(`${f}: ${m[0].trim()}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `원문 유출 — toChildSafeMessage()를 거치게 할 것:\n${offenders.join("\n")}`,
  );
});

test("🔒 String(e)로 사용자 문구를 만들지 않는다 — 비-Error에서 [object Object]가 된다", () => {
  const s = readCode("pages/StoryStudio.tsx");
  const hits = [...s.matchAll(/=\s*e\s+instanceof\s+Error\s*\?\s*e\.message\s*:\s*String\(e\)/g)];
  assert.equal(hits.length, 0, "String(e) 폴백은 [object Object]를 만든다 — 매퍼로 위임할 것");
});

test("🔒 Lovable 스캐폴드 운영자 문구가 남아 있지 않다 — 이 앱에 없는 화면을 안내한다", () => {
  for (const f of ["pages/StoryStudio.tsx", "pages/PreviewStory.tsx", "pages/MyLibrary.tsx"]) {
    assert.ok(
      !readCode(f).includes("Settings → Workspace"),
      `${f}: Lovable 운영자 문구가 아이 화면에 노출된다`,
    );
  }
});

test("🔒 404 화면이 한글이다 — 캐치올 라우트라 잘못된 링크가 전부 여기로 온다", () => {
  const s = readCode("pages/NotFound.tsx");
  assert.ok(!/Oops!|Page not found|Return to Home/.test(s), "영문 스캐폴드 문구가 남아 있다");
  assert.match(s, /[가-힣]/, "한글 안내가 없다");
});

test("🔒 앱 최상위에 ErrorBoundary가 있다 — 없으면 렌더 예외 = 흰 화면", () => {
  const s = readCode("App.tsx");
  assert.match(s, /<AppErrorBoundary>/, "루트 ErrorBoundary가 빠졌다");
  assert.match(s, /<\/AppErrorBoundary>/, "루트 ErrorBoundary가 닫히지 않았다");
});

test("AppErrorBoundary는 원문을 화면에 안 띄우고 콘솔에만 남긴다", () => {
  const s = readCode("components/AppErrorBoundary.tsx");
  assert.match(s, /console\.error/, "진단 로그가 없다 — 디버깅 불가");
  // 렌더 트리에 error/message를 꽂는 패턴이 없어야 한다
  assert.ok(
    !/\{\s*(?:this\.state\.)?error(?:\.message)?\s*\}/.test(s),
    "에러 원문을 화면에 렌더한다",
  );
  assert.match(s, /처음으로/, "탈출 경로(홈) 버튼이 없다");
});
