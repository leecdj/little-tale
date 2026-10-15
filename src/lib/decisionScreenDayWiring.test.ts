/**
 * decisionScreenDayWiring.test.ts — **판단 화면은 낮이다** (편집장 판정 2026-10-15).
 *
 * ## 왜 자[尺]가 필요한가
 *
 * 이 한 줄은 **되돌리기가 너무 쉽다.** 2026-10-08 에 「틀은 전부 밤」이 서고 10-09 에
 * 「결제 팝업도 밤으로」가 왔다 — 즉 **일관성 쪽 중력이 세다.** 다음에 누가 「시트만 혼자
 * 밝네」라고 느끼면 `theme-night` 한 단어를 도로 붙이고 끝이다. 그러면 낯선 부모가 돈을 낼지
 * 판단하는 **유일한 화면**이 말없이 밤으로 돌아간다.
 *
 * ## 무엇을 지키나 — 「밝게 칠한다」가 아니라 「예외를 두지 않는다」
 *
 * `DESIGN.md` §3-N 의 기본값이 이미 「겹(다이얼로그·시트) = 밝은 면 그대로, 강조색만 금빛」이다.
 * 그러므로 올바른 구현은 **클래스를 안 다는 것**이고, 올바른 가드는 **클래스가 없음을 보는 것**이다.
 * 새 색을 칠해 두면 토큰 체계 밖으로 나가므로 그쪽도 함께 막는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sheet = readFileSync(new URL("../components/CheckoutSheet.tsx", import.meta.url), "utf8");

/**
 * `DialogContent` 열린 태그의 **코드만** — 주석을 먼저 걷는다.
 *
 * ⚠️ 처음엔 안 걷었는데, 그 태그 바로 위의 **내가 쓴 사고 경위 주석**이 `border-white/10` 을
 *    설명하느라 그 문자열을 담고 있어서 **자기 자신에 걸렸다**(실측). 이 리포가 같은 함정을
 *    `priceBeforeLogin.test.ts`·`shareButtonLabel.test.ts` 에 두 번 적어 뒀고, 나는 이 세션에서
 *    이걸로 세 번째 걸렸다 — 금칙어를 **금지한다고 적는 주석**이 늘 같이 있기 때문이다.
 */
const dialogTag = (() => {
  const a = sheet.indexOf("<DialogContent");
  assert.ok(a > 0, "DialogContent 를 못 찾았다 — 구조가 바뀌면 이 자[尺]도 고친다");
  const code = sheet.slice(a).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  const b = code.indexOf(">");
  assert.ok(b > 0, "열린 태그의 끝을 못 찾았다");
  return code.slice(0, b);
})();

test("🔴 결제 시트가 밤으로 돌아가지 않는다 — 돈을 낼지 판단하는 유일한 화면이다", () => {
  assert.ok(
    !/\btheme-night\b/.test(dialogTag),
    "결제 시트에 `theme-night` 가 다시 붙었다 — 편집장 판정 「판단 화면만 낮」(2026-10-15)을 되돌린다. " +
      "되돌리려면 그 판정을 먼저 뒤집고 이 테스트를 지울 것",
  );
});

test("🔴 밝게 만드는 방법이 «예외를 걷는 것»이어야 한다 — 손으로 색을 칠하지 않는다", () => {
  /* 고정색을 박으면 `html.lt-night [role="dialog"]` 의 금빛 강조·토큰 체계 밖으로 나간다.
     §3-N 의 「`bg-white`·`bg-[hsl(…)]` 같은 고정색은 쓰지 않는다」와 같은 규율. */
  assert.ok(
    !/bg-white|bg-\[hsl\(|bg-\[#/.test(dialogTag),
    "시트 틀에 고정색을 칠했다 — 밝게 하는 방법은 `theme-night` 예외를 걷는 것이지 색을 칠하는 것이 아니다",
  );
  /* 어두운 면을 전제한 테두리도 남으면 안 된다 — 밝은 면에서 보이지 않는다. */
  assert.ok(
    !/border-white\//.test(dialogTag),
    "어두운 면을 전제한 테두리(`border-white/…`)가 남았다 — 밝은 면에서는 보이지 않는다",
  );
});

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

test("밤 화면 위 시트의 강조색이 **금빛 범위**다 — 존재만 보면 코랄로 바뀌어도 통과한다", () => {
  /* ⚠️ **토큰 블록을 집는다** — 같은 선택자로 시작하는 규칙이 파일에 둘(아래 `:disabled` 포함)이라,
     첫 매치를 쓰면 엉뚱한 블록을 재고 「--primary 가 없다」로 빨개진다(실측). 본문에 `--primary`
     가 있는 블록만 고른다. */
  const block = [...css.matchAll(/html\.lt-night \[role="dialog"\][^{]*\{([^}]*)\}/g)]
    .map((m) => m as RegExpMatchArray)
    .find((m) => m[1].includes("--primary:"));
  assert.ok(block, "`html.lt-night [role=dialog]` 토큰 재정의가 사라졌다 — 밝은 시트에서 코랄 버튼이 혼자 튄다");
  /* 🔴 **값까지 본다.** 초판은 `--hero-from` 의 **존재만** 봐서, 값을 코랄(`10 82% 66%`)로 바꾼
     미끼가 초록으로 통과했다(검수 지적) — 테스트 이름이 보증하지 않는 것을 보증하는 척했다.
     금빛 = 색상환 30~50도. 그 밖이면 「금빛」이 아니다. */
  for (const token of ["--primary", "--hero-from", "--hero-to"]) {
    const m = new RegExp(`${token}:\\s*(\\d+)\\s`).exec(block[1]);
    assert.ok(m, `${token} 이 없다`);
    const hue = Number(m[1]);
    assert.ok(hue >= 30 && hue <= 50, `${token} 의 색상환이 ${hue}도다 — 금빛(30~50) 밖이다. 코랄로 돌아가면 밝은 시트에서 혼자 튄다`);
  }
});

test("🔴 밝은 시트의 «결제 처리 중» 버튼이 남색 덩어리가 되지 않는다 — 돈이 나가는 순간이다", () => {
  /* `html.lt-night [class*="from-hero-from"]:disabled` 는 **어두운 면 전제**(남색 + 크림 50%)다.
     시트가 크림이 된 뒤 그 규칙이 그대로 먹으면 「결제 처리 중…」에 **반쪽 밤**이 뜬다
     (브라우저 실측 `rgb(43,48,80)` — 검수 발견). 대화상자 안에서는 베이스의 `opacity-50` 으로 돌린다. */
  assert.match(
    css,
    /html\.lt-night \[role="dialog"\] \[class\*="from-hero-from"\]:disabled[\s\S]{0,260}opacity: \.5/,
    "밝은 시트 안의 비활성 버튼 규칙이 없다 — 「결제 처리 중…」에 크림 시트 위로 남색 버튼이 뜬다",
  );
  /* 그 규칙이 **새 색을 칠하지 않는지**도 본다 — 활성과 같은 토큰이어야 한다. */
  const blk = /html\.lt-night \[role="dialog"\] \[class\*="from-hero-from"\]:disabled[\s\S]*?\{([\s\S]*?)\}/.exec(css);
  assert.ok(blk && /var\(--hero-from\)[\s\S]*var\(--hero-to\)/.test(blk[1]), "비활성 규칙이 토큰이 아닌 고정색을 칠했다");
});
