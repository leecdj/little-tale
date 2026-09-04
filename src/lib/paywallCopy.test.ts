import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "fs";
import { join, dirname, relative } from "path";
import { fileURLToPath } from "url";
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

// ── 보증 문구 경계 ──
// (구조 비트 티저 3종 가드는 2026-08-05 삭제 — LOCKED_JOURNEY_BEATS 자체가 사라졌다.
//  페이월에서 쪽수 티저를 되살릴 땐 그 가드들도 함께 복원할 것: paywallCopy.ts 주석 참조.)

test("페이월 게이트에 쪽수 구조 비트가 하드코딩되지 않는다 (삭제한 티저의 부활 경로 차단)", () => {
  const src = readFileSync(new URL("../../src/components/PaywallGate.tsx", import.meta.url), "utf8");
  for (const banned of ["가장 어두운 순간", "가장 빛나는 순간", "따뜻한 마무리"]) {
    assert.ok(
      !src.includes(banned),
      `PaywallGate에 구조 비트 문구("${banned}")가 하드코딩됐다 — 되살리려면 상수부터 복원할 것`,
    );
  }
});

/**
 * [2026-08-05] 이 가드는 `PAYWALL_ASSURANCE_LINE`(게이트 보증 한 줄)에 걸려 있었다.
 * 그 상수를 지우면서 **가드를 같이 지우지 않고 살아남은 소비자로 옮긴다** — 환불 문구는
 * 이제 `TermsConsent.RefundNotice` 한 곳뿐이고, 만족 보장 금지 이유는 그대로다.
 * (상수 삭제 경위·복원 조건 = paywallCopy.ts의 묘비 주석.)
 */
/**
 * [점화 Phase 1 Task 3, 2026-09-04 → Fix round 1, 2026-09-04 검수 지적] **편집장이 5종
 * 편집장-대기 문구를 확정했다.** 그 시점부터 그 접미사는 "아직 확정 전이라 켜면 안
 * 된다"는 경보다 — 코드에 하나라도 남아 있으면 두 플래그(`VITE_CHAT_PAYWALL_Q3`/
 * `CHAT_PAYWALL_Q3`)를 켜는 순간 미확정 문구가 라이브에 뜬다는 신호이기도 하고, 점화
 * 체크리스트의 행 2 확인법이 문자 그대로 "이 grep이 0이어야 한다"이기도 하다.
 *
 * 🔴 [Fix round 1 — 검수 지적] **첫 판은 주석을 걷어내고 자기 자신을 빼고 봤다 — 그래서
 * "0건"이 거짓이었다.** 실제로는 여러 파일의 WHY 주석이 그 접미사를 설명하려고 문자
 * 그대로 인용하고 있었는데(이 파일 자신 포함), 검사가 주석을 지우고 자기 파일을 빼자
 * 그 6곳이 전부 안 보이는 곳으로 숨었다 — 확인법이 "존재하지 않는다"가 아니라 "내가 안
 * 보는 곳에만 있다"를 증명한 셈이다. 처방은 둘 다 없앤 것이 아니라 **반대**다:
 *   ① 인용하던 자리를 전부 다른 표현("편집장 확정 대기" 등, 상수 이름을 그대로 베끼지
 *      않는 말)으로 바꿔 실제로 0건을 만들었다.
 *   ② 이 검사 자체에서 주석 제거·자기 파일 제외를 걷어내 **원문 그대로, 이 파일 포함**
 *      전수를 본다 — 그래서 이 파일도 그 접미사를 리터럴로 한 글자도 담을 수 없다
 *      (아래 `suffix`처럼 조각을 합쳐서만 만든다. 이 설명 문단도 마찬가지로 이름을
 *      그대로 베끼지 않는다).
 */
test("[점화] 편집장 확정 대기 접미사가 src/ 전체(주석·이 파일 포함)에 0건이다", () => {
  const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
  const suffix = ["_PENDING", "EDITOR"].join("_"); // 이 파일 안에서도 리터럴로 안 남긴다.
  const files = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx)$/.test(f));
  const hits: string[] = [];
  for (const f of files) {
    const raw = readFileSync(join(srcDir, f), "utf8"); // 주석 제거 없음 — 원문 그대로 본다.
    if (raw.includes(suffix)) hits.push(relative(srcDir, join(srcDir, f)));
  }
  assert.deepEqual(hits, [], `대기 접미사가 남았다 — 켜면 안 된다: ${hits.join(", ")}`);
});

/**
 * 🔴 [Fix round 1, 2026-09-04 검수 지적] **이 테스트는 raw 소스 스캔이라 화면별 분기를
 * 재지 못한다.** `RefundNotice`가 `variant`로 갈린 뒤(TermsConsent.tsx), "환불이 제한"·
 * "무료 미리보기"는 legacy 갈래에만 있고 chatPaywall 갈래는 다른 어휘("단순 변심 환불은
 * 제한"·"무료 대화")를 쓴다 — 두 문자열이 **파일 어딘가에 존재하기만 하면** 통과하는
 * `consent.includes(...)`로는, 점화 후 실제 렌더가 legacy 화면에서 그 문장을 잃어도
 * 절대 못 잡는다(둘 다 여전히 소스 파일 안에는 있으니까). 그래서 "존재하는 문자열이
 * 화면에 실제로 렌더되는가"는 vitest 쪽 렌더 테스트로 옮겼다 —
 * `TermsConsent.test.tsx`의 "17조 6항 요건" 계열. 이 파일(node --test)은 JSX를 못 그리므로
 * 여기 남는 것은 **화면과 무관하게 항상 지켜야 하는 것**뿐이다: 만족 보장 문구가 두
 * 갈래 어디에도 없어야 한다는 것 — 이건 raw 소스 스캔으로도 유효하다(어느 분기든
 * 존재하면 안 되는 것이라 "어딘가에 있으면 걸린다"가 정확히 맞는 판정이다).
 */
test("환불 문구는 귀책 보증까지만 — 만족 보장('마음에 안 들면')으로 확장 금지 (두 화면 어디에도)", () => {
  // 약관(TermsConsent §3-4b)이 청약철회 **제한**을 원용한다 — 결제 화면이 만족 보장을
  // 약속하면 약관과 모순되는 이중 메시지가 된다. 만족 보장 도입 = 약관 개정이 따르는 별도 결정.
  const consent = readFileSync(
    new URL("../../src/components/TermsConsent.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(consent.includes("전액 환불"), "귀책 보증(전액 환불)이 사라졌다 — 약관 8조 ②와 어긋난다");
  for (const banned of ["마음에", "만족", "이유 없이", "무조건"]) {
    assert.ok(
      !consent.includes(banned),
      `환불 문구가 만족 보장으로 확장됐다("${banned}") — 약관 개정 없이 금지`,
    );
  }
});

/**
 * 삭제한 보증 줄이 **상수 없이 하드코딩으로** 되살아나는 경로를 막는다
 * (같은 파일의 구조 비트 티저가 겪은 일 — 위 테스트 참조).
 */
test("페이월 게이트에 환불 문구가 되살아나지 않는다 (결제 시트가 단일 소스)", () => {
  const src = readFileSync(
    new URL("../../src/components/PaywallGate.tsx", import.meta.url),
    "utf8",
  );
  const code = src.replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}/g, ""); // 주석(묘비 포함) 제외
  assert.ok(!code.includes("환불"), "게이트에 환불 문구가 하드코딩됐다 — RefundNotice가 단일 소스다");
});
