/**
 * freeBookCheckoutWiring.test.ts — 결제 시트의 **무료 분기** 배선 가드. (ADR-0068)
 *
 * `CheckoutSheet.tsx` 는 node 그물 밖(.tsx)이라 소스 문자열로 쥔다(`freeBookWiring.test.ts` ·
 * `creditBypassWiring` 과 같은 방식). 여기서 지키는 것은 전부 **돈 또는 약속이 걸린 분기**다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../components/CheckoutSheet.tsx", import.meta.url), "utf8");

/**
 * 🔴 **함수 하나만 잘라 본다.** 처음엔 `slice(indexOf("claimFree"))` 로 **파일 끝까지** 잡았는데,
 *    `claimFree` 뒤에 오는 `handlePayment` 가 `markTabPaid()` 를 두 번 더 부른다 — 그래서
 *    `claimFree` 에서 그 줄을 **지워도 테스트가 초록이었다**(미끼로 확인했다). 재는 자가 옆
 *    함수를 보고 있으면 숫자가 거짓말을 하고, 그 거짓말은 「고쳤다」는 확신까지 같이 준다
 *    (같은 사고를 이 세션에서 `tabPaid` 자[尺]가 이미 한 번 겪었다).
 */
const body = (from: string, to: string, src?: string) => {
  const hay = src ?? sheet;
  const a = hay.indexOf(from);
  const b = hay.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `구간을 못 찾았다: ${from} … ${to} (이름이 바뀌면 여기도 고쳐야 한다)`);
  return hay.slice(a, b);
};

test("🔴 [최악] 카카오 복귀 자동 결제가 무료 자격 앞에서 멈춘다 — 약속한 화면에서 결제창을 열지 않는다", () => {
  const fn = body("const autoStartedRef", "const spendCredit");
  assert.match(
    fn,
    /if \(freeEligible\)\s*\{[\s\S]{0,200}?onAutoStartSettled\?\.\(\);\s*return;\s*\}/,
    "「카카오로 계속하고 끝까지 무료로 보기」를 누른 부모가 돌아오자마자 결제창을 본다",
  );
  assert.match(
    fn,
    /if \(freeOffer === "loading"\) return;/,
    "자격을 다 받기 전에 결제를 시작한다 — 무료인 부모에게 돈을 받는 경주가 열린다",
  );
  /* 🔴 **순서**가 핵심이다 — `autoStartedRef.current = true` 뒤에 대기가 오면 그 ref 가 이미
     닫혀서 자격이 도착해도 효과가 다시 돌지 않는다(자동 결제가 영구히 멈춘다). */
  assert.ok(
    fn.indexOf('freeOffer === "loading"') < fn.indexOf("autoStartedRef.current = true"),
    "자격 대기가 autoStartedRef 를 닫은 뒤에 있다 — 한 번 닫히면 다시 열리지 않는다",
  );
  /* 🔴 **가드가 결제 호출보다 먼저 와야 한다.** 존재만 보면 가드를 `void handlePayment(` 뒤로
     밀어도 초록이다(검수 지적 — 초판이 그랬다). */
  assert.ok(
    fn.indexOf("if (freeEligible)") < fn.indexOf("void handlePayment("),
    "무료 가드가 결제 호출 뒤에 있다 — 결제창이 먼저 열린다",
  );
  /* 🔴 **셋 다 멈춘다.** 받을 수 있다 / 모른다(조회 실패) / 못 받는다 — 이 부모가 누른 버튼은
     「…끝까지 무료로 보기」였다. 하나라도 빠지면 그 상태에서 결제창이 열린다. */
  assert.match(
    fn,
    /freeOffer === "unavailable" && !isAnonymous/,
    "조회 실패에서 결제창이 열린다 — Edge 장애 한 번에 무료 권한이 있는 부모에게 돈을 받는다",
  );
  assert.match(
    fn,
    /typeof freeOffer === "object"[\s\S]{0,200}setPayEmailError\(FREE_BOOK_UNAVAILABLE_LINE\)/,
    "못 받는 계정에게 이유 없이 결제창을 연다 — 약속을 말 없이 거두는 자리다",
  );
  /* 🔴 **deps 에 `freeOffer` 가 있어야** 자격이 도착할 때 효과가 다시 돈다. 빠지면 `'loading'`
     에서 반환한 뒤 영구 정지다(검수 지적 — 정규식이 이걸 안 잠그고 있었다). */
  const deps = sheet.slice(sheet.indexOf("void handlePayment({ productKey: autoStartProductKey"));
  assert.match(
    deps.slice(0, 400),
    /\}, \[[^\]]*\bfreeOffer\b[^\]]*\]\);/,
    "효과 deps 에 freeOffer 가 없다 — 자격이 도착해도 다시 돌지 않아 자동 결제가 영구히 멈춘다",
  );
});

test("🔴 [모른다≠자격있음] freeEligible 은 서버가 명시로 참일 때만 참이다", () => {
  assert.match(
    sheet,
    /* [ADR-0072] 은퇴 스위치가 맨 앞에 선다 — 꺼져 있으면 서버 답이 무엇이든 거짓. 나머지 식은 종전 그대로다. */
    /const freeEligible = FREE_BOOK_OFFERED && typeof freeOffer === "object" && freeOffer\.eligible === true;/,
    "'loading'·'unavailable' 이 truthy 로 새어 무료를 약속할 수 있다 — 또는 은퇴 스위치가 빠졌다",
  );
});

test("🔴 [이미 낸 부모] 이용권이 있으면 무료 칸을 보이지 않는다 — 「왜 내가 냈나」 방지", () => {
  assert.match(
    sheet,
    /const freePanel = freeEligible && creditCount === 0;/,
    "이용권 있는 부모에게도 무료 칸이 뜬다",
  );
});

test("🔴 [402] 자격 없음을 「다시 시도」로 말하지 않는다 — 될 수 없는 일을 권하는 버튼", () => {
  const fn = body("const claimFree = async", "const startKakao = async");
  assert.match(
    fn,
    /result === "used" \? FREE_BOOK_UNAVAILABLE_LINE/,
    "402 가 재시도 안내로 뭉개진다",
  );
  assert.match(fn, /refreshFree\(\);/, "자격을 다시 안 센다 — 쓸 수 없는 무료 칸이 화면에 남는다");
});

test("🔴 [열린 뒤] 무료 경로도 이용권 경로와 **같은 후속**을 탄다 (문 하나 · 탭 플래그)", () => {
  const fn = body("const claimFree = async", "const startKakao = async");
  assert.match(fn, /markTabPaid\(\);/, "탭 결제 플래그를 안 세운다 — 미리보기가 미결제로 믿고 빈 책을 그린다");
  assert.match(fn, /onPaid\("free"\);/, "열린 뒤 호출부에 안 알린다(또는 무료라고 말하지 않는다)");
  assert.match(fn, /sessionStorage\.setItem\("dbStoryId", storyId\)/, "열린 책을 가리키지 않는다");
  /* 「생 키를 직접 쓰지 않는다」는 여기서 보지 않는다 — `tabPaidSingleDoor.test.ts` 가 **리포 전체**를
     이미 쥔다. 여기에 한 번 더 적었더니 그 자[尺]가 **이 파일의 정규식 안 리터럴을 세어** 빨개졌다
     (실측). 같은 불변식의 주인이 둘이면 둘이 서로를 깨뜨린다. */
});

test("무료 칸이 떠 있으면 결제 버튼이 주 버튼을 양보한다 (다크패턴 금지)", () => {
  assert.match(
    sheet,
    /variant=\{creditCount > 0 \|\| freePanel \? "outline" : "hero"\}/,
    "공짜로 열 수 있는 부모를 결제 버튼이 끌어당긴다",
  );
});


/* ─────────────────────────────────────────────────────────────────────────────
 * 「어떻게 열렸나」가 화면까지 전달되는가 (ADR-0068 · A5)
 *
 * 세 경로(결제 승인 · 이용권 차감 · 무료 한 권)가 `onPaid` 하나를 공유한다. 받는 쪽이 셋을
 * 구분할 수단이 없으면 **무료로 열린 책에 「결제 완료!」가 뜬다** — 돈을 안 낸 부모에게
 * 거짓말이고, 「내가 결제했나?」를 의심하게 만든다.
 * ────────────────────────────────────────────────────────────────────────── */
const preview = readFileSync(new URL("../pages/PreviewStory.tsx", import.meta.url), "utf8");

test("🔴 [A5] 세 경로가 「어떻게 열렸나」를 각각 말한다 — 빼먹을 수 없게 필수 인자다", () => {
  assert.match(sheet, /onPaid: \(how: PaidHow\) => void;/, "onPaid 가 how 를 안 받는다(또는 옵셔널이다 — 빼먹어도 통과한다)");
  const free = body("const claimFree = async", "const startKakao = async");
  assert.match(free, /onPaid\("free"\)/, "무료 경로가 자신을 무료라고 말하지 않는다 — 「결제 완료!」가 뜬다");
  const credit = body("const spendCredit = async", "const claimFree = async");
  assert.match(credit, /onPaid\("paid"\)/, "이용권 경로가 무료로 읽힐 수 있다 — 묶음 값을 먼저 낸 부모다");
  /* 결제 승인 경로 — 파일 끝 쪽의 `handlePayment` 안. 세 호출 전부 리터럴을 쥔다. */
  const calls = sheet.match(/onPaid\((?:"paid"|"free")\)/g) ?? [];
  /* [2026-10-20 · ADR-0070] 넷째 호출 = 리포트 mock 경로(토스 키 없음 · 로컬 QA 전용) — 서버 주문도 책도 없어 `confirmPayment` 를
     건너뛰고 "paid" 로 말한다. 셋 → 넷. 문자열이 아닌 호출(`onPaid(how)`)이 생기면 이 수가 안 맞아 빨개진다 — 그게 이 자[尺]의 일이다. */
  assert.equal(calls.length, 4, `onPaid 호출 넷이 전부 how 를 말해야 한다 (지금 ${calls.length}건)`);
  assert.ok(/onPaid\(\w+\)/.test(sheet) === false, "how 를 변수로 넘기는 호출이 생겼다 — 리터럴로 말할 것");
});

test("🔴 [A5] 화면이 무료와 결제를 **다른 말로** 받는다 — 어느 쪽이 어느 말인지까지 고정한다", () => {
  const fn = body("const handleCheckoutPaid", "// Phase 3C", preview);
  /* 🔴 **한 문장(삼항)이어야 한다.** `if/else` 블록이면 그 안으로 축하·배경 완성이 옮겨 들어갈
     수 있고(검수 미끼 A), 무료 가지에 `return` 을 넣어 뒤를 건너뛸 수도 있다(미끼 C) — 둘 다
     `how` 등장은 2회라 종전 자[尺]를 **통과했다.** 갈라질 블록을 없애는 쪽이 재는 자를
     고치는 것보다 싸다. 그리고 **어느 가지가 어느 말인지**까지 한 정규식에 고정한다 —
     종전엔 `{0,200}` 가 else 가지까지 삼켜서 **분기를 뒤집어도 초록이었다**(검수 미끼). */
  assert.match(
    fn,
    /toast\(\s*how === "free"\s*\?\s*\{ title: FREE_BOOK_OPENED_TITLE, description: FREE_BOOK_OPENED_DESC \}\s*:\s*\{ title: "결제 완료!"/,
    "무료/결제 가지가 뒤집혔거나, 한 문장(삼항)이 아니다 — 블록이 생기면 뒤가 갈라질 길이 열린다",
  );
  /* 🔴 **뒤는 갈라지지 않는다.** 「무료 책은 그림을 덜 굽는다」를 ADR-0068 이 기각했다. */
  for (const shared of ["setHasPaidDigital(true)", "setUnlockCelebration(true)", "completePaidBookInBackground()"]) {
    assert.ok(fn.includes(shared), `${shared} 가 사라졌다 — 무료 책이 반쪽이 된다`);
  }
  /* 중간 `return` 금지 — 어느 경로든 위 셋을 **다** 타야 한다(미끼 C). */
  assert.doesNotMatch(fn, /\breturn\b/, "중간에 빠져나가는 길이 생겼다 — 한쪽 경로가 뒤를 건너뛴다");
  /* `how` 는 둘(파라미터 선언 · 삼항)뿐. 셋이 되면 분기가 또 생긴 것이다. */
  const uses = fn.match(/\bhow\b/g) ?? [];
  assert.equal(uses.length, 2, `how 를 쓰는 자리가 ${uses.length}곳이다 — 둘(선언·삼항)이어야 한다`);
  /* 기본값 금지 — 보내는 쪽이 필수인데 받는 쪽에 기본값이 있으면 「빼도 된다」로 읽힌다. */
  assert.doesNotMatch(fn, /how: PaidHow = /, "받는 쪽에 기본값이 생겼다 — 빼먹어도 된다고 읽힌다");
});

test("문구를 화면에 복제하지 않는다 — 결제 시트·미리보기 **둘 다** (checkoutProduct 단일 소스)", () => {
  /* 종전엔 결제 시트만 훑어서, `PreviewStory` 에 「끝까지 열렸어요」가 박혀도 몰랐다(검수 [사소]). */
  for (const [name, src] of [["CheckoutSheet", sheet], ["PreviewStory", preview]] as const) {
    for (const literal of ["끝까지 무료로 보기", "무료 한 권은 이미 쓰셨어요", "끝까지 열렸어요", "그림이 곧 도착해요"]) {
      assert.ok(
        !src.includes(`"${literal}`) && !src.includes(`>${literal}<`),
        `${name} 에 "${literal}" 가 리터럴로 박혀 있다 — 순번 금칙 자[尺]가 훑는 파일 밖이다`,
      );
    }
  }
});

/* ─────────────────────────────────────────────────────────────────────────────
 * 챗 결제벽 (B 묶음 · ADR-0068) — **두 분기가 서로 다른 근거로** 무료를 말한다
 *
 * 비로그인은 자격을 **모른다**(계정 축) → 낙관적. 로그인됨은 **알 수 있다** → 서버가 명시로
 * 참일 때만. 뒤섞이면 한쪽은 가격을 모른 채 로그인하게 되고, 다른 쪽은 바로 다음 화면
 * (결제 시트)에서 거짓이 된다.
 * ────────────────────────────────────────────────────────────────────────── */
const wall = readFileSync(new URL("../components/ChatPaywall.tsx", import.meta.url), "utf8");

test("🔴 [B] 로그인한 부모의 버튼은 **서버가 참이라 할 때만** 무료를 말한다", () => {
  assert.match(
    wall,
    /const freeEligible = FREE_BOOK_OFFERED && typeof freeOffer === "object" && freeOffer\.eligible === true;/,
    "'loading'·'unavailable' 이 truthy 로 새어 무료를 약속한다 — 또는 은퇴 스위치(ADR-0072)가 빠졌다",
  );
  assert.match(
    wall,
    /(?<![!\w])freeEligible \? \(\s*<>\{CHAT_PAYWALL_FREE_CTA\}<\/>\s*\) : \(\s*<>\{CHAT_PAYWALL_CTA_ACTION\} · \{DIGITAL_PRICE_LABEL\}<\/>\s*\)/,
    /* 🔴 `(?<![!\w])` — 종전 정규식은 앞이 열려 있어 **`!freeEligible ? (` 부정 한 글자를
       통과시켰다**(검수 미끼). 그러면 자격 **없는** 부모와 **조회 중**인 부모에게 무료 버튼이
       뜬다 — 이 단정이 막으려던 바로 그것이다. */
    "버튼의 두 갈래가 뒤집혔거나(부정 한 글자 포함) 분기가 사라졌다 — 자격 없는 부모에게 무료라고 말한다",
  );
});

test("🔴 [B] 무료 버튼에는 금액을 달지 않는다 — 돈이 안 나가는 버튼이다", () => {
  assert.ok(
    !/CHAT_PAYWALL_FREE_CTA\} · \{DIGITAL_PRICE_LABEL/.test(wall),
    "무료 버튼에 금액이 붙었다 — 공짜로 받는 부모가 값을 보고 떠난다",
  );
});

test("🔴 [B] 비로그인 쪽은 자격을 **보지 않는다** — 낙관적 약속이 그 설계다", () => {
  /* ⚠️ **JSX 분기 자체를 앵커로 쓴다.** 처음엔 `indexOf('step === "login"')` 으로 찾았는데
     **내가 이 파일에 쓴 머리 주석**이 먼저 걸려 엉뚱한 구간을 검사했다 — 이 리포가
     `priceBeforeLogin.test.ts` 에 「문자열 리터럴만 본다」로 이미 적어 둔 함정이고, 내가
     그대로 밟았다. 주석에는 `) : step === "login" ? (` 라는 JSX 모양이 안 나온다. */
  const at = wall.indexOf(') : step === "login" ? (');
  assert.ok(at > 0, "비로그인 분기를 못 찾았다 — 구조가 바뀌었으면 이 테스트도 고친다");
  const login = wall.slice(at);
  const end = login.indexOf("\n      ) : (");
  assert.ok(end > 0, "비로그인 분기의 끝을 못 찾았다");
  const branch = login.slice(0, end);
  /* 🔴 **파생값만 막아선 모자랐다** — 검수 미끼가 `freeOffer === 'unavailable' ? …` 로 **원본을
     직접** 보며 통과했다. 로그인 전엔 그 값이 **늘** `'unavailable'` 이라, 그 분기는 곧
     「언제나 결제 문구」다. 자격을 아는 **모든 통로**를 막는다. */
  for (const token of ["freeEligible", "freeOffer", "useFreeBookOffer"]) {
    assert.ok(
      !branch.includes(token),
      `비로그인 분기가 \`${token}\` 로 자격을 본다 — 로그인 전에는 늘 'unavailable' 이라 ` +
        "**언제나 결제 문구**가 떠서, 공짜로 받을 수 있는 부모가 가격을 보고 떠난다",
    );
  }
  assert.match(branch, /CHAT_PAYWALL_FREE_PRICE_LINE/, "비로그인 분기가 무료를 말하지 않는다");
});
