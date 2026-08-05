import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { freeImagePageCap, scopeTargetsForFree, lazyFreeTargets } from "./previewLazyImages.ts";
import { FREE_PREVIEW_PAGES, PREVIEW_EAGER_PAGES, STORYBOOK_PAGE_COUNT } from "./storyConstants.ts";

const mk = (number: number, opts?: { url?: string; noPrompt?: boolean }) => ({
  number,
  imagePrompt: opts?.noPrompt ? undefined : `p${number}`,
  imageUrl: opts?.url,
});
const PAGES = Array.from({ length: STORYBOOK_PAGE_COUNT }, (_, i) => mk(i + 1));

test("[lazy] 표지(0)에서도 eager 몫(1·2쪽)은 허용 — 첫 넘김이 즉답해야 한다", () => {
  assert.equal(freeImagePageCap(0), PREVIEW_EAGER_PAGES);
  assert.deepEqual(lazyFreeTargets(PAGES, 0).map((p) => p.number), [1, 2]);
});

test("[lazy] 본문 N쪽 도달 → N+1까지 선행 — 읽는 동안 다음 장이 준비된다", () => {
  assert.equal(freeImagePageCap(2), 3);
  assert.equal(freeImagePageCap(FREE_PREVIEW_PAGES - 1), FREE_PREVIEW_PAGES);
  assert.deepEqual(lazyFreeTargets(PAGES, 2).map((p) => p.number), [1, 2, 3]);
});

test("[lazy·상한] 무료 경계를 절대 넘지 않는다 — 페이월 너머로 402를 쏘지 않는다", () => {
  assert.equal(freeImagePageCap(FREE_PREVIEW_PAGES), FREE_PREVIEW_PAGES);
  assert.equal(freeImagePageCap(19), FREE_PREVIEW_PAGES);
  assert.deepEqual(
    lazyFreeTargets(PAGES, 19).map((p) => p.number),
    Array.from({ length: FREE_PREVIEW_PAGES }, (_, i) => i + 1),
  );
});

test("[lazy] 이미 그려진 페이지·prompt 없는 페이지는 타깃이 아니다 — 빈 호출로 스탯을 오염시키지 않는다", () => {
  const pages = [mk(1, { url: "data:done" }), mk(2), mk(3, { noPrompt: true })];
  assert.deepEqual(lazyFreeTargets(pages, FREE_PREVIEW_PAGES).map((p) => p.number), [2]);
});

test("[lazy] 비정상 인덱스(음수·NaN)는 표지로 취급 — 절대 무료 경계 밖으로 새지 않는다", () => {
  assert.equal(freeImagePageCap(-3), PREVIEW_EAGER_PAGES);
  assert.equal(freeImagePageCap(Number.NaN), PREVIEW_EAGER_PAGES);
});

test("[스코프·선재결함] 무료 모드의 재실행은 유료 페이지를 잘라낸다 — 402 폭풍 방지", () => {
  // pending/8초 재시도 재실행이 storyPagesRef(전체 15장)를 넘기는 경로 — 무료면 1~4만 남아야 한다.
  assert.deepEqual(scopeTargetsForFree(PAGES, false).map((p) => p.number), Array.from({ length: FREE_PREVIEW_PAGES }, (_, i) => i + 1));
});

test("[스코프] 유료는 전량 그대로 — 결제 후 나머지 생성 경로 무회귀", () => {
  assert.equal(scopeTargetsForFree(PAGES, true).length, STORYBOOK_PAGE_COUNT);
});

// ── 배선 가드 — PreviewStory가 이 규칙을 실제로 쓰는가(소스 검사, previewImagePersistWiring 방침) ──
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("[배선] 무료 마운트는 eager 몫만 굽는다 — slice(0, FREE_PREVIEW_PAGES)로 되돌리면 잡는다", () => {
  assert.ok(
    preview.includes("pages.slice(0, PREVIEW_EAGER_PAGES)"),
    "무료 초기 생성이 eager(2장)가 아니다 — 이탈자 몫 3·4쪽 낭비(≈102원)로 회귀",
  );
  assert.ok(
    !preview.includes("pages.slice(0, FREE_PREVIEW_PAGES)"),
    "옛 4장 선생성 코드가 되살아났다",
  );
});

test("[배선] 도달 기반 lazy effect가 존재하고 currentPage를 구독한다", () => {
  assert.ok(preview.includes("lazyFreeTargets("), "lazyFreeTargets 배선이 사라졌다 — 3·4쪽이 영영 안 구워진다");
  const idx = preview.indexOf("lazyFreeTargets(");
  const window = preview.slice(Math.max(0, idx - 900), idx + 900);
  assert.ok(/\[currentPage/.test(window), "lazy effect가 currentPage에 반응하지 않는다 — 넘겨도 다음 장이 안 구워진다");
});

test("[배선·선재결함] pending·재시도 재실행이 무료 스코프를 지난다 — 402 폭풍 방지", () => {
  const scoped = (preview.match(/scopeTargetsForFree\(storyPagesRef\.current/g) ?? []).length;
  assert.ok(scoped >= 2, `재실행 2곳(pending·8초 재시도)이 스코프를 지나야 한다 — 현재 ${scoped}곳`);
  // 무스코프 전량 호출은 **결제 후 전용 경로 3곳만** 허용된다:
  //   ① retryBackgroundText — hasPaid 게이트 안(유료 본문 배달 재시도)
  //   ② 결제 잠금해제 직후 나머지 페이지 생성
  //   ③ generateTextPagesAsync의 결제-후-재생성 분기 — hasPaid 게이트 안. 판정(2026-08-06 검수):
  //      deliverPaidText가 배달 페이지를 '대기'로 병합하는데 이 분기만 후속 트리거가 없어
  //      영구 로더가 됐다(previewQueuedPagesWiring '대기 ≠ 실패 ④'가 이제 후속을 강제한다).
  // 넷째가 생기면 이 테스트가 터진다 — 그 호출이 무료 모드에 닿는지(402 폭풍) 반드시 판정할 것.
  const unscoped = (preview.match(/generateAllImages\(storyPagesRef\.current\)/g) ?? []).length;
  assert.equal(
    unscoped,
    3,
    `무스코프 전량 재실행이 ${unscoped}곳 — 허용된 결제 후 3곳 외의 호출은 무료 모드 402 폭풍 후보다`,
  );
});
