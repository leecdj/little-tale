import { test } from "node:test";
import assert from "node:assert/strict";
import { backgroundFromFactPack, selectAppendixWords } from "./selectAppendixWords.ts";
import { appendixBackgroundsFor, appendixThemes } from "./wordDictionary.ts";
import { readFileSync } from "node:fs";

const NATURE = [
  { bg: "시냇가", branch: 0 }, { bg: "시냇가", branch: 1 },
  { bg: "꽃밭", branch: 0 }, { bg: "꽃밭", branch: 1 },
  { bg: "큰 나무", branch: 0 }, { bg: "큰 나무", branch: 1 },
  { bg: "단풍 언덕", branch: 0 }, { bg: "단풍 언덕", branch: 1 },
];

/**
 * 한국어는 **다섯 개 전부가 그 책의 낱말**이다 — 「범용」 칸은 2026-09-01에 없앴다
 * (편집장 회신 「안 A′ 이관」). 그 칸이 살아 있던 동안 아이가 받는 5낱말 중 24%가
 * 그 책에 없었다. 영어만 3+2를 유지한다(운 놀이가 범용 풀에 기대고 있다).
 */
test("nature 8경로 전수: 항상 5개 · 전부 그 책의 낱말(범용 0)", () => {
  for (const { bg, branch } of NATURE) {
    const set = selectAppendixWords({ theme: "nature", background: bg, branch });
    assert.ok(set, `${bg}/${branch} 결과 없음`);
    assert.equal(set!.all.length, 5, `${bg}/${branch} 총 개수`);
    assert.equal(set!.distinctive.length, 5, `${bg}/${branch} 고유어 수`);
    assert.equal(set!.universal.length, 0, `${bg}/${branch} 범용어는 한국어에 없다`);
  }
});

test("결정론: 같은 입력 두 번은 완전히 같다", () => {
  const a = selectAppendixWords({ theme: "nature", background: "꽃밭", branch: 0 });
  const b = selectAppendixWords({ theme: "nature", background: "꽃밭", branch: 0 });
  assert.deepEqual(a, b);
});

test("한 세트 안에 같은 낱말이 두 번 들어가지 않는다", () => {
  for (const { bg, branch } of NATURE) {
    const set = selectAppendixWords({ theme: "nature", background: bg, branch })!;
    const ids = set.all.map((w) => w.id);
    assert.equal(new Set(ids).size, 5, `${bg}/${branch} 중복`);
  }
});

/**
 * 분기 A·B는 같은 배경을 공유하므로 풀이 상당 부분 겹친다. 그래도 **적어도 두 개는 달라야**
 * 두 아이가 서로 다른 책을 받았다는 사실이 부록에도 남는다. 실측(2026-09-01) 최대 겹침은
 * 24배경 중 3/5이고, 6배경은 하나도 안 겹친다.
 */
test("같은 배경의 A·B는 적어도 두 낱말이 다르다 — 분기 오프셋이 실제로 작동한다", () => {
  for (const theme of appendixThemes()) {
    for (const bg of appendixBackgroundsFor(theme)) {
      const a = selectAppendixWords({ theme, background: bg, branch: 0 })!;
      const b = selectAppendixWords({ theme, background: bg, branch: 1 })!;
      const same = a.all.filter((w) => b.all.some((x) => x.id === w.id));
      assert.ok(same.length <= 3, `${theme}/${bg}: A·B가 ${same.length}/5 겹친다`);
    }
  }
});

/** ⚠️ 미저작 테마 이름을 쓰지 말 것 — 그 테마를 저작하면 붉어진다(`wordDictionary.test.ts` 같은 주석 참고). */
test("음성 대조: 미저작 테마는 null — 조용히 빈 세트를 내지 않는다", () => {
  assert.equal(selectAppendixWords({ theme: "없는테마", background: "마법 숲", branch: 0 }), null);
  assert.equal(selectAppendixWords({ theme: "nature", background: "없는배경", branch: 0 }), null);
});

test("모든 결과 낱말에 gloss가 있다 (S4를 선택기 출력에서도 잠근다)", () => {
  for (const { bg, branch } of NATURE) {
    for (const w of selectAppendixWords({ theme: "nature", background: bg, branch })!.all) {
      assert.ok(w.gloss.trim().length >= 4, `${w.id} gloss 없음`);
    }
  }
});

test("backgroundFromFactPack: keyLocations 첫 값을 읽는다", () => {
  assert.equal(backgroundFromFactPack({ keyLocations: ["시냇가"] }), "시냇가");
});

test("backgroundFromFactPack: 없거나 모양이 다르면 null — 구세션 복원에서 터지지 않는다", () => {
  assert.equal(backgroundFromFactPack(null), null);
  assert.equal(backgroundFromFactPack(undefined), null);
  assert.equal(backgroundFromFactPack({}), null);
  assert.equal(backgroundFromFactPack({ keyLocations: [] }), null);
  assert.equal(backgroundFromFactPack({ keyLocations: [123] }), null);
});

/**
 * 🔴 dev 검수 하네스 가드 (2026-08-05).
 *
 * `?_state=` 화면의 부록 칸은 `DEV_PREVIEW_STORY_META`가 켠다. 그 조합이 사전에 없으면
 * `selectAppendixWords`가 **null을 반환해 조용히 부록이 꺼지고**, 검수자는 "부록이 원래
 * 안 뜨는구나"로 읽는다 — 픽스처가 결함이 아니라 **기능의 부재를 정상처럼** 보이게 하는
 * 함정이다(실제로 이 상태가 하루 있었다). 사전이 개편돼 조합이 사라지면 여기서 깨진다.
 */
test("dev 검수 픽스처의 테마/배경이 사전에 실재한다 — 부록이 조용히 꺼지지 않는다", async () => {
  const { DEV_PREVIEW_STORY_META } = await import("../devPopupPreview.ts");
  const background = backgroundFromFactPack(DEV_PREVIEW_STORY_META.factPack);
  assert.ok(background, "픽스처 factPack에서 배경을 못 꺼냈다");
  const words = selectAppendixWords({
    theme: DEV_PREVIEW_STORY_META.theme,
    background: background!,
    branch: 0,
  });
  assert.ok(
    words,
    `사전에 없는 조합이다: ${DEV_PREVIEW_STORY_META.theme}/${background} — dev 검수 화면에서 부록이 사라진다`,
  );
  assert.equal(words!.all.length, 5);
});

/**
 * 🔴 **회귀 — 영어 산문을 넣으면 무한 재귀로 죽던 입력.**
 *
 * `prose` 필터를 넣으면서 `universalPool`의 크기가 **내용에 따라** 줄게 됐고, 그 소집합에서
 * 운(rime) 있는 낱말이 **딱 하나** 남는 순간 `pick(playable, 1, …)`이 길이 1짜리 풀을 받았다.
 * `pick`의 보폭 계산이 `% (length - 1)` = `% 0` → `NaN` → `gcd`가 base case에 영영 안 닿아
 * `RangeError: Maximum call stack size exceeded`. `PreviewStory`의 `useMemo`에서 던지므로
 * **영어 책 렌더가 통째로 죽는다.** 검수에서 잡혔다(2026-09-01).
 *
 * 이 테스트는 그 정확한 입력을 붙잡아 둔다 — 실제 영어 10장 산문을 파일에서 읽는다.
 */
test("영어 실산문을 넣어도 죽지 않는다 — pick이 길이 1짜리 풀을 받던 자리(회귀)", () => {
  const f = "docs/content/book-prose-candidates/en/family-s3B-10p.json";
  const prose = (JSON.parse(readFileSync(f, "utf8")).pages as string[]).join(" ");
  const set = selectAppendixWords({ theme: "family", background: "포근한 침대", branch: 0, language: "en", prose });
  assert.ok(set, "세트가 없다");
  assert.equal(set!.all.length, 5);
});
