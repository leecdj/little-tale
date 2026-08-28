import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { wordArtSrc, journeyArtSrc } from "./wordArt.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import { allWordEntries } from "./wordDictionary.ts";

const PUBLIC = resolve(import.meta.dirname, "../../../public");
const fileFor = (src: string) => resolve(PUBLIC, src.replace(/^\//, ""));

/**
 * 그림 저작이 끝난 테마. 6테마 전량(2026-08-04) — friendship 파일럿 뒤 나머지 5테마 104장.
 * 새 테마가 생기면 그림을 구운 뒤 여기 한 줄을 추가한다.
 */
const ART_DONE_THEMES: Record<string, string[]> = {
  nature: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
  adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
  magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
  family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
  friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
  growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
};

/** 그 테마에서 선택기가 실제로 뽑는 낱말 전부(분기 A·B 합집합). */
function reachable(theme: string, bgs: string[]) {
  const m = new Map<string, ReturnType<typeof allWordEntries>[number]>();
  for (const bg of bgs) {
    for (const branch of [0, 1]) {
      const set = selectAppendixWords({ theme, background: bg, branch });
      if (!set) continue;
      for (const w of set.all) m.set(w.id, w);
    }
  }
  return [...m.values()];
}

test("경로 규칙 — id가 곧 파일명이다", () => {
  assert.equal(wordArtSrc("d-play-songmaeum"), "/assets/appendix/d-play-songmaeum.webp");
  assert.equal(journeyArtSrc(3), "/assets/appendix/journey-3.webp");
});

test("여정 삽화 번호는 1~5로 물린다 — 슬롯이 늘어도 404가 안 난다", () => {
  assert.equal(journeyArtSrc(0), "/assets/appendix/journey-1.webp");
  assert.equal(journeyArtSrc(9), "/assets/appendix/journey-5.webp");
});

test("여정 삽화 5장이 실제로 있다", () => {
  const missing = [1, 2, 3, 4, 5].filter((n) => !existsSync(fileFor(journeyArtSrc(n))));
  assert.deepEqual(missing, [], "없는 여정 삽화");
});

/**
 * 🔴 **이 게이트가 "138장만 굽는다"는 결정을 지킨다.**
 *
 * 선택기가 뽑지 않는 낱말은 굽지 않기로 했다(결정 2-A, 2026-08-04). 그 절약이 성립하려면
 * **뽑히는 것에는 반드시 그림이 있어야** 한다. 선택기 키가 바뀌어 도달 범위가 넓어지는 순간
 * 여기가 붉어진다 — 그때 다시 실측할 필요 없이 목록이 그대로 나온다.
 */
test("저작이 끝난 테마는 도달 가능한 낱말 전부에 그림이 있다", () => {
  for (const [theme, bgs] of Object.entries(ART_DONE_THEMES)) {
    const missing = reachable(theme, bgs)
      .filter((w) => !existsSync(fileFor(wordArtSrc(w.id))))
      .map((w) => `${w.id}(${w.word})`);
    assert.deepEqual(missing, [], `${theme}: 그림 없는 도달 낱말`);
  }
});

/**
 * 🔴 절약의 반대쪽 — **굽지 않기로 한 것을 굽지 않았는지**도 지킨다.
 * 6테마가 다 저작된 지금, 도달 불가 낱말이 0이 되면 "138장만"이라는 결정 자체가 사라진 것이다.
 * 실측(2026-08-04): 사전 250 · 도달 138 · 도달 불가 112.
 *
 * [분기 사전 2026-08-04] 138 → **137**. 목표에 매달린 표제어(네잎클로버=A · 둥지=B · 고슴도치=A)에
 *   분기 꼬리표를 달자 그 분기의 풀 크기가 10 → 9로 줄었고, 선택기가 풀 크기로 보폭을 정하므로
 *   **뽑히는 낱말이 통째로 바뀌었다**. 새로 도달한 둘(아슬아슬·풀숲)은 그림을 구웠고,
 *   도달 불가로 내려간 셋은 그림이 남아 있다(지워도 되지만 되돌릴 때를 위해 둔다).
 *   ⚠️ 사전 풀을 건드리면 그림 규모가 따라 움직인다 — 이 래칫이 그걸 잡으라고 있다.
 *
 * [교차목표 정리 2026-08-05 · ADR-0038] 137 → **140**. 책에서 안 고른 목표의 인물·물건을 걷어내면서
 *   그 표제어 21개에 분기 꼬리표를 달았고, 줄어든 분기 풀을 9개까지 채우려고 표제어 13개를 새로
 *   저작했다(사전 250 → 263). 사전을 건드릴 때마다 보폭이 바뀌어 도달 범위가 움직였고,
 *   **세 라운드에 걸쳐 그림 22장을 새로 구웠다**(gen_appendix_art.ts 하단 세 블록).
 *   래칫이 세 번 다 잡았다 — 이 게이트가 없었으면 부록에 그림 없는 낱말이 조용히 실렸다.
 *   ⚠️ 곁가지 계약 둘도 같이 움직인다: 분기마다 고유어 **9개 이상**(wordDictionary.test.ts)과
 *      경로마다 3음절+ **3개 이상**(U9). 표제어를 뺄 땐 그 둘도 같이 본다.
 * [모험 산문 정합 재정렬 2026-08-28] 140 → **142**. 모험 v3 재저작·편집장 검수 종결본에 맞춰
 *   4배경 풀을 재정렬했다(신규 26·삭제 9·분기 태그 재배치 — wordDictionary.ts 블록 주석).
 *   새로 도달한 16낱말은 gen_appendix_art.ts 4라운드 블록으로 구웠다. 래칫이 네 번째로 잡았다.
 * [우정·가족 산문 정합 재정렬 2026-08-28] 142 → **144**. 우정(검수 종결본)·가족(단계 신설 전에 지나간
 *   테마) 8배경 풀을 산문 실재로 다시 짰다(신규 60여·삭제 35·분기 태그). 새로 도달한 41낱말을
 *   5라운드 블록으로 구웠다. 래칫이 다섯 번째로 잡았다.
 */
test("음성 대조 — 사전 전체를 요구하지는 않는다(도달 불가 낱말은 굽지 않는다)", () => {
  const all = allWordEntries();
  const reached = new Set(Object.entries(ART_DONE_THEMES).flatMap(([t, b]) => reachable(t, b).map((w) => w.id)));
  const notReached = all.filter((w) => !reached.has(w.id));
  assert.equal(reached.size, 144, "도달 낱말 수가 바뀌었다 — 그림 규모를 다시 재야 한다");
  assert.ok(notReached.length > 0, "도달 불가 낱말이 0이면 이 절약 자체가 성립하지 않는다");
});
