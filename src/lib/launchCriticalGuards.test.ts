/**
 * launchCriticalGuards.test.ts — **이미 고쳐진 것이 다시 깨지는 걸 막는다** (TST 감사 2026-07-31)
 *
 * ## 왜 이 파일이 필요한가
 * testing 감사에서 나온 판정: 이 리포의 테스트 문화는 강하다(5,651건 전수 통과·fix 커밋
 * 80%가 테스트 동반). 공백은 "테스트가 없다"가 아니라 **"사고를 겪고 고친 배선을 잠근 것이
 * 없다"** 였다. 아래 5개는 전부 **실제 사고가 났거나 런칭 차단 조건으로 등재된 지점**이고,
 * 지금 코드에는 올바르게 들어가 있지만 **리팩터 한 번이면 조용히 사라진다.**
 *
 * ## 방식 — 소스 가드
 * 이 리포의 관례를 따른다(`claimStory.test.ts` 참조): "네트워크를 태우는 유닛테스트는
 * 이 리포에 없다." supabase 호출을 모킹하는 대신 **소스 텍스트로 배선을 잠근다.**
 * 약한 검증처럼 보이지만 이 다섯 건이 깨진 방식은 전부 "한 줄이 사라짐"이었다 —
 * 소스 가드가 정확히 그것을 잡는다.
 *
 * ⚠️ 리팩터로 표현이 바뀌어 이 테스트가 실패하면, **먼저 계약이 여전히 지켜지는지 확인**하고
 *    지켜진다면 앵커 문자열만 갱신하라. 계약을 지우려고 테스트를 지우지 말 것.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const lib = (f: string) => readFileSync(join(here, f), "utf8");
const at = (...p: string[]) => readFileSync(join(here, "..", ...p), "utf8");

/** 주석을 걷어낸 본문 — 계약이 "주석에만" 남아 있는 상태를 통과로 읽지 않기 위해. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/** 리포 루트 기준 경로 — Edge 함수처럼 `src/` 밖을 읽을 때. */
const repo = (...p: string[]) => readFileSync(join(here, "..", "..", ...p), "utf8");

// ── 위험 0 (결제 복구 · 2026-08-14) ───────────────────────────────
// toss-webhook은 "돈은 나갔는데 책이 안 열림"의 **유일한 복구 경로**다. 그 함수의 응답 규약이
// 깨지면 복구가 조용히 죽는다.
//
// **4xx 금지** — Toss는 200이 아닌 응답을 재시도한다. 이 함수가 읽는 건 `data.paymentKey`
// 하나뿐이라, paymentKey를 안 싣는 이벤트(`DEPOSIT_CALLBACK` 등)를 하나라도 구독하면
// 4xx가 나가고 **무한 재시도**가 된다. 잘못된 바디는 재시도해도 영원히 잘못된 바디다.
//
// ⚠️ **레이트리밋 단언은 뺐다**(2026-08-14 되돌림). 넣었다가 제거했는데, IP 축이 XFF 첫 홉이라
//    스푸핑 가능해 공격자가 Toss와 **같은 버킷**을 공유시켜 진짜 재시도를 429로 막을 수 있었다.
//    자세한 근거는 `toss-webhook/index.ts` 상단 주석. 그래서 지금은 **무제한이 의도된 상태**이고,
//    가드가 `guardPaidCall` 존재를 요구하면 옳은 상태를 빨갛게 만든다.
// 🚫 IP·global 축 레이트리밋을 다시 넣지 말 것 — 재도입 조건은 **위조 불가한 축**(웹훅 서명)이다.
test("[위험0] toss-webhook은 4xx를 뱉지 않는다 (Toss 재시도 루프 방지)", () => {
  const src = stripComments(repo("supabase", "functions", "toss-webhook", "index.ts"));

  // ⚠️ **4xx만 본다.** 5xx는 의도된 재시도 유도다 — 바디를 못 읽은 경우가 그것이고,
  //    그때 200으로 끝내면 정상 이벤트를 영구히 잃는다. 405는 바디를 안 읽는 경로라 예외.
  const statuses = [...src.matchAll(/status:\s*(\d{3})/g)].map((m) => Number(m[1]));
  const bad = statuses.filter((s) => s >= 400 && s < 500 && s !== 405);
  assert.deepEqual(bad, [],
    `toss-webhook이 4xx(${bad.join(",")})를 반환한다 — Toss는 200 외를 재시도하므로, ` +
    `paymentKey 없는 이벤트를 구독하는 순간 무한 재시도가 된다. jsonOk({ignored:true})로 종결할 것`);

  // 바디를 못 읽은 경우는 **반드시 재시도 유도**여야 한다(200이면 정상 결제를 잃는다).
  // ⚠️ 단순히 "파일 어딘가에 500이 있다"로 재면 안 된다 — 다른 500(원장 조회 실패 등)이
  //    있어서 항상 통과한다(2026-08-14 돌연변이 검증에서 실제로 안 잡혔다).
  //    **그 경로의 응답 본문**을 앵커로 잡아 그 근처에 500이 있는지 본다.
  const bodyFail = src.indexOf('"body read failed"');
  assert.ok(bodyFail > 0,
    "바디 읽기 실패 경로의 응답 본문 앵커가 사라졌다 — 경로가 바뀌었는지 확인할 것");
  assert.match(src.slice(bodyFail, bodyFail + 200), /status:\s*5\d{2}/,
    "바디 읽기 실패가 5xx로 끝나지 않는다 — 일시 오류(스트림 절단 등)로 도착한 정상 결제 " +
    "이벤트가 재시도 없이 영구히 사라진다");
});

// ── 위험 1 (점수 20) ─────────────────────────────────────────────
// 런칭 차단 조건 #3. 새 이야기가 **돈 낸 책 row를 덮어쓰면**, 그 뒤 409 already_paid가
// 잠금을 풀어 **두 번째 책이 공짜**가 된다. 근거: 2026-07-30-payment-account-flow.md §B P0-4
//
// 🔴 [2026-08-02 강화] 옛 계약은 "재사용 쿼리에 `payment_status='unpaid'` 필터가 있을 것"이었다.
// 재사용 자체를 없앴으므로(감사 §F-③A 선행 ② 잔여) 그 필터는 검사할 대상이 사라졌다.
// **약화가 아니라 강화다** — 필터는 "위험한 재사용만" 걸러냈지만, 재사용이 없으면
// 남의 row를 덮어쓰는 일 자체가 구조적으로 불가능하다. 그래서 검사 대상을
// "필터의 존재"에서 **"재사용 조회의 부재"**로 올린다.
test("[위험1] 새 이야기는 남의 row를 절대 재사용하지 않는다 (두 번째 책 무료 방지)", () => {
  const src = stripComments(lib("storyPersistence.ts"));
  const fnStart = src.indexOf("export async function createInProgressStory");
  assert.ok(
    fnStart > 0,
    "createInProgressStory를 찾지 못했다 — 재사용 없는 생성 함수가 사라졌거나 이름이 바뀌었다",
  );
  // 같은 파일의 다음 export까지 번지지 않도록 함수 본문 구간만 본다.
  const fnEnd = src.indexOf("export async function", fnStart + 10);
  const body = src.slice(fnStart, fnEnd > 0 ? fnEnd : undefined);

  assert.doesNotMatch(
    body,
    /\.select\([^)]*\)[\s\S]*?\.eq\(\s*['"]status['"]\s*,\s*['"]in-progress['"]\s*\)/,
    "기존 in-progress row를 조회한다 — 재사용이 되살아났다. 그 순간 A를 만들다 나간 뒤 B를 " +
      "시작하면 B가 A의 row를 덮어쓰고(감사 P0-2), 결제된 row를 집으면 두 번째 책이 무료가 된다",
  );
  // 생성은 반드시 남아 있어야 한다 — 조회도 없고 insert도 없으면 저장 자체가 죽는다.
  assert.match(body, /\.insert\(/, "insert가 없다 — 새 이야기가 DB에 만들어지지 않는다");
});

// ── 위험 2 (점수 16) ─────────────────────────────────────────────
// 위 필터의 **역계약**. loadInProgress는 결제 상태 복원이 소비자라 paid row를 찾아야 한다.
// "같은 필터를 여기 넣지 말 것"이 주석에만 있어 복붙 한 번이면 깨진다.
test("[위험2] loadInProgress에는 그 필터가 없어야 한다 (결제 상태 복원이 죽는다)", () => {
  const src = stripComments(lib("storyPersistence.ts"));
  const fnStart = src.indexOf("export async function loadInProgress");
  assert.ok(fnStart > 0, "loadInProgress를 찾지 못했다");
  const fnEnd = src.indexOf("export ", fnStart + 10);
  const body = src.slice(fnStart, fnEnd > 0 ? fnEnd : undefined);

  assert.doesNotMatch(
    body,
    /\.eq\(\s*['"]payment_status['"]/,
    "loadInProgress에 payment_status 필터가 들어갔다 — paid 책의 결제 상태 복원이 죽어 재열람 시 다시 잠긴다",
  );
});

// ── 위험 3 (점수 15) ─────────────────────────────────────────────
// 보안 감사 2026-07-28 P1-1. Authorization이 publishable 키로 되돌아가면 서버가 호출자를
// 식별할 수 없고, paid storyId 하나가 **범용 게이트 토큰**이 된다(그 사고로 도입된 모듈이다).
test("[위험3] buildEdgeHeaders는 Authorization에 세션 JWT를, apikey에만 publishable 키를 싣는다", () => {
  const src = stripComments(lib("edgeHeaders.ts"));

  assert.match(src, /headers\.Authorization\s*=\s*`Bearer \$\{token\}`/,
    "Authorization에 세션 access_token을 싣는 줄이 사라졌다 — 서버가 호출자를 식별할 수 없다");
  assert.match(src, /getSession\(\)/,
    "세션 조회가 사라졌다 — 토큰 출처가 바뀌었다");

  // publishable 키가 Authorization 쪽으로 새지 않는지: 키 변수는 apikey에만 대입돼야 한다.
  const authLine = src.split("\n").find((l) => l.includes("headers.Authorization")) ?? "";
  assert.doesNotMatch(authLine, /PUBLISHABLE|anonKey|apikey/i,
    "Authorization에 publishable 키가 실렸다 — 전 방문자가 공유하는 키라 소유권 검증이 불가능해진다");
});

// ── 위험 3-b (레이트리밋 계정 축 · 2026-08-14) ─────────────────────
// 모듈이 옳아도 **호출부가 안 쓰면** 소용이 없다. publishable 키는 JWT가 아니라(점 분절 1개)
// 서버 `actorFromAuthHeader`가 null을 반환하고, 레이트리밋이 계정(`usr:`) 대신 **IP 축**으로
// 폴백한다. CGNAT(한국 모바일) 뒤에서는 `llm-chat` 10분 창 60콜을 여럿이 나눠 쓰게 되어
// 챗 1세션이 15~25콜인 이 제품에선 **같은 IP 3명째부터 무고하게 막힌다**.
//
// ⚠️ generate-tts 4곳은 **의도적으로 제외**한다 — TTS는 자체 회로(`acquireTtsAttempt`)가
//    "허가 즉시 fetch"를 요구해 그 사이에 await를 넣을 수 없다. 그 전환은 결제 게이트
//    작업과 한 묶음이다(BACKLOG "[결제] generate-tts에 결제 검증을 넣는다" ①단계).
test("[위험3-b] llm-chat·llm-book 호출부가 publishable 키를 Authorization에 싣지 않는다", () => {
  const targets: Array<[string, string]> = [
    ["StoryStudio(챗 본체)", at("pages", "StoryStudio.tsx")],
    // [2026-10-10] Q1 워밍업은 `HomePage`에서 `useStoryStart` 훅으로 옮겨졌다(랜딩 · /quest 공용).
    ["useStoryStart(Q1 워밍업)", at("hooks", "useStoryStart.ts")],
    ["q1VoicePrefetch(선합성)", lib("q1VoicePrefetch.ts")],
  ];
  for (const [name, raw] of targets) {
    const src = stripComments(raw);
    const leaked = src
      .split("\n")
      .filter((l) => /Authorization/.test(l) && /PUBLISHABLE|Bearer \$\{key\}/.test(l));
    assert.deepEqual(leaked, [],
      `${name}에서 publishable 키가 Authorization으로 돌아갔다 — 레이트리밋이 IP 축으로 폴백해 ` +
      `CGNAT 뒤 사용자가 남의 사용량으로 막힌다. headers는 buildEdgeHeaders()로.`);
    assert.match(src, /buildEdgeHeaders\s*\(/,
      `${name}에서 buildEdgeHeaders 호출이 사라졌다 — 세션 JWT가 안 실리면 계정 축이 죽는다`);
  }
});

// ── 위험 4 (점수 15) ─────────────────────────────────────────────
// 2026-07-31 실제 사고: 소셜 가입자의 약관 동의 기록이 0건이었다(ADR-0028).
// 원인은 호출부가 이메일 가입·결제 2곳뿐이었던 것. 경로가 다시 줄면 같은 법적 리스크가 재발한다.
test("[위험4] 동의 기록(recordTermsAgreement)이 가입·결제·리다이렉트 복귀 3경로에 모두 배선돼 있다", () => {
  const callers: Array<[string, string]> = [
    ["이메일 가입", at("pages", "Login.tsx")],
    // [2026-08-30 Task 8] 결제 시트가 `PreviewStory` 인라인에서 `components/CheckoutSheet.tsx`로 옮겨졌다(2026-08-30 Task 8 — 챗 페이월이 같은 시트를 써야 해서. 근거는 그 파일 상단 주석).
    // 경로를 옮겨 적는 이유: 이 가드가 지키는 것은 "결제 경로에 동의 기록이 있다"이지
    // "PreviewStory에 있다"가 아니다. 시트가 한 벌이 되면서 **두 화면(미리보기·챗 페이월)의
    // 결제가 이 한 파일을 통과**하므로, 여기만 지키면 두 경로가 함께 지켜진다.
    ["결제 시트", at("components", "CheckoutSheet.tsx")],
    ["소셜 리다이렉트 복귀", at("hooks", "usePendingTermsConsent.ts")],
  ];
  for (const [name, src] of callers) {
    assert.match(stripComments(src), /recordTermsAgreement\s*\(/,
      `${name} 경로에서 recordTermsAgreement 호출이 사라졌다 — 그 경로 가입자의 동의 기록이 0건이 된다(ADR-0028)`);
  }
});

// ── 위험 5 (점수 12) ─────────────────────────────────────────────
// 계측은 본 흐름을 절대 죽이지 않는다는 계약. ai-quality 감사(AIQ-P0-002·003)가
// 여기에 스테이지를 **추가할 예정**이라 그 전에 계약을 잠가 둔다.
test("[위험5] trackFunnel은 실패를 삼킨다 — 계측이 본 흐름을 죽이지 않는다", () => {
  const src = stripComments(lib("funnelClient.ts"));
  const fnStart = src.indexOf("export function trackFunnel");
  assert.ok(fnStart > 0, "trackFunnel을 찾지 못했다");
  const body = src.slice(fnStart);

  assert.match(body, /try\s*\{/, "trackFunnel 본문의 try가 사라졌다 — 동기 예외가 호출부로 샌다");
  assert.match(body, /catch/, "catch가 사라졌다 — 계측 실패가 본 흐름을 죽인다");
  // 비동기 경로도 삼켜야 한다: `.then(onOk, onErr)`의 **두 번째 인자**가 rejection 핸들러다.
  // (`.then(...)` 한 인자만 있으면 rejection이 안 잡혀 unhandled가 된다.)
  const hasRejectionHandler =
    /\.then\(\s*\(\)\s*=>\s*undefined\s*,\s*\(\)\s*=>\s*undefined\s*\)/.test(body) ||
    /\.catch\(/.test(body);
  assert.ok(
    hasRejectionHandler,
    "비동기 invoke의 rejection 처리가 사라졌다 — unhandled rejection이 된다",
  );
  // trackFunnel은 값을 돌려주지 않는다(호출부가 await하도록 유도되면 본 흐름이 계측을 기다린다).
  assert.match(src.slice(fnStart, fnStart + 120), /:\s*void\s*\{/,
    "trackFunnel의 반환 타입이 void가 아니다 — 호출부가 await하면 계측이 본 흐름을 지연시킨다");
});

// ── 위험 6 (계측 배선) ───────────────────────────────────────────
// 2026-07-31 추가. 이 네 스테이지가 사라지면 docs/DASHBOARD.md의 쿼리가 **조용히 0을 반환**한다.
// 계측은 실패를 삼키도록 설계돼 있어(계약) 화면은 멀쩡한데 숫자만 안 는다 — 그래서 가드가 필요하다.
test("[위험6] 계기판 스테이지 4종이 배선돼 있다 (사라지면 대시보드가 조용히 0이 된다)", () => {
  const server = stripComments(at("..", "supabase", "functions", "generate-story-pages", "index.ts"));
  for (const stage of ["book_authored", "book_llm_fallback_checksum", "book_llm_fallback_nodata", "book_completed"]) {
    // [차원화 2026-08-04] 이 넷은 이제 시장(책 언어)을 함께 싣는다 — `bumpFunnel("x", {…})`.
    // 인자 뒤를 열어 두는 이유: 축이 더 붙어도 **배선 존재**라는 이 가드의 의도는 그대로다.
    assert.ok(new RegExp(`bumpFunnel\\("${stage}"[),]`).test(server),
      `서버 계측 ${stage}가 사라졌다 — 책 품질 경로 분해가 불가능해진다(docs/DASHBOARD.md ③)`);
    // 언어 축이 빠지면 "영어 책은 몇 %가 폴백인가"를 못 본다 = 글로벌 판단 근거 상실.
    assert.ok(new RegExp(`bumpFunnel\\("${stage}", \\{ bookLang:`).test(server),
      `서버 계측 ${stage}에 bookLang 축이 없다 — "번역할 가치가 있나"를 볼 수 없다`);
  }

  const preview = stripComments(at("pages", "PreviewStory.tsx"));
  // [2026-08-04] `pdf_downloaded`를 이 목록에서 뺐다 — PDF 기능 자체를 걷어냈으므로
  // "발화가 사라지면 안 된다"는 계약이 더 이상 성립하지 않는다(이벤트 키는 과거 구간
  // 표시를 위해 `funnelClient.ts`에 은퇴 표시와 함께 남아 있다). 이 가드가 지키는 것은
  // **살아 있는 기능의 계측**이지 키의 존재가 아니다.
  for (const stage of ["preview_reached", "image_retry_clicked", "share_created", "error_shown"]) {
    assert.ok(preview.includes(`trackFunnel("${stage}")`),
      `프런트 계측 ${stage}가 사라졌다 — 전환율 분모 또는 가치 실현·실패 신호를 잃는다`);
  }

  assert.ok(stripComments(at("pages", "StoryStudio.tsx")).includes(`trackFunnel("game_started")`),
    "game_started가 사라졌다 — game_skipped와 짝이라 한쪽만 있으면 비율을 못 읽는다");
  assert.ok(stripComments(at("components", "games", "GameStage.tsx")).includes(`trackFunnel("game_skipped")`),
    "game_skipped가 사라졌다 — 24슬롯이 몰입인지 방해물인지 판정 불가");
  // [ADR-0042] 오퍼 퍼널 — offered가 분모, started/declined가 분자. 하나라도 빠지면 수락률을 못 읽는다.
  for (const stage of ["game_offered", "game_declined"]) {
    assert.ok(stripComments(at("pages", "StoryStudio.tsx")).includes(`trackFunnel("${stage}")`),
      `${stage}가 없다 — 게임 제안 퍼널(제안→수락/거절)이 분모 또는 분자를 잃는다`);
  }

  // 광고별 분해: 출처 캡처가 landing_view **보다 먼저** 와야 첫 단계부터 광고별로 갈린다.
  const home = stripComments(at("pages", "HomePage.tsx"));
  const iCapture = home.indexOf("captureFunnelSource(");
  const iLanding = home.indexOf("trackFunnel('landing_view')");
  assert.ok(iCapture > 0, "captureFunnelSource 호출이 사라졌다 — 광고별 퍼널 분해가 통째로 안 된다");
  assert.ok(iCapture < iLanding,
    "출처 캡처가 landing_view보다 뒤에 있다 — 광고별 퍼널의 **분모**만 출처 없이 집계된다");

  // [차원화 2026-08-04] 옛 계약은 "접미사 붙은 이름(`suffixed`)을 보낸다"였다. 축이
  // 실컬럼이 됐으므로 계약을 **"출처가 실제로 실려 나가는가"**로 다시 쓴다 —
  // 지키려던 것은 문자열 형태가 아니라 광고 분해가 DB에 도달하는 것이었다.
  const fc = stripComments(lib("funnelClient.ts"));
  assert.match(fc, /invoke\('track-funnel'/, "track-funnel 전송이 사라졌다");
  assert.match(fc, /source:\s*funnelSource\(\)/,
    "전송 본문에 source가 없다 — 광고별 분해가 DB에 반영되지 않는다");
  assert.match(fc, /market:\s*funnelMarket\(\)/,
    "전송 본문에 market이 없다 — 시장별 퍼널을 볼 수 없다(글로벌 판단 근거 상실)");
  assert.match(fc, /hour:\s*new Date\(\)\.getUTCHours\(\)/,
    "시각이 UTC가 아니다 — 시장별로 다른 시계가 한 컬럼에 섞이면 시간대 차트가 무의미해진다");

  // PII 0 계약: 계측에 storyId·userId를 실으면 개인정보 처리방침과 충돌한다.
  // [차원화 2026-08-04] 두 번째 인자를 허용하되 **집계 축만** 허용한다 — 계약은
  // "인자가 하나"가 아니라 "개인 식별자가 들어가지 않는다"였다.
  const bumpCalls = server.match(/bumpFunnel\([^)]*\)/g) ?? [];
  for (const c of bumpCalls) {
    assert.match(
      c,
      /^bumpFunnel\("[a-z0-9_]{1,40}"(, \{ (hour|source|variant|market|bookLang): [A-Za-z|| .]+ \})?\)$/,
      `bumpFunnel에 리터럴 단계명·집계 축이 아닌 값이 들어갔다 — PII 유출 경로가 된다: ${c}`,
    );
    for (const banned of ["storyId", "userId", "email", "user.id", "childName"]) {
      assert.ok(!c.includes(banned), `bumpFunnel 인자에 ${banned}가 있다 — PII 0 위반: ${c}`);
    }
  }
});
