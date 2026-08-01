/**
 * clientFunnelWiring.test.ts — 프런트 퍼널 3단계 배선 가드.
 *
 * 왜 소스 문자열 검사인가: Edge 본체와 React 페이지는 node 유닛테스트 그물 밖이라
 * funnelWiring.test.ts와 같은 방식으로 배선·계약을 지킨다.
 *
 * 지키는 계약 4개:
 * 1. **3단계 전부 배선** — 하나라도 빠지면 비율(가입 성공/페이월 노출)이 조용히 깨진다.
 *    이 3개는 서로의 분모·분자라 부분 배선은 무의미하다.
 * 2. **클라·서버 목록 일치** — 클라가 서버 화이트리스트에 없는 이름을 보내면 400이라
 *    카운터가 조용히 0이 된다(배포 후에야 발견되는 종류의 실패).
 * 3. **payment_started는 Toss 분기 밖** — 분기 안에 두면 키 미주입인 현 프로덕션에서
 *    영원히 0이다. 즉 라이브 전에 측정하려던 목적 자체가 사라진다.
 * 5. **landing_view는 HomePage에서 발화** — 퍼널 분모다. PreviewStory 3단계와 발화 위치가
 *    다르므로 STAGES 배열에 섞지 않는다(섞으면 "PreviewStory가 전부 발화" 단언이 거짓이 된다).
 * 4. **PII 0** — 클라 호출은 stage 하나만 싣는다. storyId·email·userId가 이 경로에
 *    실리면 처리방침 "행태 추적 도구 미사용"의 존립 근거가 무너진다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(fnRoot, "..", "..");
const read = (abs: string) => readFileSync(abs, "utf8");

const STAGES = ["paywall_shown", "account_created", "payment_started"] as const;

/** 퍼널 분모 — PreviewStory가 아니라 HomePage에서 발화한다(위 계약 5). */
const LANDING_STAGE = "landing_view";

test("서버 화이트리스트에 3단계가 전부 있다", () => {
  const src = read(join(fnRoot, "_shared/clientFunnelStages.ts"));
  for (const s of [...STAGES, LANDING_STAGE]) {
    assert.ok(src.includes(`"${s}"`), `clientFunnelStages.ts에 ${s} 누락`);
  }
});

test("클라 타입과 서버 화이트리스트가 같은 단계를 쓴다", () => {
  const client = read(join(repoRoot, "src/lib/funnelClient.ts"));
  for (const s of [...STAGES, LANDING_STAGE]) {
    assert.ok(client.includes(`'${s}'`), `funnelClient.ts에 ${s} 누락`);
  }
});

test("track-funnel Edge가 화이트리스트를 거쳐 bumpFunnel을 부른다", () => {
  const src = read(join(fnRoot, "track-funnel/index.ts"));
  // [2026-08-01] 검증기가 `isClientFunnelStage` → `normalizeClientFunnelStage`로 바뀌었다.
  //   출처 접미사(`__insta`)를 exact match로 거부하던 것이 광고 분해를 100% 죽이고 있었다.
  //   둘 중 무엇을 쓰든 "클라 문자열을 검증 없이 카운터 키로 쓰지 않는다"가 지켜야 할 계약이다.
  assert.ok(
    src.includes("normalizeClientFunnelStage") || src.includes("isClientFunnelStage"),
    "화이트리스트 검증 없이 카운터를 올린다",
  );
  assert.ok(src.includes("bumpFunnel(stage)"), "bumpFunnel 호출 누락");
  // 인증 없는 카운터 증가는 오염 표면 — getUser 확인이 있어야 한다.
  assert.ok(src.includes("getUser()"), "유저 확인 없이 카운터를 연다");
});

test("PreviewStory가 3단계를 전부 발화한다", () => {
  const src = read(join(repoRoot, "src/pages/PreviewStory.tsx"));
  for (const s of STAGES) {
    assert.ok(src.includes(`trackFunnel("${s}")`), `PreviewStory에 ${s} 발화 누락`);
  }
});

test("payment_started가 Toss 분기 밖에 있다 (mock 프로덕션에서도 계측된다)", () => {
  const src = read(join(repoRoot, "src/pages/PreviewStory.tsx"));
  const startedAt = src.indexOf('trackFunnel("payment_started")');
  const tossBranchAt = src.indexOf("VITE_TOSS_CLIENT_KEY");
  assert.ok(startedAt > 0 && tossBranchAt > 0, "앵커를 찾지 못했다");
  assert.ok(
    startedAt < tossBranchAt,
    "payment_started가 Toss 키 분기 뒤에 있다 — 키 미주입 프로덕션에서 0이 된다",
  );
});

test("클라 계측 경로에 PII를 싣지 않는다", () => {
  const src = read(join(repoRoot, "src/lib/funnelClient.ts"));
  for (const banned of ["storyId", "userId", "user.id", "email", "childName"]) {
    assert.ok(!src.includes(banned), `funnelClient.ts가 ${banned}를 싣는다 — PII 0 계약 위반`);
  }
});

test("HomePage가 landing_view를 발화한다 (퍼널 분모)", () => {
  const src = read(join(repoRoot, "src/pages/HomePage.tsx"));
  assert.ok(
    src.includes(`trackFunnel('${LANDING_STAGE}')`) || src.includes(`trackFunnel("${LANDING_STAGE}")`),
    "HomePage에 landing_view 발화 누락 — 분모가 없으면 나머지 단계의 비율이 계산 불가",
  );
});

test("trackFunnel이 세션을 기다린 뒤 보낸다 (신규 방문자 401 방지)", () => {
  // 익명 로그인은 App 루트 effect라 랜딩(자식) effect보다 **나중에** 돈다.
  // 기다리지 않으면 landing_view는 신규 방문자에게서만 조용히 0이 된다 — 분모가 도로 사라진다.
  const src = read(join(repoRoot, "src/lib/funnelClient.ts"));
  assert.ok(src.includes("onAuthStateChange"), "세션 대기 없이 발사한다 (신규 방문자 401)");
  assert.ok(src.includes("removeItem"), "세션 실패 시 1회 플래그를 되돌리지 않아 재시도가 영영 막힌다");
});

// ─── 챗 진입 게이트 계측 (ANL 후속) ──────────────────────────────────
// 왜 테스트인가: 게이트 도입 **전후 비교**는 지금 심어야만 가능하다. 나중에 붙이면
// "게이트 켜기 전 숫자"가 영영 없어 게이트 비용을 판정할 수 없다.
const GATE_STAGES = ["story_start_clicked", "chat_gate_blocked", "chat_gate_returned"] as const;

test("게이트 3단계가 서버 화이트리스트·클라 타입 양쪽에 있다", () => {
  const server = read(join(fnRoot, "_shared/clientFunnelStages.ts"));
  const client = read(join(repoRoot, "src/lib/funnelClient.ts"));
  for (const s of GATE_STAGES) {
    assert.ok(server.includes(`"${s}"`), `clientFunnelStages.ts에 ${s} 누락`);
    assert.ok(client.includes(`'${s}'`), `funnelClient.ts에 ${s} 누락`);
  }
});

test("story_start_clicked가 게이트 판정 **앞**에 있다 (분모 보존)", () => {
  // 판정 뒤에 두면 게이트가 켜진 순간 분모 자체가 줄어 전후 비교가 불가능해진다.
  const src = read(join(repoRoot, "src/pages/HomePage.tsx"));
  const clicked = src.indexOf("trackFunnel('story_start_clicked')");
  const decide = src.indexOf("resolveChatEntryGate(");
  assert.ok(clicked > 0, "story_start_clicked 발화 누락");
  assert.ok(decide > 0, "게이트 판정 호출 누락");
  assert.ok(clicked < decide, "story_start_clicked가 게이트 판정 뒤에 있다 — 분모가 오염된다");
});

test("chat_gate_blocked가 로그인 이동 직전에 있다", () => {
  // ⚠️ `CHAT_ENTRY_RETURN_TO`로 위치를 잡으면 **import 줄**이 먼저 걸린다(초판 오류).
  //    실제 이동 호출인 `navigate(`/login?returnTo=`를 기준으로 삼는다.
  const src = read(join(repoRoot, "src/pages/HomePage.tsx"));
  const blocked = src.indexOf("trackFunnel('chat_gate_blocked')");
  const nav = src.indexOf("navigate(`/login?returnTo=");
  assert.ok(blocked > 0, "chat_gate_blocked 발화 누락");
  assert.ok(nav > 0, "로그인 이동 호출을 찾지 못했다 — 게이트 배선이 바뀌었나?");
  assert.ok(blocked < nav, "blocked 발화가 로그인 이동보다 뒤에 있다 — 이동하면 발화 못 한다");
});

test("chat_gate_returned가 StoryStudio 복원 경로에 있다", () => {
  const src = read(join(repoRoot, "src/pages/StoryStudio.tsx"));
  assert.ok(src.includes("trackFunnel('chat_gate_returned')"), "returned 발화 누락");
  assert.ok(src.includes("restoredStart"), "복원 결과와 연결되지 않았다");
});
