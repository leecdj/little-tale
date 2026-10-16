import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * 잠긴 미리보기의 큰 버튼이 **무엇을 약속하나** — 배선 자[尺].
 *
 * 왜 생겼나 (2026-10-16 · Aside 로그아웃 실화면): 잠긴 화면 버튼이
 * 「○○의 전체 동화책 받기 · ₩9,900」 하나뿐이라 **첫 권 무료 약속이 안 보였다.** 무료는
 * 그 ₩9,900 버튼을 눌러 결제 시트에 들어가야 맨 아래에서만 보였다 — 자격을 묻는 훅이
 * **시트 안**에만 있었기 때문이다.
 *
 * 🔴 이 파일이 지키는 것은 「무료가 보인다」만이 아니다. **「못 지킬 약속을 안 한다」**가 같이 걸려
 *    있다 — 이미 무료를 쓴 부모에게 「끝까지 무료」를 보이면 누른 뒤 402 로 되돌려야 하고,
 *    그건 10-15 검수가 「돈 새는 경로」로 잡은 것과 같은 종류다.
 */

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
/** 주석 제거 — 내가 주석에 쓴 설명이 단정을 만족시키는 함정을 피한다(이 리포의 반복 선례). */
const codeOf = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

test("🔴 [보인다] 잠긴 화면이 **스스로** 자격을 묻는다 — 시트에 들어가야 보이면 안 된다", () => {
  const src = codeOf("pages/PreviewStory.tsx");
  assert.match(src, /useFreeBookOffer\(\)/, "PreviewStory 가 자격을 안 묻는다 — 무료가 결제 시트 안에서만 보이던 그 상태로 돌아갔다");
  assert.match(src, /freeFace=\{lockedFreeFace\}/, "잠긴 패널에 얼굴을 안 넘긴다");
  /* 패널이 두 곳에 그려진다 — 둘 다 받아야 한 쪽만 옛 얼굴로 남지 않는다. */
  const n = (src.match(/freeFace=\{lockedFreeFace\}/g) ?? []).length;
  assert.equal(n, 2, `얼굴을 넘기는 자리가 ${n}곳이다 — 패널이 그려지는 두 곳 모두여야 한다`);
});

test("🔴 [모순] **같은 화면의 다른 큰 버튼**도 같은 얼굴을 쓴다", () => {
  /* 🔴 1차 검수 [심각]: 패널만 고쳤더니 `showUnlockCta` 상시 버튼이 「전체 동화책 받기 · ₩9,900」
     으로 남아, 비로그인 부모가 한 화면에서 **무료 약속과 가격을 동시에** 봤다. 약속이 화면 안에서
     모순이었고, 초판 자[尺]는 패널만 세고 있어 **이 자리를 아예 몰랐다.** */
  const src = codeOf("pages/PreviewStory.tsx");
  const i = src.indexOf("showUnlockCta &&");
  assert.ok(i > 0, "showUnlockCta 상시 버튼을 못 찾았다 — 이 단정이 조용히 0건이 됐다");
  const btn = src.slice(i, i + 700);
  assert.match(btn, /lockedFreeFace === 'none'/, "상시 큰 버튼이 얼굴을 안 탄다 — 패널은 무료를 말하는데 이 버튼은 ₩9,900 을 말한다");
  assert.match(btn, /FREE_BOOK_LOCKED_CTA|FREE_BOOK_CTA/, "상시 큰 버튼에 무료 문구가 없다");
  /* 🔴 **가격만 말하는 큰 버튼이 또 생기면** 같은 사고가 반복된다 — 잠긴 화면의 `PAYWALL_CTA_ACTION`
     사용처를 센다. 늘어나면 그 자리도 얼굴을 타는지 사람이 확인하고 이 숫자를 고친다. */
  const uses = (src.match(/PAYWALL_CTA_ACTION/g) ?? []).length;
  assert.equal(uses, 2, `PreviewStory 의 PAYWALL_CTA_ACTION 사용이 ${uses}곳이다(import 1 + 버튼 1 기대) — 새 큰 버튼이 생겼다면 얼굴을 태웠는지 확인할 것`);
});

test("🔴 [약속] 세 얼굴이 **그 순서대로** 갈린다 — 모르면 약속하지 않는다", () => {
  const src = codeOf("pages/PreviewStory.tsx");
  const i = src.indexOf("const lockedFreeFace");
  assert.ok(i > 0, "lockedFreeFace 판정이 없다 — 이 단정이 조용히 0건이 됐다");
  const body = src.slice(i, i + 420);

  /* ① 모르는 동안은 약속하지 않는다. */
  assert.match(body, /authLoading \? 'none'/, "세션을 모르는 동안 약속한다 — 랜딩의 `pending` 규율과 어긋난다");
  /* ② 비로그인은 낙관적으로 — 자격 축이 계정이라 서버가 답할 수 없다(ADR-0068). */
  assert.match(body, /!isLoggedIn \? 'login'/, "비로그인에게 무료를 안 보인다 — Aside 가 잡은 바로 그 화면으로 되돌아갔다");
  /* ③ 🔴 로그인 뒤에는 **서버가 명시로 참일 때만**. truthy 로 느슨해지면 못 지킬 약속이 된다. */
  assert.match(body, /eligible === true/, "자격을 `=== true` 로 안 본다 — 'loading'·'unavailable' 이 새어 못 지킬 약속이 된다");
  assert.ok(
    body.indexOf("authLoading") < body.indexOf("!isLoggedIn") && body.indexOf("!isLoggedIn") < body.indexOf("eligible === true"),
    "세 얼굴의 순서가 바뀌었다 — 모름 → 비로그인 → 명시 자격 순이어야 한다",
  );
});

test("🔴 [문구] 무료 얼굴에서 가격은 **작게 아래로**, 「한 번 결제」는 쓰지 않는다", () => {
  const src = codeOf("components/PaywallGate.tsx");
  /* 큰 버튼: 세 얼굴이 각자 다른 말을 한다. */
  assert.match(src, /freeFace === 'none'[\s\S]{0,220}PAYWALL_CTA_ACTION/, "'none' 얼굴이 결제 문구를 안 쓴다");
  assert.match(src, /freeFace === 'login' \? FREE_BOOK_LOCKED_CTA : FREE_BOOK_CTA/, "'login'/'free' 가 서로 다른 문구를 안 쓴다 — 로그인한 부모에게 「카카오로 로그인하고」는 거짓이다");
  /* 🔴 「한 번 결제」는 **이 책에 결제가 없으므로** 무료 얼굴에서 거짓이다. */
  /* ⚠️ 「PERSONA_UI 뒤에 분기가 있나」로 재면 안 된다 — 분기가 그 **앞**에 있어서 참인 코드를
     빨갛게 만든다(초판이 그랬다). 분기가 **두 곳**(큰 버튼 + 가격 줄)인지로 센다. */
  const branches = (src.match(/freeFace === 'none'/g) ?? []).length;
  assert.equal(branches, 2, `얼굴 분기가 ${branches}곳이다 — 큰 버튼과 가격 줄 **둘 다** 갈려야 한다(한쪽만 갈리면 무료인데 「한 번 결제」가 남는다)`);
  assert.match(src, /한 번 결제[\s\S]{0,200}FREE_BOOK_NEXT_PRICE_NOTE|FREE_BOOK_NEXT_PRICE_NOTE[\s\S]{0,200}한 번 결제/, "두 가격 줄이 한 분기 안에 같이 있지 않다");
  assert.match(src, /FREE_BOOK_NEXT_PRICE_NOTE\(DIGITAL_PRICE_LABEL\)/, "다음 책 값을 상수에서 안 꽂는다");
  /* 금액을 손으로 적지 않는다 — 가격을 바꾸는 날 이 줄만 옛 가격으로 굳는다. */
  assert.ok(!/9,?900/.test(src), "PaywallGate 에 금액이 리터럴로 박혀 있다");
});

test("🔴 [동작] 라벨만 바꾸고 **하는 일은 안 바꿨다** — 약관 고지를 건너뛰지 않는다", () => {
  /* 잠긴 화면에서 바로 카카오로 보내면 시트 안의 `TermsClickNotice`·어른 확인을 건너뛴다.
     그건 라벨 한 줄이 아니라 법정 고지 경로를 옮기는 일이라 따로 판정받는다. */
  const src = codeOf("components/PaywallGate.tsx");
  const i = src.indexOf("onClick={onPayClick}");
  assert.ok(i > 0, "큰 버튼이 `onPayClick`(결제 시트 열기)을 안 부른다 — 무료 얼굴이 흐름을 바꿨다면 약관 고지 경로를 확인할 것");
  assert.ok(!/startKakao/.test(src), "잠긴 화면이 카카오를 직접 띄운다 — 시트의 약관 고지·어른 확인을 건너뛴다");
});
