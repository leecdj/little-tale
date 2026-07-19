/**
 * legalDocs.test.ts — 법정 문서 불변식 정적 가드.
 *
 * 왜 소스 정적 검사인가: 약관·처리방침은 **문구 자체가 산출물**이라 런타임 로직이 없다.
 * 잘못된 문장이 들어가도 typecheck·렌더 테스트는 전부 통과한다 — 법적으로만 틀린다.
 * 그래서 "쓰면 안 되는 문장"과 "반드시 있어야 하는 문장"을 CI에 못박는다.
 *
 * 근거: docs/superpowers/specs/2026-07-18-legal-pages-and-storage-access-design.md
 *   §6 처리방침 ↔ 코드 대조표 · §3-4b 환불 고지 · 🔒 미리보기 수량 불변식
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const pagesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "pages");
const privacy = readFileSync(join(pagesDir, "PrivacyPolicy.tsx"), "utf8");
const terms = readFileSync(join(pagesDir, "Terms.tsx"), "utf8");

/**
 * 주석만 걷어낸 소스 — 이게 "문서에 실린 문구"의 근사치다.
 *
 * ⚠️ JSX 태그는 지우지 않는다. 표 데이터가 `rows={[...]}` 처럼 **속성 안**에 있어서
 * `<[^>]+>` 로 태그를 지우면 국외이전 수신자 같은 본문 사실까지 통째로 사라진다
 * (이 가드를 처음 짤 때 실제로 그렇게 오탐이 났다).
 *
 * 주석은 반드시 지운다 — 이 파일과 페이지 상단 주석이 "쓰면 안 되는 문장"을
 * 설명 목적으로 그대로 인용하고 있어서, 안 지우면 금지어 검사가 자기 자신에 걸린다.
 */
const prose = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

const privacyProse = prose(privacy);
const termsProse = prose(terms);

// ── §6: 절대 쓰지 않기로 한 문장 ────────────────────────────────────────────

test("❌ '법정대리인의 동의를 받습니다' 류를 쓰지 않는다 (동의 흐름이 코드에 0건)", () => {
  // 코드에 법정대리인 동의 흐름이 없으므로 이 문장은 거짓이다.
  // 실제 구조("계정 개설·결제는 보호자가 수행하는 것을 전제")로만 기술한다.
  assert.ok(!/법정대리인의?\s*동의를\s*받/.test(privacyProse + termsProse));
});

test("❌ '미열람 시 7일 내 환불' 조항을 쓰지 않는다 (결제 즉시 전체 열람 = 죽은 조항)", () => {
  assert.ok(!/미열람/.test(termsProse));
  assert.ok(!/7일\s*(이내|내)에?\s*환불/.test(termsProse));
});

// ── 🔒 불변식: 약관에 무료 미리보기 수량을 숫자로 박지 않는다 ──────────────

test("🔒 약관의 '미리보기' 언급 주변에 페이지 수 숫자가 없다", () => {
  // 수량을 박으면 FREE_PREVIEW_PAGES 변경이 약관 개정이 되어 LEGAL_VERSION이 오르고,
  // 전 유저 재동의가 발생한다(결제 전환율 직격). 수량은 서비스 화면이 진실이다.
  const contexts = termsProse.match(/.{0,60}미리보기.{0,60}/g) ?? [];
  assert.ok(contexts.length > 0, "약관에 무료 미리보기 언급이 있어야 한다(17조 6항 요건 2의 근거)");
  for (const ctx of contexts) {
    assert.ok(!/\d+\s*(페이지|장)/.test(ctx), `미리보기 수량이 약관에 박혔다: ${ctx.trim()}`);
  }
});

test("🔒 약관에 '표지 + N페이지' 류 표현이 없다", () => {
  assert.ok(!/표지.{0,6}\d+\s*(페이지|장)/.test(termsProse));
});

// ── §6: 반드시 있어야 하는 사실 (코드로 참인 문장) ─────────────────────────

test("처리방침이 §1-1 수집 실측을 기재한다", () => {
  assert.match(privacyProse, /작가 표기/); // 아이 이름의 수집 목적
  assert.match(privacyProse, /사진/); // 사진 미수집
  assert.match(privacyProse, /생년월일/); // 나이 미수집
  assert.match(privacyProse, /IP 주소/); // tts_usage 기록
});

test("처리방침이 §1-2 국외 이전 수신자 4곳을 모두 기재한다", () => {
  for (const receiver of ["OpenAI", "Google", "Typecast", "Supabase"]) {
    assert.ok(privacyProse.includes(receiver), `국외 이전 수신자 누락: ${receiver}`);
  }
  assert.match(privacyProse, /인도/); // Supabase 뭄바이 리전
});

test("처리방침이 §1-4 고아 자산·미삭제 음성을 사실대로 기재한다", () => {
  // 어떤 삭제 루틴으로도 도달 불가한 자산이 남는다 — 숨기지 않고 적는다.
  assert.match(privacyProse, /함께 삭제되지 않고 남습니다/);
  // story-tts는 executor:'server'로 deferredToServer에 쌓일 뿐 실제 삭제 루틴이 0건이다
  // (storyPersistence.ts:233 · 유일한 소비처는 MyLibrary의 console.info).
  // 따라서 "삭제 시 음성도 지워진다"고 쓰면 거짓이다 — 음성이 잔존 목록에 있어야 한다.
  assert.match(privacyProse, /읽어주기 음성 파일과/);
});

test("처리방침이 '삭제 시 음성 파일도 삭제된다'고 주장하지 않는다", () => {
  // 회귀 방지 — 실제로 지우는 건 DB row와 삽화(story-images)뿐이다.
  assert.ok(!/기록과 삽화·음성 파일이 삭제/.test(privacyProse));
});

test("처리방침이 법정대리인 동의 대신 '보호자 전제' 구조를 기술한다", () => {
  assert.match(privacyProse, /보호자가 수행하는 것을 전제/);
});

// ── §3-4b: 환불 고지 (전상법 17조 6항 요건 1) ──────────────────────────────

test("약관이 청약철회 제한의 법적 근거를 명시한다", () => {
  assert.match(termsProse, /제17조 제2항 제5호/);
  assert.match(termsProse, /청약철회가 제한/);
});

test("약관이 사업자 귀책 시 전액 환불을 명시한다", () => {
  assert.match(termsProse, /전액 환불/);
});

test("결제 시점 환불 고지가 결제 모달에 배선돼 있다", () => {
  // 고지가 없으면 환불 제한 자체가 무효(17조 6항) — 컴포넌트가 실제로 소비되는지 확인한다.
  // producer만 있고 consumer 0건 = orphan = 실패.
  const preview = readFileSync(join(pagesDir, "PreviewStory.tsx"), "utf8");
  assert.ok(preview.includes("<RefundNotice />"), "결제 모달에 RefundNotice가 렌더되지 않는다");
  assert.ok(
    preview.includes("TermsAgreementCheckbox"),
    "결제 모달에 약관 동의 체크박스가 배선되지 않았다",
  );
});

test("동의 체크박스가 실제 문서로 링크한다 (맨 텍스트 금지)", () => {
  const consent = readFileSync(
    join(pagesDir, "..", "components", "TermsConsent.tsx"),
    "utf8",
  );
  assert.match(consent, /to="\/terms"/);
  assert.match(consent, /to="\/privacy"/);
});

// ── 라우팅 ────────────────────────────────────────────────────────────────

test("/privacy · /terms 라우트가 App에 등록돼 있다", () => {
  const app = readFileSync(join(pagesDir, "..", "App.tsx"), "utf8");
  assert.match(app, /path="\/privacy"/);
  assert.match(app, /path="\/terms"/);
});
