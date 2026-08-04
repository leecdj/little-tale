import { test } from "node:test";
import assert from "node:assert/strict";
import { backgroundFromFactPack, selectAppendixWords } from "./selectAppendixWords.ts";

const NATURE = [
  { bg: "시냇가", branch: 0 }, { bg: "시냇가", branch: 1 },
  { bg: "꽃밭", branch: 0 }, { bg: "꽃밭", branch: 1 },
  { bg: "큰 나무", branch: 0 }, { bg: "큰 나무", branch: 1 },
  { bg: "단풍 언덕", branch: 0 }, { bg: "단풍 언덕", branch: 1 },
];

test("nature 8경로 전수: 항상 5개 · 고유 3 + 범용 2", () => {
  for (const { bg, branch } of NATURE) {
    const set = selectAppendixWords({ theme: "nature", background: bg, branch });
    assert.ok(set, `${bg}/${branch} 결과 없음`);
    assert.equal(set!.all.length, 5, `${bg}/${branch} 총 개수`);
    assert.equal(set!.distinctive.length, 3);
    assert.equal(set!.universal.length, 2);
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

test("같은 배경의 A·B는 고유어가 완전히 같지 않다 — 분기 오프셋이 실제로 작동한다", () => {
  for (const bg of ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"]) {
    const a = selectAppendixWords({ theme: "nature", background: bg, branch: 0 })!;
    const b = selectAppendixWords({ theme: "nature", background: bg, branch: 1 })!;
    const same = a.distinctive.filter((w) => b.distinctive.some((x) => x.id === w.id));
    assert.ok(same.length < 3, `${bg}: A·B 고유어가 3개 모두 같다`);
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

// ── 짝꿍 찾기(슬롯 3) 선행조건 ─────────────────────────────────────────────
import { partnerPairIn } from "./selectAppendixWords.ts";

test("partnerPairIn: 짝이 둘 다 세트에 있으면 그 쌍을 낸다", () => {
  const set = selectAppendixWords({ theme: "friendship", background: "나무 아지트", branch: 0 })!;
  const pair = partnerPairIn(set);
  if (pair) {
    const ids = new Set(set.all.map((w) => w.id));
    assert.ok(ids.has(pair[0].id) && ids.has(pair[1].id), "쌍이 세트 밖을 가리킨다");
    assert.ok(pair[0].partnerIds.includes(pair[1].id), "짝 관계가 실제로 있다");
  }
});

/**
 * 🔴 이 수치가 슬롯 3의 설계 전제다 — 폐기됐던 활동을 되살린 근거(2026-08-04).
 * 8경로만 있던 시점엔 0이었다. 6테마 저작이 데이터를 바꿨다.
 * 성립 경로가 크게 줄면 슬롯 3이 대부분 안내 카드가 되므로 여기서 잡는다.
 */
test("48경로 중 짝이 성립하는 경로가 과반이다 — 슬롯 3이 안내 카드로 전락하지 않는다", () => {
  const BG: Record<string, string[]> = {
    nature: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
    adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
    magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
    family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
    friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
    growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
  };
  let paths = 0, withPair = 0;
  for (const [theme, bgs] of Object.entries(BG)) {
    for (const background of bgs) {
      for (const branch of [0, 1]) {
        paths++;
        if (partnerPairIn(selectAppendixWords({ theme, background, branch })!)) withPair++;
      }
    }
  }
  assert.equal(paths, 48);
  assert.ok(withPair > paths / 2, `짝 성립 ${withPair}/${paths} — 과반 미만이면 슬롯 3 설계를 재검토한다`);
});
