import { test } from "node:test";
import assert from "node:assert/strict";
import { paletteFor, paletteV2For } from "./companionPalette.ts";

// 견고성 감사 P1 (2026-08-06): 배경 팔레트가 두 벌이다 —
//   구 PALETTES(paletteFor)  → 챗이 Q1 답(배경 텍스트)을 시드로 역매칭 (companionGameState.ts)
//   PALETTES_V2(paletteV2For) → 책 조립이 배경명→시드 인덱스 재계산 (companionBook.ts · companionBookProse.ts)
// 두 배열이 어긋나면 indexOf가 조용히 -1 → variationSeed 재시드 → **챗에서 등장한 배경과
// 다른 에피소드가 에러 없이 배달된다.** 감사 시점엔 6테마 전수 동일했으나 강제 장치가 없었다.
const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];

test("배경 팔레트 구·신 동기화 — 어긋나면 조용히 다른 책이 배달된다", () => {
  for (const theme of THEMES) {
    assert.deepEqual(
      paletteV2For(theme).backgrounds,
      paletteFor(theme).backgrounds,
      `${theme}: PALETTES(챗 역매칭)와 PALETTES_V2(책 조립)의 backgrounds가 다르다 — 한쪽만 고쳤다`,
    );
  }
});
