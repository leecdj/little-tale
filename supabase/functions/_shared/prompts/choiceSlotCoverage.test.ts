/**
 * choiceSlotCoverage.test.ts — "아이 선택이 책에 반영된다" 커버리지 가드.
 *
 * ## 왜 필요한가 (2026-07-30 스토리 파이프라인 감사 F5)
 * `companionBookProse.ts`의 저작 배열은 48개(6테마×4배경×2분기)인데, 아이 선택을 꽂는
 * `%*_ACT%` 슬롯이 **테마마다 들쭉날쭉했다.** 특히 `%MID_ACT%`(Q6)는
 * growth **0/8** · family 6/8 · friendship 6/8 로, growth는 챗에서 멀쩡히 선택지를 제시해
 * 놓고 **책 본문엔 그 선택이 전혀 안 들어갔다.**
 *
 * 이건 "아이가 공동 저자"(CLAUDE.md Critical 차별점 #1)와 직접 충돌하는데,
 * typecheck·기존 테스트 어디에도 걸리지 않는다 — 문장이 문법적으로 멀쩡하기 때문이다.
 * 새 배경/테마를 저작하면서 슬롯을 빠뜨리면 **조용히 같은 구멍이 생긴다.** 그래서 수치로 못박는다.
 *
 * ⚠️ `%PLAY_ACT%`(Q1)는 여기서 강제하지 않는다 — "Q1 놀이 카드는 챗 워밍업이라 책 미반영"이
 * 편집장 결정으로 문서화돼 있어(`companionBook.ts`) 커버리지가 의도적으로 낮다.
 * 그 항목은 제품 결정이 먼저다(감사 F4).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookBodyProseFor, introProseFor, playProseFor } from "./companionBookProse.ts";
import { paletteV2For } from "./companionPalette.ts";

const THEMES = ["ADVENTURE", "FAMILY", "FRIENDSHIP", "GROWTH", "MAGIC", "NATURE"] as const;

/**
 * 경로 이름 → **책 전문**(p1부터 마지막 쪽까지).
 *
 * [15장 전환 2026-08-04] 옛 구현은 companionBookProse.ts를 **소스로 파싱**해
 * `const THEME_S0_A: string[]` 를 찾았다. 그 파일이 이제 생성물(gen_book_prose.ts)이라
 * 이름 붙은 상수가 없다 — **접근자로 읽는다.** 파싱이 조용히 비는 위험은
 * "48개여야 한다"는 아래 단정이 그대로 막는다.
 *
 * 🔴 [10장 컷오버 2026-09-01] 종전엔 `bookBodyProseFor`만 읽었다 — 그건 `pagesOf().slice(2)`라
 *    **p1·p2를 잘라낸다.** 15장에서는 `%APPROACH_ACT%`가 p3에 있어 우연히 맞았지만, 10장 계약은
 *    그 토큰을 **p2로 당긴다**(p1=무대+놀이 · p2=발견). 그대로 두면 「48곳 누락」이 뜨는데
 *    진짜로 없는 게 아니라 **안 보고 있는 것**이다. 조립부(`companionBook.ts`)는 이미 p1·p2를
 *    같은 필터에 태우고 있었고, 자를 안 고친 것은 이 테스트뿐이었다.
 *    아이 선택이 «책»에 반영되는지를 묻는 가드이므로 검사 범위도 책 전문이어야 한다.
 */
function arrays(): Map<string, string> {
  const out = new Map<string, string>();
  for (const T of THEMES) {
    const theme = T.toLowerCase();
    const backgrounds = paletteV2For(theme).backgrounds;
    for (let s = 0; s < 4; s++) for (const [bi, br] of [[0, "A"], [1, "B"]] as const) {
      const body = bookBodyProseFor(theme, s, bi);
      if (!body?.length) continue;
      const whole = [
        introProseFor(theme, backgrounds[s], bi),
        playProseFor(theme, backgrounds[s], bi),
        ...body,
      ].filter(Boolean).join("\n");
      out.set(`${T}_S${s}_${br}`, whole);
    }
  }
  return out;
}

test("저작 배열이 48개다 — 파싱이 깨지면 이 가드가 조용히 빈다", () => {
  const a = arrays();
  assert.equal(a.size, 48, `저작 배열 ${a.size}개 — 정규식이 깨졌거나 테이블이 바뀌었다`);
  for (const t of THEMES) {
    const n = [...a.keys()].filter((k) => k.startsWith(`${t}_`)).length;
    assert.equal(n, 8, `${t}: ${n}/8`);
  }
});

for (const slot of ["%APPROACH_ACT%", "%OBSTACLE_ACT%", "%MID_ACT%", "%SOL1_ACT%", "%CELEBRATE_ACT%"]) {
  test(`${slot} — 48개 저작 배열 전부에 있다 (아이 선택이 모든 조합에서 책에 반영)`, () => {
    const missing = [...arrays().entries()]
      .filter(([, body]) => !body.includes(slot))
      .map(([name]) => name);
    assert.deepEqual(
      missing,
      [],
      `${slot} 누락 ${missing.length}곳 — 그 조합은 아이가 뭘 골라도 책 문장이 고정된다:\n${missing.join(", ")}`,
    );
  });
}

/**
 * 토큰 화이트리스트 가드 (2026-07-30 감사 F3).
 * companionBook.ts가 실제로 치환하는 토큰은 아래 8종이 전부다. 저작 템플릿에 목록 밖
 * %TOKEN%을 쓰면(죽은 %ITEM1% 재사용·오타 %MIDACT% 등) 치환이 안 돼 **원시 토큰이
 * 아이 책 본문에 그대로 샌다** — 그걸 여기서 차단한다. 새 토큰을 추가하려면
 * companionBook.ts의 fillSlots/fillChoiceSlots 치환과 이 목록을 함께 갱신할 것.
 */
const SUBSTITUTED_TOKENS = new Set([
  "%PLAY_ACT%", "%APPROACH_ACT%", "%OBSTACLE_ACT%", "%MID_ACT%", "%CELEBRATE_ACT%",
  "%HELPER_가%", "%HELPER_와%", "%SOL1_ACT%",
]);


/** 48경로 × 15장 전문 — 아이가 읽는 문자열 전부. */
function wholeCorpus(): string {
  const parts: string[] = [];
  for (const T of THEMES) {
    const theme = T.toLowerCase();
    const bgs = paletteV2For(theme)?.backgrounds ?? [];
    for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
      parts.push(introProseFor(theme, bgs[s], bi) ?? "", playProseFor(theme, bgs[s], bi) ?? "");
      parts.push(...(bookBodyProseFor(theme, s, bi) ?? []));
    }
  }
  return parts.join("\n");
}

test("저작 템플릿의 %TOKEN%은 전부 치환 화이트리스트 안에 있다 — 밖이면 원시 토큰이 책에 샌다", () => {
  // [15장 전환 2026-08-04] 소스 파싱 → 접근자. 주석을 걷어낼 필요가 없어졌다 —
  // 이제 **아이가 실제로 읽는 문자열만** 본다(p1·p2 포함, %PLAY_ACT%가 거기 산다).
  const found = new Set(wholeCorpus().match(/%[A-Z][A-Z0-9_]*[가-힣]{0,3}%/g) ?? []);
  const unknown = [...found].filter((t) => !SUBSTITUTED_TOKENS.has(t));
  assert.deepEqual(unknown, [], `치환 안 되는 토큰 발견(책에 원시 노출됨): ${unknown.join(", ")}`);
});
