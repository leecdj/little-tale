/**
 * gameDeadVisuals.test.ts — "만들어 놓고 안 그리는 연출" 소스 가드.
 *
 * ## 왜 필요한가 (실제 사고)
 * `SlideGame.tsx`에 `MOTES`(떠다니는 마법 반딧불 13개 — 좌표·색상·드리프트·진폭까지 완성)가
 * 정의돼 있었는데 **렌더 어디에서도 쓰이지 않았다**(게임 감사 2026-08-02 `GAM-P1-003`).
 * 주석은 "매 2초 살아있는 세상"이라 적혀 있는데 화면엔 그 레이어가 통째로 없었다.
 *
 * 이게 편집장이 "화면이 초라하다"고 판정한 원인의 한 조각이었다. 그런데
 * **typecheck도 lint도 테스트도 아무것도 안 잡았다** — 문법적으로 멀쩡한 미사용 상수이고,
 * 게임은 정상 동작하며, 없는 것은 "있었어야 할 그림"뿐이라서다.
 *
 * ## 왜 소스 가드인가
 * 이 결손은 **화면을 눈으로 봐야만** 보이는데, 눈으로 봐도 "원래 이런 게임인가 보다"로 지나간다
 * (실제로 지나갔다). 연출 상수는 대개 `const NAME = Array.from(...)` 모듈 레벨 배열이므로,
 * "선언했으면 어딘가에서 읽혀야 한다"는 규칙을 정적으로 고정한다.
 * (같은 이유의 선례: `gameActiveGate.test.ts`, `story-questions/index.order.test.ts` TDZ 가드)
 *
 * ## 이 가드가 잡지 못하는 것
 * `.map`은 하는데 z-index에 가려 안 보이거나, opacity 0이거나, 조건이 항상 false인 경우.
 * 그건 육안·스크린샷 검증의 몫이다. 여기선 **"참조가 0인 것"** 만 확정적으로 잡는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const dir = dirname(fileURLToPath(import.meta.url));

/** 목록의 진실은 registry.ts — 무대에 실제로 올라가는 게임만 본다(gameActiveGate와 동일 원칙) */
const registrySrc = readFileSync(join(dir, "registry.ts"), "utf8");
const GAME_FILES = [...registrySrc.matchAll(/import\("\.\/([A-Z][A-Za-z]*Game)"\)/g)].map((m) => `${m[1]}.tsx`);

test("registry에서 게임 목록을 읽는다 — 파싱이 깨지면 이 가드가 조용히 빈다", () => {
  assert.ok(GAME_FILES.length >= 8, `registry에서 ${GAME_FILES.length}개만 읽었다 — import 패턴이 바뀌었나?`);
});

/**
 * 모듈 레벨 연출 상수 — `const NAME = Array.from(` / `const NAME = [`.
 * 대문자 스네이크만 본다(연출 상수 관행). 소문자 헬퍼·타입은 대상 아님.
 */
const DECL = /^const ([A-Z][A-Z0-9_]{2,}) = (?:Array\.from\(|\[)/gm;

/**
 * ⚠️ **주석을 먼저 지운다.** 안 지우면 이 가드는 조용히 무효가 된다 —
 *    "MOTES는 원래 안 그려졌다"는 설명 주석 한 줄이 '사용 1건'으로 세어져
 *    죽은 상수가 살아 있는 것처럼 보인다. (이 테스트를 만들면서 실제로 그렇게 통과했다.)
 *    JSX 주석 `{/* … *\/}` 도 블록 주석이라 같이 지워진다.
 */
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

for (const file of GAME_FILES) {
  test(`${file} — 선언한 연출 상수는 렌더에서 읽힌다(만들어 놓고 안 그리기 금지)`, () => {
    const raw = readFileSync(join(dir, file), "utf8");
    const src = stripComments(raw);
    const dead: string[] = [];

    for (const m of src.matchAll(DECL)) {
      const name = m[1];
      // 식별자 경계로 전수 카운트. 선언 1건뿐이면 아무도 안 읽는다.
      const uses = src.match(new RegExp(`\\b${name}\\b`, "g"))?.length ?? 0;
      if (uses <= 1) dead.push(name);
    }

    assert.deepEqual(
      dead,
      [],
      `${file}: 연출 상수 ${dead.join(", ")}를 선언만 하고 렌더에서 안 쓴다.\n` +
        `  → 그리거나(권장), 정말 필요 없으면 지운다. 남겨 두면 다음 사람이 "이미 있는 줄" 안다.\n` +
        `  선례: SlideGame의 MOTES가 이렇게 13개 반딧불을 통째로 잃었다(GAM-P1-003).`,
    );
  });
}
