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
import {
  CHAT_PAYWALL_PRICE_LINE_LEAD,
  CHAT_PAYWALL_PRICE_LINE_SUFFIX,
} from "./paywallCopy.ts";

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
  assert.ok(
    /DIGITAL_PRICE_LABEL/.test(branch),
    "비로그인 분기에 금액이 없다 — 부모가 얼마인지 모른 채 로그인하게 된다",
  );
});

test("🔴 가격은 버튼 **위**에 온다 — 안에 넣으면 순서가 흐려진다(안 1 기각)", () => {
  const at = WALL.indexOf('step === "login"');
  const branch = WALL.slice(at, at + 1400);
  const iPrice = branch.indexOf("DIGITAL_PRICE_LABEL");
  const iBtn = branch.indexOf("로그인하고 이어서 만들기");
  assert.ok(iPrice > 0 && iBtn > 0, "두 지점 중 하나를 못 찾았다");
  assert.ok(iPrice < iBtn, "가격이 버튼보다 아래다 — 「무엇을 → 얼마에 → 누른다」 순서가 깨진다");
});

test("🔴 「한 번 결제로 끝」이 금액과 함께 온다 — 「또 돈 나가나?」를 같이 끈다", () => {
  // ⚠️ 공백이 **NBSP**다. 일반 공백으로 비교하면 이 단언이 틀린 이유로 빨개진다.
  assert.equal(CHAT_PAYWALL_PRICE_LINE_SUFFIX.replace(/\u00A0/g, " "), "한 번 결제로 끝");
  assert.ok(
    WALL.includes("CHAT_PAYWALL_PRICE_LINE_SUFFIX"),
    "벽이 그 문구를 안 쓴다",
  );
  // 지킬 수 없는 약속으로 되돌아가지 않는다(checkoutProduct 의 같은 규율).
  for (const banned of ["평생", "영구"]) {
    assert.ok(
      !CHAT_PAYWALL_PRICE_LINE_SUFFIX.includes(banned),
      `「${banned}」은 회사 존속을 약속하는 말이다 — 통제 밖이다`,
    );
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
  for (const [name, v] of [
    ["LEAD", CHAT_PAYWALL_PRICE_LINE_LEAD],
    ["SUFFIX", CHAT_PAYWALL_PRICE_LINE_SUFFIX],
  ] as const) {
    assert.ok(v.includes("\u00A0"), `${name} 에 NBSP 가 없다`);
    assert.ok(
      !/ /.test(v),
      `${name} 에 일반 공백이 있다 — 거기서 줄이 끊겨 낱말 하나가 혼자 남는다`,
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
    !after.includes("CHAT_PAYWALL_PRICE_LINE_SUFFIX"),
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
