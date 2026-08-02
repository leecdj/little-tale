import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import {
  FALLBACK_AUTHOR_NAME,
  paywallAuthorLabel,
  coverByline,
  paywallParentFrame,
  lockedPageNumbers,
} from "./paywallCopy.ts";

test("paywallAuthorLabel: 실명은 '{이름} 작가님'", () => {
  assert.equal(paywallAuthorLabel("하늘"), "하늘 작가님");
  assert.equal(paywallAuthorLabel("  하늘  "), "하늘 작가님");
});

test("paywallAuthorLabel: 미입력·폴백은 '우리 작가님' ('어린 작가 작가님' 방지)", () => {
  assert.equal(paywallAuthorLabel(undefined), "우리 작가님");
  assert.equal(paywallAuthorLabel(""), "우리 작가님");
  assert.equal(paywallAuthorLabel("   "), "우리 작가님");
  assert.equal(paywallAuthorLabel(FALLBACK_AUTHOR_NAME), "우리 작가님");
});

test("paywallParentFrame: 실명/폴백", () => {
  assert.equal(paywallParentFrame("하늘"), "하늘의 책");
  assert.equal(paywallParentFrame(undefined), "우리 아이의 책");
  assert.equal(paywallParentFrame(FALLBACK_AUTHOR_NAME), "우리 아이의 책");
});

test("lockedPageNumbers: 무료 2/전체 20 → 3..20 (18장)", () => {
  const pages = lockedPageNumbers(2, 20);
  assert.equal(pages.length, 18);
  assert.equal(pages[0], 3);
  assert.equal(pages[pages.length - 1], 20);
});

test("lockedPageNumbers: 경계값은 빈 배열", () => {
  assert.deepEqual(lockedPageNumbers(20, 20), []);
  assert.deepEqual(lockedPageNumbers(25, 20), []);
  assert.deepEqual(lockedPageNumbers(Number.NaN, 20), []);
});

test("lockedPageNumbers: 무료 0장이면 1..total", () => {
  const pages = lockedPageNumbers(0, 3);
  assert.deepEqual(pages, [1, 2, 3]);
});

test("coverByline: 폴백은 '어린 작가' ('어린 작가 작가' 방지), 이름 있으면 '{이름} 작가'", () => {
  assert.equal(coverByline(undefined), "어린 작가");
  assert.equal(coverByline("  "), "어린 작가");
  assert.equal(coverByline("어린 작가"), "어린 작가");
  assert.equal(coverByline("초코"), "초코 작가");
});

// ─── MON-P0-001 후속: CTA 문구 단일 소스 ──────────────────────────────
// 왜 테스트인가: 페이월 CTA가 두 곳(잠금 지면 패널 · 이미지 진행바 옆 해제 버튼)에 있어
// 한 곳만 고쳐 문구가 갈라진 사고가 실제로 났다(라이브 번들 실측으로 발견).
// 소스 문자열 검사로 "두 곳이 같은 상수를 쓰는가"를 강제한다.
test("페이월 CTA 문구가 두 호출부에서 같은 상수를 쓴다", () => {
  const read = (p: string) =>
    readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
  for (const f of ["src/components/PaywallGate.tsx", "src/pages/PreviewStory.tsx"]) {
    const src = read(f);
    assert.ok(src.includes("PAYWALL_CTA_ACTION"), `${f}가 CTA 상수를 쓰지 않는다`);
    assert.ok(
      !/끝까지 읽어주기 ·/.test(src),
      `${f}에 옛 CTA 문구가 하드코딩돼 있다 — 아이가 조르는 말로 읽힌다`,
    );
  }
});

// ── [소유 프레이밍 2026-08-02] 구조 비트 미러 + 보증 문구 경계 ──

test("LOCKED_JOURNEY_BEATS 쪽수는 storyStructure(Edge 단일 소스)의 미러다", async () => {
  // 프런트 번들은 Edge 코드를 import할 수 없어 값을 복제한다 — 이 테스트가 동기화를 강제한다.
  // storyStructure가 바뀌면(재저작 등) 여기가 RED가 되고, paywallCopy의 미러를 갱신해야 한다.
  const beats = await import("./paywallCopy.ts").then((m) => m.LOCKED_JOURNEY_BEATS);
  const ss = await import("../../supabase/functions/_shared/pipeline/storyStructure.ts");
  assert.deepEqual(
    beats.map((b) => b.page),
    [ss.DARKEST_PAGE, ss.CLIMAX_PAGE, ss.CIRCLE_BACK_PAGE],
    "쪽수 미러가 storyStructure와 어긋났다 — paywallCopy.LOCKED_JOURNEY_BEATS를 갱신할 것",
  );
});

test("구조 비트는 전부 무료 구간 밖이다 (무료 쪽수를 '기다린다'고 팔면 거짓)", async () => {
  const { LOCKED_JOURNEY_BEATS } = await import("./paywallCopy.ts");
  const { FREE_PREVIEW_PAGES } = await import("./storyConstants.ts");
  for (const b of LOCKED_JOURNEY_BEATS) {
    assert.ok(b.page > FREE_PREVIEW_PAGES, `${b.page}쪽(${b.label})은 무료 구간 안이다 — 티저에서 빼거나 필터를 확인할 것`);
  }
});

test("구조 비트 라벨은 결말 중립이다 (사건 서술 금지 — 결말 노출 0 원칙)", async () => {
  const { LOCKED_JOURNEY_BEATS } = await import("./paywallCopy.ts");
  // 사건을 서술하는 동사·명사가 라벨에 들어오면 특정 책의 결말을 흘리기 시작한다.
  const SPOILER_WORDS = ["찾", "구하", "이기", "만나", "돌아오", "성공", "발견"];
  for (const b of LOCKED_JOURNEY_BEATS) {
    for (const w of SPOILER_WORDS) {
      assert.ok(!b.label.includes(w), `라벨 "${b.label}"에 사건 서술("${w}")이 들어왔다 — 구조 비트는 분위기까지만`);
    }
  }
});

test("페이월 보증은 귀책 보증까지만 — 만족 보장('마음에 안 들면')으로 확장 금지", async () => {
  // 약관(TermsConsent §3-4b)이 청약철회 **제한**을 원용한다 — 페이월이 만족 보장을 약속하면
  // 약관과 모순되는 이중 메시지가 된다. 만족 보장 도입 = 약관 개정이 따르는 별도 결정.
  const { PAYWALL_ASSURANCE_LINE } = await import("./paywallCopy.ts");
  assert.ok(PAYWALL_ASSURANCE_LINE.includes("전액 환불"), "보증 핵심(전액 환불)이 사라졌다");
  for (const banned of ["마음에", "만족", "이유 없이", "무조건"]) {
    assert.ok(!PAYWALL_ASSURANCE_LINE.includes(banned), `보증이 만족 보장으로 확장됐다("${banned}") — 약관 개정 없이 금지`);
  }
});
