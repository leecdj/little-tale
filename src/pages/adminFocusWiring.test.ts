import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * adminFocusWiring.test.ts — 계기판의 **포커스 전환**이 실제로 뭔가를 보여주는지 잠근다.
 *
 * ## 왜 (2026-10-06 · 편집장 실사용 보고 「유입경로 창 자체가 없어」)
 *
 * 숫자 카드를 누르면 아래 상세가 바뀐다. 그런데 **버튼은 정상 동작하는데도** 사용자 눈에는
 * 「안 눌린다」로 보였다. 원인이 둘이고 둘 다 조용하다:
 *
 *   1. **고른 절이 접힌 채로 나왔다.** 퍼널 절만 `open`을 들고 있었고 테마별·유입경로별은
 *      빠져 있었다 → 길던 퍼널 블록이 사라지고 **얇은 제목 줄 하나**만 남는다.
 *   2. **스크롤이 따라가지 않았다.** 포커스 블록은 길이가 극단적으로 다르다(퍼널은 절 셋 +
 *      차트, 유입경로는 표 하나). 아래로 내려가 퍼널을 보던 중에 누르면 본문이 통째로
 *      짧아지는데 스크롤 위치는 그대로라, 바뀐 절이 **화면 위쪽 밖**에 남는다.
 *
 * 둘 다 에러도 안 나고 테스트도 안 깨진다. 그래서 「이 문자열이 있는가」로 잠근다 —
 * 프록시가 아니라 계약이다(`securitySurface.test.ts`와 같은 종류).
 *
 * 🔴 이 결함이 비싼 이유: 이 표가 **광고비를 어디에 쓸지 정하는 유일한 화면**이다.
 *    안 보이면 「데이터가 없다」로 오독되고, 퍼널 집계는 소급 복원이 안 된다.
 */

const SRC = readFileSync("src/pages/AdminDashboard.tsx", "utf8");

/** `{focus === '<key>' && (` 부터 그 블록이 닫히는 `\n        )}` 까지. */
function focusBlock(key: string): string {
  const open = `{focus === '${key}' && (`;
  const i = SRC.indexOf(open);
  assert.ok(i > 0, `focus 블록 '${key}'를 찾지 못했다 — 리팩터 시 이 가드도 갱신`);
  const j = SRC.indexOf("\n        )}", i);
  assert.ok(j > i, `focus 블록 '${key}'의 끝을 찾지 못했다`);
  return SRC.slice(i, j);
}

test("🔴 [보임] 포커스로 고른 절은 **펼친 채로** 나온다 — 접혀 나오면 「안 눌린다」로 읽힌다", () => {
  for (const key of ["funnel", "theme", "source"]) {
    const block = focusBlock(key);
    const sections = block.match(/<Section[\s\S]*?>/g) ?? [];
    assert.ok(sections.length > 0, `'${key}' 블록에 Section이 없다`);
    // 블록의 **첫** 절은 반드시 펼쳐져 있어야 한다. 카드를 누른 직후 눈에 들어오는 것이 그것이다.
    assert.match(
      sections[0],
      /\sopen(\s|>|=)/,
      `'${key}' 블록의 첫 Section에 open이 없다 — 카드를 눌러도 얇은 제목 줄 하나만 나온다. ` +
        `Section의 기본값은 접힘(open = false)이라 «안 쓰면 접힌다»`,
    );
  }
});

test("🔴 [따라감] 카드가 setFocus를 직접 부르지 않는다 — 스크롤 배선을 우회하면 같은 증상이 돌아온다", () => {
  const cards = SRC.match(/onClick=\{\(\) => \w+Focus\('(funnel|theme|source)'\)\}/g) ?? [];
  assert.ok(cards.length >= 7, `포커스 카드를 ${cards.length}개만 찾았다 — 리팩터 시 이 가드도 갱신`);
  for (const c of cards) {
    assert.ok(
      c.includes("pickFocus("),
      `카드가 setFocus를 직접 부른다: ${c} — 그러면 화면이 안 따라가고, 본문이 짧아지는 쪽으로 ` +
        `바꿀 때 바뀐 절이 화면 위쪽 밖에 남는다`,
    );
  }
  // pickFocus가 스크롤을 깨우는 쪽이어야 한다(그냥 setFocus의 별명이면 이 가드는 빈 껍데기다).
  assert.match(SRC, /focusTouched\.current = true;\s*\n\s*setFocus\(next\)/);
  assert.match(SRC, /focusRef\.current\?\.scrollIntoView\(/);
});

test("🔴 [따라감] 첫 렌더에는 스크롤을 움직이지 않는다 — 열자마자 화면이 튀면 더 혼란스럽다", () => {
  assert.match(SRC, /if \(!focusTouched\.current\) return;/);
});

test("[따라감] 스크롤 목적지가 세 블록을 **감싸는** 자리다 — 한 블록에만 달면 나머지는 안 따라간다", () => {
  const i = SRC.indexOf("<div ref={focusRef}");
  assert.ok(i > 0, "focusRef 래퍼가 없다");
  const rest = SRC.slice(i);
  for (const key of ["funnel", "theme", "source"]) {
    assert.ok(
      rest.indexOf(`{focus === '${key}' && (`) > 0,
      `'${key}' 블록이 focusRef 래퍼 **앞**에 있다 — 그 절로는 화면이 안 옮겨진다`,
    );
  }
  // 고정 헤더에 제목이 가리지 않게 여백을 둔다(헤더는 sticky다).
  assert.match(SRC.slice(i, i + 160), /scroll-mt-/);
});
