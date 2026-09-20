import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * **CI가 조용히 죽는 것을 막는다.**
 *
 * ## 사고 (2026-09-16 ~ 09-20, 나흘)
 * `src/integrations/supabase/client.ts`가 **모듈 최상위에서** `VITE_SUPABASE_URL` ·
 * `VITE_SUPABASE_PUBLISHABLE_KEY`를 요구하고 없으면 던지는데(`requireEnv`),
 * `.github/workflows/ci.yml`에는 그 값이 **한 건도 없었다.** 그래서 러너가 테스트를
 * 실행하기도 전에 죽었고, `main`의 모든 커밋에서 CI가 빨갰다.
 *
 * 진짜 피해는 «빨간 불»이 아니라 **차단 게이트가 나흘 동안 아무것도 막지 못한 것**이다 —
 * 그 사이 PR들이 CI 통과 없이 머지됐다. 로컬에는 `.env`가 있어서 `npm run verify`가
 * 초록이었고, 그래서 **아무도 눈치채지 못했다.** 로컬 초록 ≠ CI 초록.
 *
 * ## 이 테스트가 재는 것 (프록시 아님 — 계약이다)
 * "모듈 로드 시점에 **하드 요구**되는 env가 전부 CI에 선언돼 있는가."
 * 하나라도 빠지면 CI는 **반드시** 죽는다. 즉 존재 = 목표 그 자체다.
 * 새 `requireEnv`가 추가되면 이름을 안 적어도 **자동으로 잡힌다** — 목록을 여기 복제하지
 * 않고 소스에서 뽑기 때문이다(복제하면 두 곳이 어긋나는 순간 이 테스트가 거짓말이 된다).
 *
 * 🔴 **`process.env`를 절대 읽지 않는다.** 사고의 핵심이 "로컬엔 값이 있어서 몰랐다"이므로,
 *    실행 환경의 값을 보는 순간 이 가드는 개발자 기계에서 항상 통과해 무용지물이 된다.
 *    보는 것은 **CI 파일에 적힌 선언**뿐이다.
 * ⚠️ CI의 값은 **더미여야 한다**(사유는 `ci.yml` 주석). 이 테스트는 «선언돼 있는가»만
 *    보고 값이 무엇인지는 보지 않는다 — 실키를 넣으라는 뜻이 아니다.
 */

const CLIENT = 'src/integrations/supabase/client.ts';
const WORKFLOW = '.github/workflows/ci.yml';

/** `requireEnv(x, "VITE_FOO")`에서 이름만 뽑는다. 두 번째 인자의 문자열 리터럴이 진실이다. */
function hardRequiredEnvNames(source: string): string[] {
  const names = new Set<string>();
  for (const m of source.matchAll(/requireEnv\s*\([^,]+,\s*["']([A-Z0-9_]+)["']\s*\)/g)) {
    names.add(m[1]);
  }
  return [...names].sort();
}

test('CI가 모듈 로드에 필요한 env를 전부 선언한다 — 빠지면 러너가 테스트 전에 죽는다', () => {
  const required = hardRequiredEnvNames(readFileSync(CLIENT, 'utf8'));

  // 🔴 이 테스트가 무의미해지는 것을 막는다. 추출 규칙이 소스와 어긋나면 0건이 되는데,
  //    **빈 배열은 아래 검사를 언제나 통과한다** — 즉 가드가 꺼진 채로 초록이 된다.
  //    요구 방식이 바뀌면 여기서 먼저 실패해서 규칙을 고치게 만든다.
  assert.ok(
    required.length >= 2,
    `${CLIENT}에서 requireEnv 호출을 못 찾았다(${required.length}건). ` +
      '요구 방식이 바뀌었으면 이 테스트의 추출 규칙도 함께 고칠 것 — ' +
      '못 찾은 채로 두면 이 가드는 아무것도 안 지킨다.',
  );

  const workflow = readFileSync(WORKFLOW, 'utf8');
  const missing = required.filter((name) => !new RegExp(`^\\s*${name}\\s*:`, 'm').test(workflow));

  assert.deepEqual(
    missing,
    [],
    `${WORKFLOW}에 ${missing.join(', ')}가 없다. ` +
      `${CLIENT}가 모듈 최상위에서 이 값을 요구하므로, 없으면 CI는 테스트를 실행하기도 ` +
      '전에 죽는다(2026-09-16 사고). job 레벨 env에 **더미 값**을 추가할 것.',
  );
});
