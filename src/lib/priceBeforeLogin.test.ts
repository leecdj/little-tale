/**
 * 🔴 **부모가 가격을 모른 채 로그인하지 않는다** (편집장 확정 2026-10-06 「안 2 + 로그인 한 줄」).
 *
 * ## 실측에서 드러난 구멍
 *
 * 결제 벽의 버튼이 로그인 여부로 갈리는데, **비로그인 쪽에만 금액이 없었다**:
 *   · 로그인함  → 「끝까지 만들고 책 받기 · ₩9,900」
 *   · 비로그인  → 「로그인하고 이어서 만들기」      ← 금액 0건
 *
 * 그래서 처음 온 부모는 **얼마인지 모르는 채 카카오 로그인부터** 해야 했고,
 * 로그인 화면에도 금액이 없어 그 왕복 내내 모른 채였다.
 * (2026-10-06 라이브 실측: 두 화면 글자 전체에서 `9,900` 검색 결과 **각 0건**)
 *
 * **비싸서 떠나는 것과 몰라서 떠나는 것은 다르다** — 뒤쪽은 되돌릴 수 있다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { CHAT_PAYWALL_FREE_PRICE_LINE, DIGITAL_PRICE_LABEL } from "./checkoutProduct.ts";

const strip = (src: string) =>
  src
    .split("\n")
    .filter((l) => {
      const t = l.trim();
      return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
    })
    .join("\n");

const WALL = strip(readFileSync(new URL("../components/ChatPaywall.tsx", import.meta.url), "utf8"));
const LOGIN = strip(readFileSync(new URL("../pages/Login.tsx", import.meta.url), "utf8"));

test("🔴 결제 벽의 **비로그인** 분기에 금액이 있다 — 여기가 비어 있던 자리다", () => {
  const at = WALL.indexOf('step === "login"');
  assert.ok(at > 0, "로그인 분기를 못 찾았다 — 구조가 바뀌었으면 이 테스트도 고친다");
  const branch = WALL.slice(at, at + 1400);
  /* 🔴 [2026-10-14 · ADR-0068] 종전엔 `DIGITAL_PRICE_LABEL` **식별자**가 이 분기에 있는지
     봤는데, 금액이 `CHAT_PAYWALL_FREE_PRICE_LINE` 상수 **안으로** 들어갔다. 지키려는 것은
     식별자가 아니라 **부모가 금액을 본다**는 사실이라, 둘을 함께 본다 — 줄이 거기 서고,
     그 줄이 실제로 금액을 담는다. */
  assert.ok(
    /CHAT_PAYWALL_FREE_PRICE_LINE/.test(branch),
    "비로그인 분기에 가격 줄이 없다 — 부모가 얼마인지 모른 채 로그인하게 된다",
  );
  assert.ok(
    CHAT_PAYWALL_FREE_PRICE_LINE.includes(DIGITAL_PRICE_LABEL),
    "가격 줄이 금액을 담지 않는다 — 줄은 섰는데 숫자가 없으면 같은 구멍이다",
  );
});

test("🔴 가격은 버튼 **위**에 온다 — 안에 넣으면 순서가 흐려진다(안 1 기각)", () => {
  /* 🔴 `step === "login"` **이라는 문자열**을 찾으면 안 된다 — 2026-10-15 에 그 비교가
     분기 **위**(고지 한 줄의 삼항)에도 생기면서 이 자[尺]가 엉뚱한 지점을 집었다.
     찾아야 하는 것은 **분기가 열리는 자리**다. */
  const at = WALL.indexOf(': step === "login" ? (');
  assert.ok(at > 0, "비로그인 분기 자체가 없다");
  const branch = WALL.slice(at, at + 1400);
  const iPrice = branch.indexOf("CHAT_PAYWALL_FREE_PRICE_LINE");
  const iBtn = branch.indexOf("로그인하고 이어서 만들기");
  assert.ok(iPrice > 0 && iBtn > 0, "두 지점 중 하나를 못 찾았다");
  assert.ok(iPrice < iBtn, "가격이 버튼보다 아래다 — 「무엇을 → 얼마에 → 누른다」 순서가 깨진다");
});

/**
 * 🔴 **「또 돈 나가나?」에 답하는 자리 — 답이 바뀌었다** (2026-10-14 · ADR-0068).
 *
 * 종전 답은 「한 번 결제로 끝」이었다. 첫 권이 무료가 된 지금 **이 책에는 결제가 없으므로**
 * 그 말은 쓸 수 없다. 새 답은 「끝까지 무료 · 다음 책부터 ₩9,900」 — 같은 질문에 **다른
 * 사실**로 답한다(이 권은 공짜고, 값은 다음 권부터다).
 */
test("🔴 가격 줄이 「이 책은 공짜 · 다음부터 값이 있다」를 둘 다 말한다", () => {
  const line = CHAT_PAYWALL_FREE_PRICE_LINE.replace(/\u00A0/g, " ");
  assert.match(line, /끝까지 무료/, "무료라는 말이 없다 — 이 줄의 첫 번째 일이다");
  assert.match(line, /다음 책부터/, "다음 권의 값을 말하지 않는다 — 「또 돈 나가나?」가 남는다");
  assert.ok(WALL.includes("CHAT_PAYWALL_FREE_PRICE_LINE"), "벽이 그 줄을 안 쓴다");
  /* 🔴 **「한 번 결제로 끝」류로 되돌아가지 않는다** — 이 책에는 결제가 없다. 되돌리면
     무료로 받은 부모에게 「결제」를 말하게 된다. */
  for (const banned of ["한 번 결제", "결제로 끝"]) {
    assert.ok(!line.includes(banned), `「${banned}」은 이 책에 결제가 있다는 말이다 — 공짜로 받는다`);
  }
  // 지킬 수 없는 약속으로 되돌아가지 않는다(checkoutProduct 의 같은 규율).
  for (const banned of ["평생", "영구"]) {
    assert.ok(!line.includes(banned), `「${banned}」은 회사 존속을 약속하는 말이다 — 통제 밖이다`);
  }
});

/**
 * 🔴 **줄은 항목과 항목 사이에서만 끊긴다** (편집장 지적 2026-10-06).
 *
 * 한국어 `break-keep` 은 "공백에서만 줄을 끊는다"라, **항목 안 공백이 그대로 개행 지점**이다.
 * 처음 넣었을 때 로그인 화면에서 「… 지금은 결제하지 / **않아요**」로 갈라져
 * 마지막 줄에 두 글자만 남았다. 같은 사고가 2026-08-05 에도 있었다(「··· 평생 / 소장」).
 *
 * 그래서 **항목 안쪽은 전부 NBSP**, 항목 사이(" · ")만 일반 공백이다.
 */
test("🔴 가격 문구의 항목 «안쪽» 공백은 전부 NBSP다 — 일반 공백이면 거기서 끊긴다", () => {
  /* 상수가 하나로 합쳐졌으므로 **항목 구분자(" · ")로 쪼개** 각 항목을 본다. 규율은 그대로다:
     항목 안쪽은 NBSP, 항목 사이만 일반 공백 → 줄은 항목과 항목 사이에서만 끊긴다. */
  const items = CHAT_PAYWALL_FREE_PRICE_LINE.split(" · ");
  assert.ok(items.length >= 2, "항목 구분자(' · ')가 없다 — 끊길 자리가 없어 화면 밖으로 삐져나간다");
  for (const [i, item] of items.entries()) {
    assert.ok(item.includes("\u00A0"), `항목 ${i + 1}(${item}) 에 NBSP 가 없다`);
    assert.ok(
      !/ /.test(item),
      `항목 ${i + 1}(${item}) 에 일반 공백이 있다 — 거기서 줄이 끊겨 낱말 하나가 혼자 남는다`,
    );
  }
});

test("🔴 로그인 부제도 항목 안쪽이 NBSP다 — 「않아요」가 혼자 떨어지던 자리", () => {
  /**
   * ⚠️ **문자열 리터럴만 본다.** 처음엔 `indexOf("지금은")` 으로 찾았는데
   *    **내가 쓴 주석**(「…『지금은 결제하지 않는다』를 말한다…」)이 먼저 걸려
   *    엉뚱한 자리를 검사하고 빨개졌다. 주석에 같은 말을 적어 둔 것이 원인이다.
   */
  const m = LOGIN.match(/\?\s*`만들던[^`]*`/);
  assert.ok(m, "chat-return 부제 리터럴을 못 찾았다");
  const literal = m[0];
  assert.ok(
    literal.includes("\u00A0"),
    "로그인 부제의 항목 안쪽이 일반 공백이다 — 「않아요」가 다시 혼자 떨어진다",
  );
  // 항목 사이(" · ")는 **일반 공백**이어야 한다 — 전부 묶으면 한 줄로 삐져나간다.
  assert.ok(
    / · /.test(literal),
    "항목 구분자까지 NBSP 다 — 끊길 자리가 없어 화면 밖으로 삐져나간다",
  );
});

test("🔴 결제 분기에는 금액이 **두 번** 나오지 않는다", () => {
  // 그쪽 버튼이 이미 `… · ₩9,900` 을 달고 있다. 줄을 또 넣으면 같은 숫자가 두 번이다.
  const at = WALL.indexOf("CHAT_PAYWALL_CTA_ACTION} · {DIGITAL_PRICE_LABEL");
  assert.ok(at > 0, "결제 분기의 가격 표기를 못 찾았다");
  const after = WALL.slice(at, at + 400);
  assert.ok(
    !after.includes("CHAT_PAYWALL_FREE_PRICE_LINE"),
    "결제 분기에도 가격 줄이 들어갔다 — 같은 숫자가 두 번 보인다",
  );
});

test("🔴 로그인 화면이 금액과 **「지금은 결제하지 않아요」**를 함께 말한다", () => {
  assert.ok(
    /chat-return[\s\S]{0,400}DIGITAL_PRICE_LABEL/.test(LOGIN),
    "결제 벽에서 온 사람에게 금액을 안 보여준다 — 왕복 내내 모른 채다",
  );
  // ⚠️ 항목 안쪽이 NBSP 라 일반 공백으로는 못 찾는다.
  assert.ok(
    LOGIN.replace(/\u00A0/g, " ").includes("지금은 결제하지 않아요"),
    "금액만 적었다 — 「로그인하면 바로 빠져나가나」로 읽힌다. 뒷말이 본체다",
  );
});

test("🔴 가격 안내가 **결제 벽에서 온 사람에게만** 간다 — 책 보러 온 사람에겐 소음이다", () => {
  // 삼항 분기가 붙어 있어 «앞뒤 N글자»로는 못 가른다(그 창이 옆 분기를 집어삼킨다).
  // 대신 **부제 문구 전체에서 금액이 몇 번 나오는지**를 센다 — 정확히 한 번이어야 한다.
  const start = LOGIN.indexOf("isChatEntry");
  const end = LOGIN.indexOf('"내 책장이 기다리고 있어요"');
  assert.ok(start > 0 && end > start, "부제 분기 블록을 못 찾았다");
  const subtitle = LOGIN.slice(start, end);
  const hits = subtitle.match(/DIGITAL_PRICE_LABEL/g) ?? [];
  assert.equal(
    hits.length,
    1,
    `부제 분기에 금액이 ${hits.length}곳 — chat-return 하나뿐이어야 한다 ` +
      "(책 보러 온 사람·챗 시작하러 온 사람에게는 소음이다)",
  );
  // 그 하나가 chat-return 분기인지 확인
  const iChatReturn = subtitle.indexOf("chat-return");
  const iPrice = subtitle.indexOf("DIGITAL_PRICE_LABEL");
  assert.ok(iChatReturn > 0 && iPrice > iChatReturn, "금액이 chat-return 분기에 있지 않다");
});

/**
 * 🔴 **[2026-10-15 편집장 판정 ⑶-A] 같은 패널에서 두 줄이 싸우지 않는다.**
 *
 * 종전 고지는 「…완성하려면 **결제가 필요합니다**」인데 바로 아래 가격 줄이 「끝까지 **무료**」였다.
 * ⚠️ 그리고 이 고지는 `step` 분기 **위**에 있어 **로그인한 부모도 본다** — 그래서 판정 문구
 *    「로그인이 필요해요」를 한 줄로 쓰면 그 사람에게 거짓이 된다. 상태별로 가른다.
 */
test("🔴 [⑶-A] 고지가 「결제가 필요」를 말하지 않는다 — 바로 아래가 「무료」다", () => {
  /* 🔴 `.tsx` 를 import 하지 않는다(이 파일은 node --test 다) — 소스에서 뽑는다.
     그래서 **상수 두 개가 다 있는지**부터 본다. 하나가 사라지면 아래 단정이 조용히 0건이 된다. */
  const lines = [...WALL.matchAll(/export const CHAT_PAYWALL_COPY(?:_LOGIN)? =\s*\n?\s*"([^"]+)";/g)].map((m) => m[1]);
  assert.equal(lines.length, 2, "고지 상수가 둘이 아니다 — 상태별 분기가 사라졌거나 모양이 바뀌었다");
  for (const line of lines) {
    for (const banned of ["결제가 필요", "결제를 해야"]) {
      assert.ok(!line.includes(banned),
        `고지가 「${banned}」라고 말한다 — 같은 패널의 가격 줄은 「끝까지 무료」다`);
    }
  }
});

test("🔴 [⑶-A] 기본 고지는 **로그인을 요구하지 않는다** — 로그인한 부모도 이 줄을 본다", () => {
  const base = /export const CHAT_PAYWALL_COPY =\s*\n?\s*"([^"]+)";/.exec(WALL);
  const login = /export const CHAT_PAYWALL_COPY_LOGIN =\s*\n?\s*"([^"]+)";/.exec(WALL);
  assert.ok(base && login, "고지 상수 둘 중 하나를 못 찾았다");
  assert.ok(!/로그인/.test(base![1]),
    "기본 고지가 로그인을 요구한다 — 이 줄은 분기 위라 **이미 로그인한 부모**도 본다(거짓)");
  assert.match(login![1], /로그인/,
    "비로그인 고지가 로그인을 말하지 않는다 — 판정 ⑶-A 의 근거가 「실제로 다음에 일어나는 일」이다");
  assert.match(WALL, /step === "login" \? CHAT_PAYWALL_COPY_LOGIN : CHAT_PAYWALL_COPY/,
    "패널이 상태별로 고르지 않는다 — 한쪽 상태에서 반드시 거짓이 된다");
});
