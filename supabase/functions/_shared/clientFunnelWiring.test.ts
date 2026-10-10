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
  // [2026-08-04 차원화] 검증기가 `normalizeClientFunnelInput`으로 한 번 더 바뀌었다.
  //   이름이 무엇이든 계약은 하나다 — **클라 문자열을 검증 없이 카운터 키로 쓰지 않는다.**
  assert.ok(
    src.includes("normalizeClientFunnelInput")
      || src.includes("normalizeClientFunnelStage")
      || src.includes("isClientFunnelStage"),
    "화이트리스트 검증 없이 카운터를 올린다",
  );
  assert.ok(/bumpFunnel\(input\.stage|bumpFunnel\(stage\)/.test(src), "bumpFunnel 호출 누락");
  // 정규화를 거친 값만 카운터로 간다 — 원본 body를 그대로 넘기면 검증이 무의미해진다.
  assert.ok(
    !/bumpFunnel\(\s*body/.test(src),
    "정규화되지 않은 body가 카운터로 흘러간다",
  );
  // [2026-08-02 개정 — ADR-0031] 옛 단언은 `getUser()` 존재였다. 익명 세션이 사라지면
  // 로그인 전 방문자는 유저가 없어 그 확인이 **분모를 통째로 401로 만든다.**
  // 계약은 "유저 확인"이 아니라 **"인증 없는 무제한 증가를 열지 않는다"**였으므로,
  // 그 자리를 레이트리밋이 대신하는지로 바꾼다(아래 세션 비의존 계약 절에서 상세 검사).
  assert.ok(src.includes("enforceRateLimit("), "카운터 증가에 아무 상한이 없다");
});

/**
 * 🔴 [③-B 2026-08-14] 옛 단언은 **"PreviewStory가 3단계를 전부 발화한다"** 였다.
 *
 * `account_created`가 PreviewStory에서 사라졌다 — 결제 시트의 계정 생성 단계가 제거됐기
 * 때문이다(익명 폐기. 근거 = `src/lib/payStepGate.ts` 헤더). 이제 계정은 **로그인 화면에서만**
 * 만들어지고 그쪽이 발화한다(`Login.tsx:279`).
 *
 * 즉 **지표는 죽지 않았고 출처가 옮겨졌다.** 오히려 정확해졌다 — "계정 만듦"이 실제로
 * 계정이 만들어지는 자리에서 세어진다.
 *
 * 그래서 계약을 **"어느 파일에서"가 아니라 "클라이언트 어딘가에서 발화된다"**로 올린다.
 * 지키려던 것은 파일 위치가 아니라 **계기판 단계에 출처가 있다**는 것이었다
 * (출처가 0이면 `docs/DASHBOARD.md`의 쿼리가 조용히 0을 반환한다).
 */
test("계기판 3단계가 클라이언트 어딘가에서 발화된다 (출처 0 = 대시보드가 조용히 0)", () => {
  // [2026-08-30 Task 8] payment_started 발화는 결제 시트와 함께 `CheckoutSheet.tsx`로 옮겨졌다
  // (결제 시트가 `PreviewStory` 인라인에서 `components/CheckoutSheet.tsx`로 옮겨졌다(2026-08-30 Task 8 — 챗 페이월이 같은 시트를 써야 해서. 근거는 그 파일 상단 주석)).
  const emitters = [
    "src/pages/PreviewStory.tsx",
    "src/components/CheckoutSheet.tsx",
    "src/pages/Login.tsx",
    "src/pages/HomePage.tsx",
    "src/hooks/useStoryStart.ts",
  ];
  const joined = emitters.map((f) => read(join(repoRoot, f))).join("\n");
  for (const s of STAGES) {
    assert.ok(
      // [2026-10-10] 1분 결제창은 세션 1회 키를 함께 넘긴다(`QUICK_PAYWALL_DEDUP`) — 인자 둘인 호출도 발화다.
      joined.includes(`trackFunnel("${s}")`) || joined.includes(`trackFunnel("${s}",`),
      `${s} 발화가 클라이언트 어디에도 없다 — DASHBOARD의 그 단계가 영원히 0이 된다. ` +
      `검사 대상: ${emitters.join(" · ")}`,
    );
  }
});

test("🚫 [③-B] 결제 시트가 계정을 만들지 않는다 — 계정은 로그인 화면에서만 생긴다", () => {
  // 되살리려면 익명 로그인을 다시 켜는 결정이 선행이고 그건 ADR-0024가 금지한 방향이다.
  const preview = read(join(repoRoot, "src/pages/PreviewStory.tsx"));
  assert.ok(
    !preview.includes(`trackFunnel("account_created")`),
    "PreviewStory가 다시 account_created를 발화한다 — 결제 시트에 계정 생성이 되살아났다는 뜻이다",
  );
  assert.ok(
    read(join(repoRoot, "src/pages/Login.tsx")).includes(`trackFunnel("account_created")`),
    "Login이 account_created를 발화하지 않는다 — 이제 유일한 출처인데 사라졌다",
  );
});

test("payment_started가 Toss 분기 밖에 있다 (mock 프로덕션에서도 계측된다)", () => {
  // [2026-08-30 Task 8] 결제 순서가 `CheckoutSheet.tsx` 한 곳에 있으므로 이 순서 검사도 거기서 한다.
  const src = read(join(repoRoot, "src/components/CheckoutSheet.tsx"));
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

test("전송 실패 시 세션 1회 플래그를 되돌린다 — 영구 유실 금지", () => {
  // [2026-08-02 개정 — ADR-0031] 옛 단언은 `onAuthStateChange`(세션 대기) 존재였다.
  // 익명 세션이 사라지면 그 대기는 **영영 끝나지 않고** 로그인 전 이벤트를 통째로 버린다 —
  // 막으려던 "분모가 사라지는 실패"를 대기 자체가 일으키는 쪽으로 뒤집힌다.
  // 대기는 걷어내되(세션 비의존 절이 부활을 막는다) **되돌리기 계약은 남긴다**:
  // 플래그만 세우고 전송이 실패하면 그 세션에선 영영 재시도가 없다.
  const src = read(join(repoRoot, "src/lib/funnelClient.ts"));
  assert.ok(src.includes("removeItem"), "전송 실패 시 1회 플래그를 되돌리지 않아 재시도가 영영 막힌다");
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
  // [2026-10-10] 시작 로직은 `useStoryStart` 훅에 있다(랜딩 · /quest 공용).
  const src = read(join(repoRoot, "src/hooks/useStoryStart.ts"));
  const clicked = src.indexOf("trackFunnel('story_start_clicked')");
  const decide = src.indexOf("resolveChatEntryGate(");
  assert.ok(clicked > 0, "story_start_clicked 발화 누락");
  assert.ok(decide > 0, "게이트 판정 호출 누락");
  assert.ok(clicked < decide, "story_start_clicked가 게이트 판정 뒤에 있다 — 분모가 오염된다");
});

test("chat_gate_blocked가 로그인 이동 직전에 있다", () => {
  // ⚠️ `CHAT_ENTRY_RETURN_TO`로 위치를 잡으면 **import 줄**이 먼저 걸린다(초판 오류).
  //    실제 이동 호출인 `navigate(`/login?returnTo=`를 기준으로 삼는다.
  const src = read(join(repoRoot, "src/hooks/useStoryStart.ts"));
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

// ── 세션 비의존 계약 (2026-08-02, ADR-0031) ────────────────────────────────
//
// 익명 세션이 사라지면 로그인 **전** 이벤트(landing_view·story_start_clicked·
// chat_gate_blocked)는 영영 세션을 못 받는다. 옛 코드는 세션을 최대 5초 기다렸다가
// 안 서면 그 발화를 **버렸으므로**, 익명 제거와 동시에 퍼널의 **분모와 이탈 지점**이
// 조용히 0이 된다. 아래 두 테스트가 그 되돌림을 CI에서 막는다.

test("클라가 세션을 기다리지 않는다 — 대기 로직 부활 금지", () => {
  const src = read(join(repoRoot, "src/lib/funnelClient.ts"));
  assert.ok(
    !/waitForSession|AUTH_WAIT_MS|onAuthStateChange/.test(src),
    "세션 대기가 되살아났다 — 익명 제거 후엔 로그인 전 이벤트가 통째로 버려진다",
  );
});

test("서버가 유저 세션을 요구하지 않되 스팸 상한은 남아 있다", () => {
  const src = read(join(fnRoot, "..", "functions", "track-funnel", "index.ts"));
  // 음성 대조: "유저 없으면 401"이 남아 있으면 비로그인 발화가 전부 막힌다.
  assert.ok(
    !/getUser\(\)/.test(src),
    "유저 확인이 남아 있다 — 비로그인 방문자의 발화가 401로 버려진다",
  );
  // 유저 요구를 걷어낸 자리는 **비워 두지 않는다** — 대체 상한이 반드시 있어야 한다.
  assert.ok(
    /enforceRateLimit\(/.test(src),
    "유저 요구를 지우면서 대체 상한을 안 넣었다 — 카운터가 무제한으로 열린다",
  );
});
