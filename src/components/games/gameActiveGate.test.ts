/**
 * gameActiveGate.test.ts — "세계는 아이가 도착할 때 시작한다" 소스 가드.
 *
 * 게임은 포털 아래에 **먼저 마운트**된다(GameStage 상단 §문턱 의식 — 파문이 걷힐 때
 * 드러날 세계가 있어야 하고, lazy 청크·스프라이트 컷아웃도 그 2초가 흡수한다).
 * 그런데 마운트되는 순간부터 rAF 루프가 돌아, 아이가 화면을 갖기 전에 세계가 2초를 썼다.
 *
 * 실측(2026-07-26, dodge/friendship.0):
 *   게임 마운트 116ms · 첫 장애물 등장 244ms(포털 중) · 포털 걷힘 2117ms ·
 *   첫 장애물이 주인공에 닿음 2524ms → **아이 몫 407ms**.
 * 4~8세 단순 반응시간이 0.5~0.9초라 **구조적으로 무조건 첫 장애물을 놓쳤다**
 * (사용자 폰 실검수). dodge만의 문제가 아니었다 — catch도 포털이 걷힐 때 엔진 시계가
 * 이미 1884ms였다. 그래서 셸이 `active`로 막고, 각 게임 루프가 그걸 존중한다.
 *
 * ## 왜 소스 가드인가
 * 이 게이트는 순수 엔진이 아니라 **React 렌더 층**에 있어서 엔진 유닛테스트 그물 밖이다.
 * 새 게임을 추가하면서 게이트를 빠뜨리면 그 게임만 조용히 옛 버그로 돌아간다 —
 * 아이가 첫 목표를 놓치는 건 테스트가 아니라 실기기에서야 보인다. 그래서 정적으로 고정한다.
 * (같은 이유의 선례: supabase/functions/story-questions/index.order.test.ts TDZ 가드)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const dir = dirname(fileURLToPath(import.meta.url));

/**
 * 무대에 **실제로 올라가는** 게임만 검사한다 — 목록의 진실은 `registry.ts`다.
 * 파일명 규칙(`*Game.tsx`)으로 훑으면 어느 슬롯도 안 쓰는 파일까지 걸린다.
 * (선례: `PopGame.tsx`가 registry·gameSlots 어디에도 없는 미사용 파일이었다 —
 *  이 주석이 "보너스 발견"으로 남겨 둔 지 2주 만에 게임 감사가 다시 찾아냈고,
 *  2026-08-02에 삭제했다. 도달 불가 코드는 주석으로 남기면 계속 남는다.)
 */
const registrySrc = readFileSync(join(dir, "registry.ts"), "utf8");
const GAME_FILES = [...registrySrc.matchAll(/import\("\.\/([A-Z][A-Za-z]*Game)"\)/g)].map((m) => `${m[1]}.tsx`);

test("registry에서 게임 목록을 읽는다 — 파싱이 깨지면 이 가드가 조용히 빈다", () => {
  assert.ok(GAME_FILES.length >= 8, `registry에서 ${GAME_FILES.length}개만 읽었다 — import 패턴이 바뀌었나?`);
  for (const f of GAME_FILES) {
    assert.ok(readdirSync(dir).includes(f), `registry가 가리키는 ${f}가 없다`);
  }
});

for (const file of GAME_FILES) {
  test(`${file} — 포털 중에는 시뮬레이션을 멈춘다(active 게이트)`, () => {
    const src = readFileSync(join(dir, file), "utf8");

    // 1) props로 active를 받는다(기본 true — 데모·테스트 호환)
    assert.match(src, /active\s*=\s*true/, `${file}: active prop을 안 받는다`);

    // 2) 루프가 매 프레임 최신 값을 ref로 읽는다
    assert.match(src, /activeRef\.current\s*=\s*active/, `${file}: activeRef 동기화가 없다`);

    // 3) rAF 루프 **선두**에서 막는다 — tick보다 뒤면 이미 한 프레임이 흘러간다
    const gateIdx = src.indexOf("if (!activeRef.current)");
    assert.ok(gateIdx > 0, `${file}: 루프 게이트가 없다`);
    const loopIdx = src.indexOf("const loop = (ts: number) => {");
    assert.ok(loopIdx > 0, `${file}: rAF 루프를 못 찾았다(패턴이 바뀌었나?)`);
    assert.ok(gateIdx > loopIdx, `${file}: 게이트가 루프 밖에 있다`);
    const tickIdx = src.indexOf("tick(", loopIdx);
    assert.ok(tickIdx < 0 || gateIdx < tickIdx, `${file}: 게이트가 tick보다 뒤에 있다 — 한 프레임이 샌다`);

    // 4) 멈춘 동안 lastTs를 비운다 — 안 그러면 재개 첫 프레임에 멈춰 있던 시간이 몰려
    //    장애물이 순간이동한다(억울한 피격)
    const gateBlock = src.slice(gateIdx, gateIdx + 400);
    assert.match(gateBlock, /lastTsRef\.current\s*=\s*null/, `${file}: 재개 시 dt 점프를 안 막는다`);
  });
}
