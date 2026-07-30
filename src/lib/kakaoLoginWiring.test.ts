import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 카카오 로그인이 **uid를 보존하는 함수**로 배선돼 있는지 소스에서 확인한다.
 *
 * 왜 소스 검사인가: flag 판정이 `import.meta.env`라 번들러가 **정적으로 인라인**하고,
 * 그래서 컴포넌트 테스트에서 `vi.stubEnv`로 켤 수 없다(실측). 그러나 여기서 지켜야 할 것은
 * "버튼이 보이나"가 아니라 **"어느 함수를 부르나"**이고, 그건 소스가 곧 계약이다.
 *
 * 🔴 `signInWithOAuth`는 **새 계정**을 만들어 익명 uid를 갈아치운다 → 만들던 책이 남의 것이 된다
 * (감사 §B P0-2와 같은 소실). `linkIdentity`는 현재 유저에 신원을 덧붙여 uid를 보존한다.
 * 이 한 글자 차이가 소실 방지의 전부다(ADR-0026 §2).
 */
const pagesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "pages");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

for (const file of ["Login.tsx", "PreviewStory.tsx"]) {
  test(`[ADR-0026] ${file}의 카카오는 linkIdentity를 쓴다 (signInWithOAuth 금지)`, () => {
    const code = codeOnly(readFileSync(join(pagesDir, file), "utf8"));
    if (!/kakao/i.test(code)) return; // 아직 배선 전이면 검사할 것이 없다
    assert.match(code, /auth\.linkIdentity\(/, `${file}에 linkIdentity 호출이 없다 — 카카오 배선이 uid를 보존하지 않는다`);
    assert.ok(
      !/auth\.signInWithOAuth\(/.test(code),
      `${file}이 signInWithOAuth를 쓴다 — **새 계정**이 만들어져 익명 uid가 갈아치워지고 만들던 책이 사라진다`,
    );
  });
}
