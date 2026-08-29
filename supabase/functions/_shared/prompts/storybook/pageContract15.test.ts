import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStorybookSystemPrompt } from "../storybook.ts";
import { buildStoryBible, buildPersonalityGuide } from "../core.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { PAGE_ANCHORS } from "../../pipeline/storyStructure.ts";

// [감사 P0 · 검수 2라운드 2026-08-06] 15장 전환에서 "형제 소스 중 하나만 고침" 실수가
// 두 라운드 연속 재발했다(작가 프롬프트에 20장 지시와 15장 스키마가 공존). 이 테스트는
// 특정 파일이 아니라 **합성된 프롬프트 전문**을 검사한다 — 어느 블록이 구 페이지 표현을
// 다시 들여와도 여기서 붉어진다.
// [10장 전환 Phase 2 · ADR-0047] **블랙리스트 «대신»이 아니라 «더해서» 범위 계약을 세웠다.**
//
// 옛 정규식은 «pp.14-19·18-20·EXACTLY 20…»처럼 아는 표현만 금지해서, 목록에 없는 것
// (예: `pp.16-19`)은 그냥 통과했다. 그래서 범위 계약을 새로 세웠다 — 프롬프트에 적힌
// **모든 쪽 참조를 뽑아 현행 장수를 넘으면** 잡는다. 상수를 따라가므로 컷오버에 손댈 필요가 없다.
//
// 🔴 그런데 **범위 계약만 두면 퇴행이었다**(검수 실측): 접두어 없는 맨 범위(`18-20 페이지`)와
//    한글 표기(`20페이지`)를 놓친다 — 그 다섯 패턴은 옛 블랙리스트가 실제 15장 전환 사고
//    («형제 소스 중 하나만 고침» 2라운드 재발)에서 얻은 것이다. **둘을 합집합으로 쓴다.**
//    맨 범위(`\d+-\d+`)를 무조건 잡지 않는 이유: 프롬프트에 «4-6세»·«4-10 years»·«3-4문장»
//    같은 비-쪽 숫자가 실재해서 오탐이 폭발한다. 그래서 **쪽 낱말이 붙은 범위만** 본다.
const LEGACY_20 = /pp\.1[4-9]|pages 1[5-9]|18-20|14-17|15-17|20\s*페이지|20-page|EXACTLY 20|Page 20|\(1-20\)/;

/** 쪽 참조로 읽을 수 있는 꼴 전부. 숫자 하나 또는 범위. */
const PAGE_REF_PATTERNS: RegExp[] = [
  /(?:^|[^A-Za-z0-9])pp?\.\s*(\d+)(?:\s*-\s*(\d+))?/g,   // pp.11-12 · p.5
  /(?:^|[^A-Za-z0-9])[Pp]ages?\s+(\d+)(?:\s*-\s*(\d+))?/g, // pages 15-17 · Page 20
  /EXACTLY\s+(\d+)()/g,                                    // EXACTLY 20
  /\((\d+)-(\d+)\)/g,                                     // (1-20)
  /(\d+)(?:\s*-\s*(\d+))?\s*(?:페이지|쪽(?![^\s]))/g,      // 18-20 페이지 · 20페이지
  /(\d+)(?:\s*-\s*(\d+))?\s*-page/g,                      // 20-page
];

function overRangePageRefs(text: string): Array<{ n: number; at: number }> {
  const out: Array<{ n: number; at: number }> = [];
  for (const re of PAGE_REF_PATTERNS) {
    for (const m of text.matchAll(re)) {
      for (const raw of [m[1], m[2]]) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0 && n > STORYBOOK_PAGE_COUNT) out.push({ n, at: m.index ?? 0 });
      }
    }
  }
  return out;
}

/** 프롬프트가 현행 장수 밖의 쪽을 가리키지 않는지 + 옛 20장 표현이 되살아나지 않았는지. */
function assertNoOverRange(text: string, label: string) {
  const legacy = text.match(LEGACY_20);
  assert.equal(legacy, null, `${label}: 옛 20장 표현 부활 — "${legacy?.[0]}"`);
  const hits = overRangePageRefs(text);
  assert.deepEqual(hits.map((h) => h.n), [],
    `${label}: 현행 ${STORYBOOK_PAGE_COUNT}장을 넘는 쪽 표현 — p${hits[0]?.n} 주변 …${text.slice(Math.max(0, (hits[0]?.at ?? 0) - 60), (hits[0]?.at ?? 0) + 60)}…`);
}

// 검수가 실측한 다섯 구멍의 회귀 테스트 — 범위 계약만 두었을 때 전부 통과하던 것들이다.
test("금지 계약: 옛 블랙리스트가 잡던 다섯 꼴을 여전히 잡는다 (범위 계약이 좁아진 퇴행 방지)", () => {
  for (const bad of ["18-20 페이지입니다", "14-17 구간", "20 페이지", "20페이지", "20-page storybook"]) {
    assert.throws(() => assertNoOverRange(bad, "회귀"), /옛 20장 표현|넘는 쪽 표현/, `«${bad}»를 놓친다`);
  }
  // 범위 계약**만** 잡는 것 — 옛 블랙리스트 목록에 아예 없던 표현들.
  for (const onlyRange of ["pp.21-25", "Page 30", "EXACTLY 22", "(1-30)"]) {
    assert.throws(() => assertNoOverRange(onlyRange, "회귀"), /넘는 쪽 표현/,
      `«${onlyRange}» — 블랙리스트엔 없고 범위 계약이 잡아야 한다`);
  }
  // 오탐 대조 — 쪽이 아닌 숫자는 건드리지 않는다.
  for (const ok of ["4-6세 아이", "4-10 years", "3-4문장으로", "6~16음절", "최대 5명"]) {
    assert.doesNotThrow(() => assertNoOverRange(ok, "오탐"), `«${ok}»를 잘못 잡는다`);
  }
});

const character = {
  name: "별이",
  personality: "용감하고 다정함",
  traits: ["호기심"],
  ability: "빛을 모으는 손",
} as never;

test("작가 프롬프트(전체 책): 구 20장 페이지 표현 0건 + 15장 명시", () => {
  const p = buildStorybookSystemPrompt({
    character, level: "sprout", theme: "adventure", language: "ko",
    finalTitle: "별이의 모험", storyGenV2: true,
    storyBible: buildStoryBible(character as never, "sprout", "adventure"),
  } as never);
  assertNoOverRange(p, "작가 프롬프트(전체 책)");
  assert.ok(p.includes(`EXACTLY ${STORYBOOK_PAGE_COUNT}`), "쪽수 명시 누락");
});

test("작가 프롬프트(범위 배치): 구 20장 페이지 표현 0건", () => {
  const p = buildStorybookSystemPrompt({
    character, level: "sprout", theme: "friendship", language: "ko",
    finalTitle: "별이와 친구", pageRange: { start: 3, end: STORYBOOK_PAGE_COUNT },
    priorPages: [{ pageNumber: 1, storyText: "첫 장이에요." }, { pageNumber: 2, storyText: "둘째 장이에요." }],
  } as never);
  assertNoOverRange(p, "작가 프롬프트(범위 배치)");
});

test("성격 가이드·스토리 바이블: 능력 아크가 현행 장수 안에서 절정에 닿는다", () => {
  const guide = buildPersonalityGuide(character as never);
  assertNoOverRange(guide, "personalityGuide");
  const bible = buildStoryBible(character as never, "sprout", "adventure");
  const arc = JSON.stringify(bible.characterAnchor.abilityArc ?? {});
  assertNoOverRange(arc, "abilityArc");
  // 마스터리 구간이 절정 앵커를 감싸야 한다 — 능력이 절정을 해결하지 못하면 아크가 죽는다.
  const mastery = arc.match(/"mastery":"pp\.(\d+)-(\d+)/);
  assert.ok(mastery, "abilityArc.mastery 구간을 못 읽었다");
  const [lo, hi] = [Number(mastery[1]), Number(mastery[2])];
  const climax = PAGE_ANCHORS[STORYBOOK_PAGE_COUNT]!.climax;
  assert.ok(lo <= climax && climax <= hi, `마스터리 pp.${lo}-${hi}가 절정 p${climax}을 안 감싼다`);
});
