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
 * [점화 Phase 1 Task 3, 2026-09-04] **편집장이 5종 편집장-대기 문구를 확정했다.**
 * 그 시점부터 그 접미사는 "아직 확정 전이라 켜면 안 된다"는 경보다 — 코드에 하나라도
 * 남아 있으면 두 플래그(`VITE_CHAT_PAYWALL_Q3`/`CHAT_PAYWALL_Q3`)를 켜는 순간 미확정
 * 문구가 라이브에 뜬다. `src/` 전체를 본다 — 상수 정의(`paywallCopy.ts`)뿐 아니라
 * 소비처(`StoryStudio.tsx`)에서 리터럴로 다시 붙는 경로까지 함께 잡기 위해서다.
 *
 * 주석은 걷어내고 본다 — 이 상수가 왜/언제 사라졌는지 설명하는 여러 파일의 WHY 주석이
 * 그 접미사를 문자 그대로 인용한다(이 파일 자신도 포함, 아래 skip 목록). 주석까지 잡으면
 * 이 가드는 자기 자신과 그 설명 주석들에 걸려 항상 빨간불이다 — `legalDocs.test.ts`의
 * "주석은 반드시 지운다" 규율과 같은 이유.
 */
function stripComments(src: string): string {
  let out = "", i = 0;
  while (i < src.length) {
    if (src.startsWith("//", i)) { const j = src.indexOf("\n", i); i = j < 0 ? src.length : j; }
    else if (src.startsWith("/*", i)) { const j = src.indexOf("*/", i); i = j < 0 ? src.length : j + 2; }
    else { out += src[i]; i++; }
  }
  return out;
}

test("[점화] 편집장 대기 접미사(_PENDING_EDITOR)가 src/ 코드에 0건이다", () => {
  const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
  // 이 파일 자신은 제외 — 위 설명·이 테스트 이름 자체가 그 접미사를 리터럴로 인용한다.
  const self = "lib/paywallCopy.test.ts";
  const suffix = ["_PENDING", "EDITOR"].join("_"); // 이 파일 안에서도 리터럴로 안 남긴다.
  const files = readdirSync(srcDir, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .filter((f) => relative(srcDir, join(srcDir, f)) !== self);
  const hits: string[] = [];
  for (const f of files) {
    const code = stripComments(readFileSync(join(srcDir, f), "utf8"));
    if (code.includes(suffix)) hits.push(relative(srcDir, join(srcDir, f)));
  }
  assert.deepEqual(hits, [], `대기 접미사가 남았다 — 켜면 안 된다: ${hits.join(", ")}`);
});

test("환불 문구는 귀책 보증까지만 — 만족 보장('마음에 안 들면')으로 확장 금지", () => {
  // 약관(TermsConsent §3-4b)이 청약철회 **제한**을 원용한다 — 결제 화면이 만족 보장을
  // 약속하면 약관과 모순되는 이중 메시지가 된다. 만족 보장 도입 = 약관 개정이 따르는 별도 결정.
  const consent = readFileSync(
    new URL("../../src/components/TermsConsent.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(consent.includes("전액 환불"), "귀책 보증(전액 환불)이 사라졌다 — 약관 8조 ②와 어긋난다");
  assert.ok(consent.includes("환불이 제한"), "청약철회 제한 표시가 사라졌다 — 17조 6항 요건 ①");
  assert.ok(consent.includes("무료 미리보기"), "시험 사용 안내가 사라졌다 — 17조 6항 요건 ②");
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
