import { test } from "node:test";
import assert from "node:assert/strict";
import { milliHeroFor, MILLI_HERO_RUNNING, MILLI_HERO_BY_GAME } from "./gameHero.ts";
import { GAME_SLOTS } from "./gameSlots.ts";

const ALL_GAMES = ["sparkle", "dodge", "lure", "rhythm", "echo", "catch", "leaf", "slide"] as const;

test("모든 게임이 밀리 그림을 받는다 — 빈 스프라이트로 떨어지는 게임이 없다", () => {
  for (const g of ALL_GAMES) {
    const src = milliHeroFor(g);
    assert.ok(src && src.startsWith("/assets/"), `${g}: ${src}`);
  }
});

test("표에 없는 게임은 달리는 밀리로 떨어진다 — 자세를 하나씩 채울 수 있다는 뜻", () => {
  const unlisted = ALL_GAMES.filter((g) => !(g in MILLI_HERO_BY_GAME));
  assert.ok(unlisted.length > 0, "표가 전부 차면 이 테스트의 의미가 사라진다 — 그때 지울 것");
  for (const g of unlisted) assert.equal(milliHeroFor(g), MILLI_HERO_RUNNING);
});

/**
 * 🔴 컷아웃은 **단색 배경**을 전제한다(`spriteCutout.cutoutPortraitSprite` — 모서리 시드 flood fill).
 * 배경이 복잡한 그림을 표에 넣으면 캐릭터째 남거나 몸이 파이는데, 그 실패는 **조용하다** —
 * 타입도 안 깨지고 렌더도 성공하며 오직 «게임에서 이상하게 보인다»로만 드러난다.
 * 그래서 최소한 «우리가 관리하는 자산 경로인가»는 기계로 잠근다.
 */
test("게임별 그림은 우리 자산 경로여야 한다 — 외부 URL은 컷아웃·CORS가 다 깨진다", () => {
  for (const [game, src] of Object.entries(MILLI_HERO_BY_GAME)) {
    assert.ok(src?.startsWith("/assets/"), `${game}: 외부 경로 금지 (${src})`);
    assert.ok(/\.(webp|png)$/.test(src ?? ""), `${game}: webp/png만 (${src})`);
  }
});

test("표의 키는 실재하는 게임만 — 오타가 조용히 무시되지 않게", () => {
  const known = new Set<string>(ALL_GAMES);
  for (const game of Object.keys(MILLI_HERO_BY_GAME)) {
    assert.ok(known.has(game), `'${game}'은 GameId가 아니다 — 오타면 영영 안 쓰인다`);
  }
});

test("슬롯이 쓰는 게임 전부가 밀리를 받는다 — 24슬롯 어디서도 주인공이 비지 않는다", () => {
  // GAME_SLOTS는 배열이 아니라 `"테마.시드" → 슬롯` 레코드다.
  const used = new Set(Object.values(GAME_SLOTS).map((s) => s.game));
  assert.ok(used.size > 0, "슬롯이 비었다");
  assert.equal(Object.keys(GAME_SLOTS).length, 24, "24슬롯 — 개수가 바뀌면 이 가드의 전제를 다시 볼 것");
  for (const g of used) {
    assert.ok(milliHeroFor(g).startsWith("/assets/"), `슬롯 게임 ${g}에 밀리 그림이 없다`);
  }
});
