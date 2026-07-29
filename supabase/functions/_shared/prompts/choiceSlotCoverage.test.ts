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
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "companionBookProse.ts"),
  "utf8",
);

const THEMES = ["ADVENTURE", "FAMILY", "FRIENDSHIP", "GROWTH", "MAGIC", "NATURE"] as const;

/** 배열 이름 → 본문. `const THEME_S{n}_{A|B}: string[] = [ … ];` */
function arrays(): Map<string, string> {
  const out = new Map<string, string>();
  const re = /^const ([A-Z]+_S\d_[AB]): string\[\] = \[([\s\S]*?)^\];/gm;
  for (const m of src.matchAll(re)) out.set(m[1], m[2]);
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

test("저작 템플릿의 %TOKEN%은 전부 치환 화이트리스트 안에 있다 — 밖이면 원시 토큰이 책에 샌다", () => {
  // 주석 제거: 각 줄을 첫 `//` 앞까지만 취한다(트레일링 주석의 토큰 언급도 오탐 방지).
  // 이 파일의 저작 문자열엔 리터럴 `//`가 없어 안전 — 생기면 이 필터부터 고칠 것.
  const nonComment = src
    .split("\n")
    .map((line) => line.split("//")[0])
    .join("\n");
  const found = new Set(nonComment.match(/%[A-Z][A-Z0-9_]*[가-힣]{0,3}%/g) ?? []);
  const unknown = [...found].filter((t) => !SUBSTITUTED_TOKENS.has(t));
  assert.deepEqual(unknown, [], `치환 안 되는 토큰 발견(책에 원시 노출됨): ${unknown.join(", ")}`);
});
