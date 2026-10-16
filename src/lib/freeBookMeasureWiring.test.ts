/**
 * freeBookMeasureWiring.test.ts — 「한 권 무료」의 **측정 여섯 칸**. (ADR-0068 · T3 · 2026-10-15)
 *
 * ## 왜 가드가 필요한가 — 계측은 **조용히** 죽는다
 *
 * 이 리포가 두 번 겪었다: ⑴클라가 쏘는데 서버 화이트리스트에 없어 **전부 400**으로 거부되고
 * `trackFunnel` 이 실패를 삼켜 「계측이 있는 줄 알고 0건이 쌓였다」(`clientFunnelStages.ts`
 * 동기화 주석) ⑵단계 이름을 바꾸고 `track-funnel` 재배포를 빠뜨려 **새 단계가 조용히 0**
 * (BACKLOG 가 「가장 놓치기 쉬운 항목」으로 지목).
 *
 * 숫자가 0이면 사람은 「아무도 안 했다」로 읽는다 — **계측이 죽은 것과 구분되지 않는다.**
 * 그래서 이 여섯 칸은 producer·consumer·레지스트리를 **셋 다** 쥔다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const sheet = read("components/CheckoutSheet.tsx");
const model = read("lib/journeyModel.ts");
const flow = read("components/admin/JourneyFlow.tsx");
const front = read("lib/funnelClient.ts");
const server = readFileSync(
  new URL("../../supabase/functions/_shared/clientFunnelStages.ts", import.meta.url), "utf8");

/**
 * 클라가 보고하는 **셋**. 나머지 셋은 서버가 찍는다 — `free_book_claimed`(`claim-free-book`) ·
 * `second_book_paid`(`confirm-payment`) · `paywall_seen`(합성).
 *
 * 🔴 `second_book_paid` 가 **클라에서 서버로 옮겨 간 이유**: 결제 시트의 그 자리는 **mock
 *    결제에서만 닿는다.** 실결제는 토스로 리다이렉트되고 승인은 `confirm-payment` 가 한다 —
 *    즉 그 계측은 **실결제에서 한 번도 안 쏘이는 죽은 producer** 였다(검수 발견). 판정
 *    숫자가 영원히 0일 뻔했고, **자[尺]는 문자열이 파일에 있는지만 봐서 초록이었다.**
 */
const CLIENT_THREE = ["free_book_offered", "free_book_blocked", "second_book_paywall"];

test("🔴 [레지스트리] 클라 세 단계가 **양쪽**에 있다 — 한쪽만 있으면 조용한 400 이다", () => {
  for (const st of CLIENT_THREE) {
    assert.ok(front.includes(`'${st}'`), `프런트 타입에 ${st} 없음 — 보내도 타입이 막는다`);
    assert.ok(server.includes(`"${st}"`), `서버 화이트리스트에 ${st} 없음 — 400 으로 거부되고 0건이 쌓인다`);
  }
});

test("🔴 [producer] 클라 세 단계를 화면이 실제로 쏜다 — 목록만 늘리면 영원히 0이다", () => {
  for (const st of CLIENT_THREE) {
    assert.match(sheet, new RegExp(`trackFunnel\\("${st}"\\)`), `${st} 를 아무도 쏘지 않는다`);
  }
});

test("🔴 [모른다] 조회 실패·로딩에서는 세지 않는다 — 어느 칸에 넣어도 그 칸이 거짓이 된다", () => {
  const eff = sheet.slice(sheet.indexOf("if (!open || !sheetReady || loginMode) return;"));
  const body = eff.slice(0, eff.indexOf("}, ["));
  assert.match(body, /typeof freeOffer !== "object"\s*\)\s*return/, "'loading'·'unavailable' 을 거르지 않는다");
  /* 🔴 비로그인도 세지 않는다 — 그때의 무료 문구는 **낙관적 약속**이지 서버 판정이 아니다(A1). */
  assert.match(body.length ? eff.slice(0, 120) : "", /loginMode/, "비로그인을 거르지 않는다 — 약속을 판정으로 센다");
});

test("🔴 [판정] 판정 숫자는 **실결제가 닿는 곳**에서 센다 — 시트는 mock 에서만 닿는다", () => {
  const confirm = readFileSync(
    new URL("../../supabase/functions/confirm-payment/index.ts", import.meta.url), "utf8");
  assert.match(
    confirm,
    /bumpFunnel\("second_book_paid"/,
    "`confirm-payment` 가 판정 숫자를 세지 않는다 — 실결제는 리다이렉트 뒤 이 함수가 승인하므로, " +
      "시트에서 세면 **mock 에서만 쏘이는 죽은 계측**이 된다(검수가 그걸 잡았다)",
  );
  /* 🔴 「무료를 겪었다」의 정의 = `free_book_grants` 행 존재. 클라의 `eligible:false` 는
     **너무 넓다**(처음부터 돈 내고 산 부모도 들어간다). 분자·분모가 같은 사람이어야 한다. */
  assert.match(
    confirm,
    /from\("free_book_grants"\)[\s\S]{0,200}bumpFunnel\("second_book_paid"/,
    "판정을 `free_book_grants` 가 아닌 근거로 센다 — 「공짜로 겪은 부모」보다 넓어진다",
  );
  /* 🔴 **스코프까지 본다**(검수 지적) — 종전 정규식은 죽은 분기(`if (false)`)나 `.eq` 훼손도
     통과시켰다. 이 PR 이 가려내려던 「죽은 producer 가 초록」 부류가 이 한 곳에 남아 있었다. */
  assert.match(confirm, /\.eq\("user_id", user\.id\)/, "판정 조회가 그 결제자의 계정을 안 본다");
  assert.ok(!/if \(false\)[\s\S]{0,300}second_book_paid/.test(confirm), "판정이 죽은 분기 안에 있다");
  /* 🔴 **계측이 결제를 못 막는 모양이어야 한다** — 이 조회는 paid 마킹 뒤 응답 직전이라,
     throw 하면 500 이 나가고 「돈은 나갔는데 클라는 실패로 보는」 최악이 된다(검수 지적). */
  assert.match(
    confirm,
    /free_book_grants[\s\S]{0,220}\.then\(\(r\) => r\.data, \(\) => null\)/,
    "판정 조회가 throw 할 수 있는 모양이다 — 승인 뒤 500 이 나가면 돈은 나갔는데 실패로 보인다",
  );

  /* 🔴 **웹훅 경로에도 있어야 한다** — 원장 전이는 둘 중 하나만 하므로 이중 계수는 없고,
     빠지면 **웹훅이 이긴 결제가 영영 안 세어진다**(결제창 복귀가 끊긴 결제 · 검수 발견).
     10명 규모에서는 그 한 건이 분자의 전부일 수 있다. */
  const hook = readFileSync(
    new URL("../../supabase/functions/toss-webhook/index.ts", import.meta.url), "utf8");
  assert.match(hook, /bumpFunnel\("second_book_paid"/,
    "웹훅이 판정을 안 센다 — 결제창 복귀가 끊긴 결제가 조용히 샌다");
  assert.match(hook, /free_book_grants[\s\S]{0,220}ledger\.user_id/,
    "웹훅이 `confirm-payment` 와 다른 근거로 센다 — 두 경로의 정의가 갈린다");

  /* 시트에는 남아 있으면 안 된다 — 남으면 mock 에서 이중 계수된다. */
  assert.ok(
    !sheet.includes('trackFunnel("second_book_paid")'),
    "시트가 아직 판정을 센다 — mock 결제에서 서버와 이중으로 세어진다",
  );
});

test("🔴 [T5] 두 번째 책 길 — 랜딩 맨 위가 아니라 ★1 로 보내고, 돌아온 부모에게 진실을 말한다", () => {
  const preview = readFileSync(new URL("../pages/PreviewStory.tsx", import.meta.url), "utf8");
  assert.match(preview, /navigate\("\/#create"\)/,
    "책 끝 버튼이 랜딩 맨 위로 보낸다 — 방금 한 권을 끝까지 겪은 부모에게 ★1~★4 를 다시 걷게 한다");
  /* 🔴 [2026-10-15 판정 ⑹-A] 판정이 화면에서 **공용 함수**(`landingPriceFace`)로 옮겨갔다.
     종전 자[尺]는 `QuestHome` 안의 식을 글자로 봤고, 그래서 **영어 랜딩이 같은 거짓을 그대로
     보여도 초록**이었다(검수 발견). 이제 ⑴식의 자리 ⑵두 랜딩이 **그 식을 쓰는지**를 본다. */
  const lib = readFileSync(new URL("./freeBook.ts", import.meta.url), "utf8");
  const face = lib.slice(lib.indexOf("export function landingPriceFace"));
  assert.match(face, /'already_granted'[\s\S]{0,40}'used'/,
    "「이미 썼다」가 `used` 로 가지 않는다 — 돌아온 부모에게 「한 권은 끝까지 무료」를 다시 보인다");
  /* ⚠️ 처음부터 돈 내고 산 부모를 `used` 로 접으면 「무료 한 권을 받으셨어요」가 거짓이 된다
     (받은 적이 없다 — 샀다). 그래서 **제3 얼굴**이어야 한다. */
  assert.match(face, /'has_paid_book'[\s\S]{0,40}'paid'/,
    "돈 낸 부모가 제3 얼굴로 가지 않는다 — 「무료를 받으셨어요」가 거짓으로 뜬다");
  /* 🔴 **모른다(loading·unavailable)는 `default`** — 랜딩 방문의 대부분은 비로그인이다.
     「이미 썼다」로 접으면 처음 온 낯선 부모에게 값부터 보인다(ADR-0068 이 고치려던 그것). */
  assert.match(face, /typeof offer !== 'object'[\s\S]{0,30}return 'default'/,
    "모르는 상태가 `default` 가 아니다 — 처음 온 부모에게 값부터 보인다");
  /* 🔴 [편집장 2026-10-15] **계정이 있는데 아직 모르면 약속하지 않는다**(첫 페인트 깜박임).
     ⚠️ 조회 **실패**는 기다리지 않는다 — `loading` 만 기다린다(영영 빈 칸이 되면 안 된다). */
  assert.match(face, /offer === 'loading'[\s\S]{0,60}'pending'/,
    "계정이 있어도 모르는 동안 약속을 띄운다 — 돌아온 부모가 잠깐 거짓을 읽는다");
  /* 🔴 **기다림에는 상한이 있어야 한다**(검수 [경고 · 머지 전]) — 없으면 답이 안 올 때
     가격 절이 **영구히 빈 칸**이고, 그 피해가 비로그인 방문자까지 간다. */
  const hook = readFileSync(new URL("../hooks/useFreeBookOffer.ts", import.meta.url), "utf8");
  assert.match(hook, /FREE_BOOK_PENDING_CAP_MS/, "기다림에 상한이 없다 — 답이 안 오면 가격 절이 영영 빈다");
  /* [2026-10-16] 식이 `return` 안 인라인에서 이름 있는 상수로 나왔다(깜빡임 수정). 지키는 것은 같다:
     **상한이 `mayHaveAccount` 를 푼다.** 줄바꿈을 건너도 잡히게 본다. */
  assert.match(hook, /const mayHaveAccount[\s\S]{0,40}!capped/,
    "상한이 `mayHaveAccount` 를 풀지 않는다 — 상수만 있고 안 쓰인다");
  /* 탭 복귀마다 다시 비우지 않는다 — `user` 객체가 아니라 id 에 건다(검수 [경고]). */
  assert.ok(!/\[user, isAnonymous, authLoading, nonce\]/.test(hook),
    "effect 가 `user` **객체**에 걸려 있다 — 탭 복귀마다 가격 절이 다시 빈다");
  for (const [name, src] of [
    ["QuestHome", readFileSync(new URL("../pages/QuestHome.tsx", import.meta.url), "utf8")],
    ["EnglishLanding", readFileSync(new URL("../pages/EnglishLanding.tsx", import.meta.url), "utf8")],
  ] as const) {
    /* 🔴 **감춤이 「있는지」가 아니라 「무엇을 감싸는지」를 본다**(검수 지적 · C30 계열 구멍).
       래퍼만 있고 제목이 그 밖에 있으면 감춘 것이 아무것도 없다. */
    const at = src.indexOf("priceFace === 'pending' ? 'invisible' : undefined");
    assert.ok(at > 0, `${name} 이 기다리는 동안 약속을 **감추지 않는다** — 첫 페인트에 거짓이 읽힌다`);
    /* 🔴 **여는 태그인지** 본다 — `… />` 로 자기를 닫으면 감싸는 것이 0 인데, 슬라이스에는
       여전히 제목이 들어와 초록이 됐다(미끼 AG). */
    assert.ok(!/\/>/.test(src.slice(at, at + 120)),
      `${name} 의 감춤 래퍼가 **자기닫는 태그**다 — 아무것도 감싸지 않는다`);
    const wrapped = src.slice(at, at + 700);
    assert.match(wrapped, /className="qh-h2"/,
      `${name} 의 감춤 래퍼가 **가격 제목을 안 감싼다** — 래퍼만 있고 거짓은 그대로 읽힌다`);
    assert.match(wrapped, /priceTitlePaid/,
      `${name} 의 감춤 래퍼 안에 얼굴 분기가 없다 — 엉뚱한 블록을 감싸고 있다`);
  }

  /* 🔴 **두 랜딩이 같은 식을 쓴다.** 하나라도 자기 식을 다시 세면 한쪽만 고쳐지는 사고가 돌아온다. */
  for (const [name, src] of [
    ["QuestHome", readFileSync(new URL("../pages/QuestHome.tsx", import.meta.url), "utf8")],
    ["EnglishLanding", readFileSync(new URL("../pages/EnglishLanding.tsx", import.meta.url), "utf8")],
  ] as const) {
    assert.ok(/priceFace/.test(src), `${name} 이 가격 얼굴을 안 쓴다 — 돌아온 부모에게 거짓이 남는다`);
    assert.ok(!/reason === ['"]already_granted['"]/.test(src),
      `${name} 이 자격을 **자기 자리에서** 다시 센다 — 식이 둘로 갈리면 한쪽만 고쳐진다`);
    /* 🔴 **이름이 있는지**가 아니라 **그리는지**를 본다 — 상수만 남고 렌더에서 빠지면
       이름은 그대로라 초록이 된다(미끼 ⑬ 가 그렇게 통과했다. 같은 실수를 이 스프린에서 반복). */
    assert.match(src, /priceFace === 'paid' \? (?:c|C)\.priceTitlePaid/,
      `${name} 이 돈 낸 부모에게 제3 문구를 **그리지** 않는다 — 상수만 있고 화면에는 안 나온다`);
  }
  /* 영어 랜딩은 **부모가 센 것을 받는다**(두 번 조회하면 판정이 둘이 된다).
     🔴 **주석을 걷고 본다** — 초판은 `/useFreeBookOffer/` 로 봤고, 「여기서 부르지 않는다」고
        적어 둔 **내 주석**에 걸려 빨개졌다. 이 리포에서 주석이 자[尺]를 속인 것이 이번만이 아니다. */
  const el = readFileSync(new URL("../pages/EnglishLanding.tsx", import.meta.url), "utf8");
  const elCode = el
    .split("\n")
    .filter((ln) => !/^\s*(\/\/|\/\*|\*)/.test(ln))
    .join("\n");
  assert.ok(!/useFreeBookOffer\s*\(/.test(elCode),
    "영어 랜딩이 자격을 **따로 조회**한다 — 같은 판정이 두 곳에 생긴다");
});

test("🔴 [분모] 무료 칸은 **실제로 뜬** 경우만, 두 번째 책은 **무료를 쓴** 계정만", () => {
  assert.match(sheet, /if \(freePanel\) void trackFunnel\("free_book_offered"\)/,
    "`eligible` 만 보고 센다 — 이용권 보유자처럼 **칸이 안 뜨는데도** 세어져 「떴는데 안 눌렀다」가 거짓으로 커진다");
  assert.match(sheet, /freeOffer\.reason === "already_granted"[\s\S]{0,80}second_book_paywall/,
    "`eligible:false` 로 센다 — 처음부터 돈 내고 산 부모까지 들어가 분모가 분자보다 넓어진다");
});

test("🔴 [402만] 일시 장애를 「상한이 작동했다」로 세지 않는다", () => {
  const at = sheet.indexOf('if (result === "used") void trackFunnel("free_book_blocked")');
  assert.ok(at > 0, "402 조건이 없다 — 네트워크 실패가 상한 작동으로 세어진다");
});

test("🔴 [consumer] 여정이 결제창 뒤에서 **갈린다** — 한 줄로 그리면 무료로 받은 사람이 이탈로 보인다", () => {
  assert.match(model, /FREE_BOOK_LANE/, "무료 갈래가 없다");
  assert.match(model, /SECOND_BOOK_LANE/, "판정 갈래가 없다");
  /* `MERGED_STEPS` 가 결제까지 한 줄로 이어지면 안 된다 — 그게 종전의 거짓이다. */
  const merged = model.slice(model.indexOf("export const MERGED_STEPS"), model.indexOf("export const FREE_BOOK_LANE"));
  assert.ok(
    !merged.includes("payment_confirmed"),
    "결제창 → 결제 완료가 한 줄로 남아 있다 — 무료로 받은 사람이 전부 「이탈」로 찍힌다",
  );
  /* 🔴 화면이 실제로 **그려야** 한다 — 모델만 고치면 orphan 이다(커널 P1).
     ⚠️ 초판은 `flow.includes("FREE_BOOK_LANE")` 로 **이름이 있는지**만 봤다. 미끼로 그리는
        호출만 지웠더니 `const freeLane = stepsOf(c, FREE_BOOK_LANE)` 의 이름이 남아 **초록**이었다
        (그 상태는 컴파일도 안 되지만, 자[尺]가 그걸 보증한 척한 것이 문제다). **그리는 호출**을 본다. */
  for (const call of ["lane2(freeLane,", "lane2(paidLane,", "secondLane.forEach("]) {
    assert.ok(flow.includes(call), `흐름도가 \`${call}\` 로 그리지 않는다 — 모델만 고치면 아무도 못 본다`);
  }
  assert.match(flow, /brokenPromise > 0 &&/, "약속이 깨진 수를 화면이 말하지 않는다 — 세기만 하고 아무도 안 본다");
});

test("🔴 [데이터 경로] 관리자 RPC 가 여섯 칸을 **거르지 않는다** — 안 그리면 0으로 보인다", () => {
  /* 🔴 **이 가드가 없어서 뚫렸다.** `[consumer]` 는 화면의 그리는 호출만 봤는데, 숫자는
     `admin_funnel_stages` RPC 를 거쳐 온다. 그 함수의 `stage IN (…)` 허용 목록에 새 단계가
     없으면 **전부 걸러져 0** 이고, 0은 사람에게 「아무도 안 했다」로 읽힌다 — 사실은
     「안 보여 준다」다(검수 발견). 모델·화면·DB 셋이 다 맞아야 숫자가 사람에게 닿는다. */
  const migs = readdirSync(new URL("../../supabase/migrations/", import.meta.url))
    .filter((f) => f.includes("admin_funnel")).sort();
  assert.ok(migs.length > 0, "admin_funnel 마이그레이션을 못 찾았다");
  const latest = readFileSync(
    new URL(`../../supabase/migrations/${migs[migs.length - 1]}`, import.meta.url), "utf8");
  /* ⚠️ **거르는 목록(`stage IN (…)`)만 본다.** 파일 아무 데나 보면 **rank CASE** 의 같은
     이름이 가려 준다 — 미끼로 `IN` 에서만 지웠더니 초록이었다(실측). 거르는 것은 `IN` 이고
     rank 는 세로 순서일 뿐이다. */
  /* ⚠️ **SQL 주석을 먼저 걷는다** — 내가 그 목록 안에 쓴 사고 경위 주석에 **괄호**가 있어
     `[\s\S]*?\)` 가 거기서 일찍 닫혔다(실측: 복원 뒤에도 빨갰다). 이 세션에서 주석이
     자[尺]를 속인 네 번째다(C28·C29 와 같은 뿌리). */
  const sql = latest.split("\n").map((l) => l.replace(/--.*$/, "")).join("\n");
  const inList = /AND fe\.stage IN \(([\s\S]*?)\)/.exec(sql);
  assert.ok(inList, "`stage IN (…)` 허용 목록을 못 찾았다 — RPC 모양이 바뀌면 이 자[尺]도 고친다");
  for (const st of ["free_book_offered", "free_book_claimed", "free_book_blocked",
                    "second_book_paywall", "second_book_paid"]) {
    assert.ok(
      inList[1].includes(`'${st}'`),
      `RPC 허용 목록에 ${st} 가 없다 — 걸러져서 여정의 새 갈래가 0으로 그려진다(「아무도 안 했다」로 읽힌다)`,
    );
  }
});
