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
import { readFileSync, readdirSync } from "fs";
import { join, dirname, relative } from "path";
import { fileURLToPath } from "url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagesDir = join(srcDir, "pages");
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

/**
 * [2026-08-05 편집장 결정 E2] 결제 화면에서 "평생/영구"를 뺀 대가로 약관이 종료 시나리오를
 * 책임진다. 이 조항이 사라지면 **"회사가 닫히면 내 책은?"에 다시 답이 없어진다.**
 */
test("약관이 서비스 종료 시나리오를 다룬다 (제13조)", () => {
  assert.match(termsProse, /제13조 \(서비스의 종료\)/, "서비스 종료 조항이 사라졌다");
  assert.match(termsProse, /30일 전까지/, "사전 통지 기간이 사라졌다");
  assert.match(termsProse, /1년이 지나지 않은 콘텐츠/, "종료 시 환불 대상 범위가 사라졌다");
});

/**
 * 🔴 [2026-08-05 당일 개정] "내려받아 보관할 수 있는 수단"을 신설 당일 다시 뺐다 —
 * 다운로드를 만들지 않기로 확정했는데 약관이 그것을 약속하고 있었다.
 * **지킬 생각이 없는 약속을 약관에 두는 것**은 결제 화면에서 "평생 소장"을 뺀 것과 같은
 * 잘못이고, 법적 구속력이 있어 더 나쁘다. 되살리는 조건은 하나 — 다운로드를 실제로 만들었을 때.
 */
test("약관이 제공하지 않는 것을 약속하지 않는다 — 다운로드 제공 문구 금지", () => {
  for (const banned of ["내려받아", "다운로드", "내려받을 수 있는 수단"]) {
    assert.ok(
      !termsProse.includes(banned),
      `약관에 "${banned}"가 있다 — 다운로드 기능이 없는데 약속하고 있다. 만든 뒤에 넣을 것`,
    );
  }
});

/**
 * 🔒 영수증 — 위 다운로드 가드와 **같은 사고의 세 번째 인스턴스**다.
 *
 * 처리방침 제2조가 "제공되지 않으면 결제 단계에서 **영수증 발송용으로** 직접 입력받습니다"라고
 * 고지하고 있었으나, 실제로는 **두 겹으로 거짓**이었다(2026-08-13 전수 확인):
 *   ① 결제 화면에 이메일 입력 필드가 없다 — 받는 이메일은 계정 생성용이고 용도가 다르다
 *   ② 메일을 보내는 코드가 리포 전체에 0건이다 (Supabase Auth의 비밀번호 재설정 메일은
 *      우리 코드가 아니고, 토스가 주는 영수증 URL도 저장·노출하지 않는다 — `receipt` 0건)
 *
 * 형제 이력: 약관의 "다운로드 제공"(위) · PreviewStory의 "PDF 발송용"(마케팅 감사 F3, PR#536).
 * 같은 실수가 세 번 났으므로 **말이 아니라 CI로** 막는다.
 *
 * 이 가드는 스스로 비켜난다 — 발송 코드를 실제로 만들면 통과하고, 그때 문구를 되살리면 된다.
 * 편집장 결정(2026-08-13): 영수증 발송은 **만들지 않고 고지를 내린다.**
 */
test("🔒 발송 수단이 0건인 동안 법정 문서가 '영수증 발송'을 약속하지 않는다", () => {
  const edgeRoot = join(srcDir, "..", "supabase", "functions");
  const wired = readdirSync(edgeRoot, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.ts$/.test(f) && !f.includes(".test.") && !f.includes("_versions"))
    .some((f) =>
      /resend|sendgrid|mailgun|nodemailer|postmark|sendEmail/i.test(
        readFileSync(join(edgeRoot, f), "utf8"),
      ),
    );
  if (wired) return; // 발송을 만들었다 — 이제 약속해도 된다

  for (const [name, doc] of [["처리방침", privacyProse], ["약관", termsProse]] as const) {
    const hit = doc.match(/영수증[^"]{0,20}?(발송|보내)/);
    assert.equal(
      hit,
      null,
      `${name}이 영수증 발송을 약속한다("${hit?.[0]}") — 메일 발송 코드가 0건이다. ` +
        `만든 뒤에 넣을 것(BACKLOG "영수증 발송" 항목 참조)`,
    );
  }
});

/**
 * 🔒 제8조 ③이 "아래 **제12조**의 문의처"로 환불 신청 경로를 지정한다.
 * 조를 앞에 끼워 넣어 번호가 밀리면 그 문장이 거짓이 된다 — 상호참조를 잠근다.
 */
test("환불 신청 경로의 상호참조가 실제 조 번호와 맞는다", () => {
  assert.match(termsProse, /환불은 아래 제12조의 문의처/);
  assert.match(termsProse, /제12조 \(분쟁의 해결 및 관할\)/,
    "제12조가 문의처 조항이 아니다 — 제8조 ③의 상호참조가 깨졌다");
});

test("결제 시점 환불 고지가 결제 모달에 배선돼 있다", () => {
  // 고지가 없으면 환불 제한 자체가 무효(17조 6항) — 컴포넌트가 실제로 소비되는지 확인한다.
  // producer만 있고 consumer 0건 = orphan = 실패.
  // [2026-08-30 Task 8] 결제 시트가 `PreviewStory` 인라인에서 `components/CheckoutSheet.tsx`로 옮겨졌다(2026-08-30 Task 8 — 챗 페이월이 같은 시트를 써야 해서. 근거는 그 파일 상단 주석).
  // 🔴 시트가 한 벌이라 이 검사도 한 곳이면 충분하다 — 되레 강해졌다: 챗 페이월에서 시작한
  //    결제도 **같은 파일**을 지나므로, 여기 고지가 살아 있으면 두 경로 모두 살아 있다.
  const sheet = readFileSync(join(pagesDir, "..", "components", "CheckoutSheet.tsx"), "utf8");
  // [Fix round 1, 2026-09-04] variant를 받게 되면서 호출부가 `<RefundNotice variant={variant} />`
  //    로 바뀌었다(레거시·챗 페이월 화면별 분기 — TermsConsent.tsx 주석 참조).
  assert.ok(sheet.includes("<RefundNotice"), "결제 모달에 RefundNotice가 렌더되지 않는다");
  assert.ok(
    sheet.includes("TermsAgreementCheckbox"),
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

// ── 🔴 L3 가드 — 수집 최소성이 깨지는 순간 CI가 막는다 ─────────────────────
//
// 왜 이게 테스트인가: 우리는 만 14세 미만 **법정대리인 동의 흐름을 만들지 않기로** 판단했다
// (설계 §7-A L3 · §8). 그 판단의 **유일한 근거는 "수집이 아이 이름 하나뿐"이라는 최소성**이다.
// 사진·음성·나이를 받기 시작하면 그 근거가 무너지고 L3를 반드시 재검토해야 한다.
//
// 문제는 이게 "할 일"이 아니라 **조건부 트리거**라는 것이다. 백로그에 적어두면
// 사진 업로드를 추가하는 사람이 그때 백로그를 읽을 이유가 없다. 그래서
// **조건이 충족되는 바로 그 순간 실패하는** 가드로 만든다.
//
// 동시에 처리방침 제2조("사진·영상·음성을 수집하지 않습니다" · "나이·생년월일을
// 수집하지 않습니다")도 같은 순간 **거짓이 된다** — 이 가드는 그 문장의 보증이기도 하다.

/** src/ 전체 소스. 법정 문서 본문과 이 테스트는 제외 — 거기엔 '사진'·'생년월일'이 설명으로 등장한다. */
const scanSources = (): Array<[string, string]> => {
  const skip = ["pages/PrivacyPolicy.tsx", "pages/Terms.tsx", "lib/legalDocs.test.ts"];
  return readdirSync(srcDir, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .map((f) => relative(srcDir, join(srcDir, f)))
    .filter((rel) => !skip.some((s) => rel.endsWith(s)))
    .map((rel) => [rel, readFileSync(join(srcDir, rel), "utf8")] as [string, string]);
};

/** 패턴에 걸린 파일:줄 목록 — 실패 메시지에 위치를 그대로 실어준다. */
/**
 * 이 가드가 지키는 것은 **사용자(아이·부모)에게서 무엇을 받는가**다.
 * 운영자 전용 화면은 그 대상이 아니다 — 계기판의 조회 구간 입력은 아이의 생년월일이
 * 아니라 "며칠부터 며칠까지 숫자를 볼까"이고, 아무것도 수집하지 않는다.
 *
 * ⚠️ 제외를 늘릴 때는 **"그 화면이 사용자로부터 수집하지 않는가"**를 근거로만 늘린다.
 *    "오탐이 성가시다"는 근거가 아니다 — 이 목록이 커질수록 가드는 프록시로 전락한다.
 */
/* 운영자 전용 화면 — 날짜 칸은 계기판 구간·할 일 마감이지 손님의 나이·생년월일이 아니다. [2026-10-11] 플래너가 계기판에서 따로 나왔다(/admin/planner). */
const OPERATOR_ONLY = ["pages/AdminDashboard.tsx", "pages/AdminPlanner.tsx"];

const findHits = (pattern: RegExp): string[] => {
  const hits: string[] = [];
  for (const [rel, src] of scanSources()) {
    if (OPERATOR_ONLY.some((p) => rel.endsWith(p))) continue;
    src.split("\n").forEach((line, i) => {
      if (pattern.test(line)) hits.push(`${rel}:${i + 1}  ${line.trim().slice(0, 90)}`);
    });
  }
  return hits;
};

const L3 = "→ 설계 §7-A L3 재검토 필수(만 14세 미만 법정대리인 동의) + 처리방침 제2조가 거짓이 된다.";

/**
 * [2026-10-10 편집장 승인 · L3 재검토] 아이 사진 주인공(선택)이 생겼다. 근거·결정:
 *  - 업계 관행 수준의 보호자 확인: 사진을 고르기 **전** 동의 창에서 «보호자(법정대리인)예요» 체크.
 *  - 원본은 저장하지 않는다: 폰에서 줄인 사진을 초상 생성 한 번에만 쓰고 즉시 지운다(`childPhotoStore`).
 *  - 처리방침 제2·3·5·8조가 사진 항목·즉시 파기·처리 위치(Modal, 미국)를 적는다.
 * 그래서 가드는 «사진 입력 0»에서 **«사진 입력은 이 한 곳 + 위 조건이 살아 있을 때만»**으로 바뀐다.
 * 다른 화면에 사진·파일 입력이 생기면 여전히 실패한다.
 */
const PHOTO_INPUT_ALLOWED = ["components/ChildPhotoSlot.tsx"];

test("🔴 L3: 사진·파일 입력은 아이 사진 칸 한 곳뿐이다", () => {
  const hits = findHits(/type=["']file["']|accept=["']image|capture=["']/)
    .filter((h) => !PHOTO_INPUT_ALLOWED.some((p) => h.startsWith(p)));
  assert.deepEqual(hits, [], `허용 밖에 사진/파일 입력이 생겼다.\n${hits.join("\n")}\n${L3}`);
});

test("🔴 L3: 아이 사진 칸은 보호자 동의 뒤에만 사진을 고르고, 원본을 저장하지 않는다", () => {
  const slot = readFileSync(join(pagesDir, "..", "components", "ChildPhotoSlot.tsx"), "utf8");
  assert.match(slot, /consentCheck/, "보호자 확인 체크가 사라졌다");
  assert.match(slot, /disabled=\{!checked\}/, "체크 전에도 사진 고르기가 눌린다");
  assert.ok(!/supabase|localStorage|indexedDB/.test(slot), "사진 칸이 원본을 어딘가에 저장한다");
  const gen = readFileSync(join(pagesDir, "..", "lib", "portraitGeneration.ts"), "utf8");
  assert.match(gen, /clearChildPhoto\(\)/, "초상 생성 뒤 사진을 지우지 않는다");
});

test("🔴 L3: 처리방침이 사진 항목·즉시 파기·처리 위치를 적는다", () => {
  const pp = readFileSync(join(pagesDir, "PrivacyPolicy.tsx"), "utf8");
  for (const must of ["아이의 얼굴 사진", "즉시 파기", "Modal Labs"]) assert.ok(pp.includes(must), `처리방침에 «${must}»가 없다`);
});

test("🔴 L3: 음성 수집(마이크·녹음·STT) 수단이 없다", () => {
  // ⚠️ 재생(new Audio·TTS)은 수집이 아니므로 제외. **캡처 API만** 본다.
  // BACKLOG의 v2 항목 "질문 음성읽기 STT"가 여기 걸리도록 SpeechRecognition을 포함한다.
  const hits = findHits(/getUserMedia|MediaRecorder|SpeechRecognition/);
  assert.deepEqual(hits, [], `음성 수집 수단이 생겼다.\n${hits.join("\n")}\n${L3}`);
});

test("🔴 L3: 나이·생년월일 입력 수단이 없다", () => {
  const hits = findHits(/type=["']date["']|birthDate|birthday|생년월일/);
  assert.deepEqual(hits, [], `나이/생년월일 입력이 생겼다.\n${hits.join("\n")}\n${L3}`);
});

// ── [ADR-0026] 소셜 로그인 수집 항목 ↔ 코드 정합 ────────────────────────────
// 설계검토 지적: 이 변경을 잡는 CI 가드가 **한 건도 없었다**. 제2조는 "이 목록이 전부"라고
// 선언하므로, 코드가 카카오로 받는 항목이 늘면 그 문장이 즉시 거짓이 된다.

test("[ADR-0026] 카카오 로그인이 코드에 있으면 처리방침이 그 수집·이전을 적는다", () => {
  const wired = /linkIdentity|signInWithOAuth/.test(
    readFileSync(join(pagesDir, "PreviewStory.tsx"), "utf8"),
  );
  if (!wired) return; // 배선이 없으면 적을 것도 없다
  assert.match(privacyProse, /카카오/, "제2조 수집 항목표에 카카오가 없다 — '이 목록이 전부'가 거짓이 된다");
  assert.match(privacyProse, /회원번호/, "카카오가 주는 식별자(회원번호)가 항목에 없다");
  assert.match(
    privacyProse,
    /주식회사 카카오/,
    "제5조 처리 위탁·이전 표에 카카오가 없다 — 제3자 제공을 고지하지 않은 상태다",
  );
});

/**
 * 🔴 [ADR-0053 2026-09-03] **이 계약을 뒤집지 않고 «양쪽 다 있어야 한다»로 좁혔다.**
 *
 * 옛 계약은 `"결제 단계의 계정 만들기 또는 로그인 시"`가 **없을 것**을 요구했다. 근거는
 * ADR-0026이 로그인을 창작 진입으로 앞당겼으므로 «결제 단계»는 낡은 서술이라는 것이었다.
 * ADR-0053이 그 벽을 다시 결제 앞으로 옮기므로, **그 문장이 이제 참이 된다** —
 * 옛 검사를 그대로 두면 사실을 적는 것이 CI 위반이 된다.
 *
 * 그렇다고 지우면 원래 지키려던 것(«문서가 코드보다 뒤처지면 그 기간이 위반이다»)이 사라진다.
 * 그래서 지키려던 것만 남긴다 — 처리방침이 **두 문안을 모두 갖고 플래그로 갈라야 한다.**
 * 하나만 있으면 어느 쪽이든 한 상태에서 문서가 거짓이 된다.
 */
test("[ADR-0026·0053] 이메일 수집 시점이 로그인 벽 위치를 따라간다", () => {
  assert.match(
    privacyProse,
    /동화책 만들기\(대화\) 시작 시 계정 만들기 또는 로그인 시/,
    "플래그 OFF 문안(창작 진입)이 없다 — 오늘의 라이브가 거짓이 된다",
  );
  assert.match(
    privacyProse,
    /결제 단계의 계정 만들기 또는 로그인 시/,
    "플래그 ON 문안(결제 단계)이 없다 — 켜는 순간 문서가 거짓이 된다",
  );
  assert.match(
    privacyProse,
    /isChatPaywallCopyEnabled\(\)/,
    "두 문안이 플래그로 갈리지 않는다 — 한쪽이 죽은 문장이면 둘 다 적은 의미가 없다",
  );
});

test("🔴 [ADR-0053] 「보호자가 수행하는 것을 전제」를 강제 장치로 읽히게 두지 않는다", () => {
  // 계정 생성은 소셜 1탭으로도 가능하므로 시스템이 «보호자가 한다»를 강제하지 못한다.
  // 강제하는 자리는 결제 앞의 부모 게이트이고, 그것을 함께 적어야 «전제» 한 줄이
  // 실제보다 강한 보장으로 읽히지 않는다(ADR-0053 R3).
  assert.match(
    privacyProse,
    /보호자 확인 절차/,
    "제8조에 부모 게이트 문장이 없다 — «전제»만 남으면 문서가 실제보다 강한 보장을 한다",
  );
});
