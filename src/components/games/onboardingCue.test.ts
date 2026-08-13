/**
 * onboardingCue.test.ts — "온보딩 큐를 시계로 끄지 않는다" 소스 가드.
 *
 * ## 왜 필요한가 (실제 사고)
 * 편집장 피드백 2026-08-13: **"게임에 진입할 때 어떤 식으로 게임을 해야 할지 설명이 없어서 당황스럽다."**
 *
 * 진단해 보니 설명이 없는 게 아니라 **설명이 3.4초 만에 꺼지고 있었다.** 8개 엔진 중 6개
 * (`sparkle`·`catch`·`echo`·`dodge`·`leaf`·`lure`)의 온보딩 맥동이 `t < 3400` 이라는
 * **경과 시간 조건**으로 사라졌다. 즉 화면을 보고 멈칫한 아이 — 정확히 큐가 가장 필요한 아이 —
 * 가 3.4초 뒤에 유일한 단서를 잃었다. 반대로 능숙한 아이는 어차피 즉시 눌러서 큐를 안 본다.
 * **시계는 이해도의 대리 지표가 아니다.**
 *
 * `slide`는 같은 결함으로 이미 `GAM-P0-004`에서 "출발 전까지가 아니라 **첫 링을 켤 때까지**"로
 * 고쳐졌고 `rhythm`도 "첫 탭까지"였다. 판정은 이미 나 있었는데 **나머지 6개로 전파되지 않았다.**
 * 이 테스트는 그 전파를 고정한다.
 *
 * ## 계약
 * 온보딩 큐는 **아이가 규칙을 이해했다는 증거(첫 성공·첫 입력)** 로만 꺼진다. 시간으로는 안 꺼진다.
 * 큐가 계속 떠 있어도 잔소리가 되지 않는 이유는 각 게임이 "지금 만질 곳"만 짚기 때문이다
 * (예: dodge는 `y <= 0.01 && firstUnresolved` — 공중이거나 넘을 게 없으면 애초에 안 뜬다).
 *
 * ## 이 가드가 잡지 못하는 것
 * 큐가 뜨긴 하는데 너무 흐리거나, 엉뚱한 좌표를 짚거나, z-index에 가려 안 보이는 경우.
 * 그건 육안·스크린샷 검증의 몫이다. 여기선 **"시간이 되면 꺼진다"** 만 확정적으로 잡는다.
 * (같은 이유의 선례: `gameDeadVisuals.test.ts`, `gameActiveGate.test.ts`)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const dir = dirname(fileURLToPath(import.meta.url));

/** 목록의 진실은 registry.ts — 무대에 실제로 올라가는 게임만 본다(gameDeadVisuals와 동일 원칙) */
const registrySrc = readFileSync(join(dir, "registry.ts"), "utf8");
const GAME_FILES = [...registrySrc.matchAll(/import\("\.\/([A-Z][A-Za-z]*Game)"\)/g)].map((m) => `${m[1]}.tsx`);

test("registry에서 게임 목록을 읽는다 — 파싱이 깨지면 이 가드가 조용히 빈다", () => {
  assert.ok(GAME_FILES.length >= 8, `registry에서 ${GAME_FILES.length}개만 읽었다 — import 패턴이 바뀌었나?`);
});

/**
 * ⚠️ **주석을 먼저 지운다.** 이 파일들은 사고 경위를 주석에 길게 적어 두는 관행이라,
 *    안 지우면 "옛 조건은 `t < 3400`이었다"는 **설명 문장이 위반으로 잡힌다.**
 *    (gameDeadVisuals가 반대 방향으로 겪은 것과 같은 함정 — 주석은 코드가 아니다.)
 */
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

/**
 * 경과 시간(`t`)을 ms 리터럴과 비교하는 컷오프.
 * - `t < 3400` / `snapshot.t < 3400` 둘 다 잡는다.
 * - `sinceHit < 300`·`sinceGust < 400` 같은 **이벤트 이후 감쇠**는 잡지 않는다(정상 FX).
 *   식별자가 't'로 끝나도 앞에 단어 경계가 없어 매칭되지 않는다.
 */
const TIME_CUTOFF = /(?:^|[^A-Za-z0-9_])(?:[A-Za-z_][A-Za-z0-9_]*\.)?t\s*<\s*\d{2,}/g;

for (const file of GAME_FILES) {
  test(`${file} — 온보딩 큐가 시간으로 꺼지지 않는다(멈칫한 아이의 단서를 뺏지 않기)`, () => {
    const raw = readFileSync(join(dir, file), "utf8");
    const src = stripComments(raw);

    const hits = [...src.matchAll(TIME_CUTOFF)].map((m) => m[0].trim());
    assert.deepEqual(
      hits,
      [],
      `${file}: 경과 시간 컷오프 ${hits.join(", ")}가 남아 있다.\n` +
        `  → 큐는 시계가 아니라 **아이의 첫 성공/첫 입력**으로 꺼야 한다(예: popped === 0, gathered === 0).\n` +
        `  경위: 2026-08-13 편집장 "게임 진입 시 뭘 해야 할지 몰라 당황" — 원인이 이 컷오프였다.`,
    );
  });

  test(`${file} — 온보딩 큐가 존재한다(가드를 큐 삭제로 통과시키지 않기)`, () => {
    const raw = readFileSync(join(dir, file), "utf8");
    assert.ok(
      raw.includes("온보딩"),
      `${file}: 온보딩 큐 표식이 없다.\n` +
        `  → 위 컷오프 가드는 "큐를 통째로 지우면" 자동 통과한다. 그 회귀를 여기서 막는다.\n` +
        `  큐를 의도적으로 없앤다면 이 테스트를 함께 고치고, 왜 없애는지 주석에 남긴다.`,
    );
  });
}
