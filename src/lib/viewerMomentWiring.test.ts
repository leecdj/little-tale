import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 뷰어 연출(도착·완성축하)의 **배선 계약**이 남아 있는지 소스에서 확인한다.
 *
 * 왜 소스 검사인가: 순수 lib(`imageArrival`·`bookCompleteCelebration`)의 유닛테스트는
 * 함수 자체만 검증한다 — 그리고 **그게 이 버그를 못 잡았다.** 2026-08-01 검수에서
 * 두 함수는 전부 통과하는데 **호출부가 계약을 깨고 있는** 결함이 나왔다:
 *
 * 🔴 DB 재열람(`/preview/:id`)은 fetch 전에 `storyPages=[]`로 **반드시 한 번 렌더**되고
 *    그 뒤에야 완성본 20장이 한꺼번에 들어온다. 빈 렌더에서 기준선 ref를 채우면
 *    기준선이 `null`이 아니라 **빈 Set / 0**으로 굳고, 다음 렌더가 "0 → 20 전환"으로
 *    읽혀 **책장에서 완성본을 열 때마다** 컨페티가 터지고 전 페이지가 페이드한다.
 *
 * 이 가드가 조용히 사라져도 유닛테스트·typecheck는 전부 초록이고, 사람이 완성본을
 * 다시 열어봐야만 드러난다. 그래서 소스가 곧 계약이다
 * (`audioStartGateWiring.test.ts`·`previewBgmWiring.test.ts`와 같은 방침).
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("[뷰어 연출] 빈 렌더에서 기준선을 굳히지 않는다 — 가드 2개", () => {
  const guards = preview.match(/if\s*\(storyPages\.length\s*===\s*0\)\s*return;/g) ?? [];
  assert.ok(
    guards.length >= 2,
    `빈-렌더 가드가 ${guards.length}개 — 도착([B])과 완성축하([A]) 두 effect 모두에 필요하다. ` +
      "빠지면 완성본 재열람마다 컨페티가 터지고 전 페이지가 페이드한다",
  );
});

test("[뷰어 연출] 도착 해제 타이머는 페이지별로 추적된다 — effect cleanup이 취소하면 안 된다", () => {
  // 타이머 1개 + cleanup에서 clearTimeout이면, 창(700ms) 안에 storyPages가 또 바뀔 때
  // 이전 타이머가 취소돼 그 페이지들이 justArrivedPages에 **영구히** 남는다
  // → 그 페이지로 넘어갈 때마다 develop-in이 다시 재생된다(이 설계가 막으려던 바로 그 버그).
  assert.match(
    preview,
    /arrivalTimersRef\s*=\s*useRef<Map<number,\s*number>>/,
    "페이지별 타이머 Map이 없다 — 단일 타이머 구조로 되돌아가면 경쟁조건이 재발한다",
  );
  assert.doesNotMatch(
    preview,
    /setJustArrivedPages[\s\S]{0,600}?return\s*\(\)\s*=>\s*window\.clearTimeout/,
    "도착 effect가 cleanup에서 타이머를 취소한다 — 이전 도착분이 영구히 남는다",
  );
});

test("[뷰어 연출] 완성 축하 판정은 순수 lib을 거친다", () => {
  assert.match(preview, /shouldCelebrateBookComplete\(\{/, "판정이 컴포넌트 안으로 인라인됐다");
  assert.match(preview, /pickJustArrivedPages\(/, "도착 선별이 컴포넌트 안으로 인라인됐다");
});
