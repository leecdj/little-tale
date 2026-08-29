import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * 감사 PRD-P0-001 / PRD-P1-001 / PRD-P1-002 회귀 가드 (배선 테스트).
 *
 * 실측 근거(2026-08-01): `이야기 시작!` 3연타 → `story-questions` 3건 동시 발사.
 * `prefetchQ1Voice`가 호출마다 새 bucketId로 sessionStorage를 덮어써서 앞선 배치의
 * TTS 파일이 전부 고아가 된다 — 그 파일 주석이 이미 "회수 불가능한 고아 오디오"로
 * 이름 붙여 막아둔 사고다.
 */

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("🔒 prefetchQ1Voice에 in-flight 가드가 있다", () => {
  const src = read("./q1VoicePrefetch.ts");
  assert.match(src, /let prefetchInFlight = false/, "모듈 레벨 가드 변수가 사라졌다");
  assert.match(src, /if \(prefetchInFlight\) return;/, "조기 return 가드가 사라졌다");
  assert.match(src, /finally\s*\{[\s\S]*prefetchInFlight = false/, "해제가 finally에 있어야 한다");
});

test("🔒 TTS 네임스페이스는 한 번만 만들고 **덮어쓰지 않는다** (연타·이중 선굽기 방지)", () => {
  /**
   * [Q1 무음 2026-08-29] 종전 계약은 «연타 가드가 bucketId 생성보다 앞에 있다»였다.
   * 이제 선굽기가 **두 시점**에서 돈다 — 이름 확정 직후(인사 접두부)와 «이야기 시작»(나머지).
   * 그래서 «가드가 앞이냐»보다 강한 계약으로 바꾼다: **네임스페이스를 덮어쓰는 경로 자체를 금지**한다.
   * 덮어쓰면 먼저 구운 접두부를 재생이 못 찾아 Q1이 다시 콜드가 된다(ADR-0041 결함 클래스).
   */
  const src = read("./q1VoicePrefetch.ts");
  // setItem은 ensureTtsSessionId 안에 **딱 한 번**만 있어야 한다.
  const writes = src.match(/sessionStorage\.setItem\(TTS_SESSION_ID_KEY/g) ?? [];
  assert.equal(writes.length, 1, "네임스페이스를 쓰는 곳이 둘 이상이다 — 나중 것이 앞 선굽기를 고아로 만든다");
  const ensure = src.slice(src.indexOf("export function ensureTtsSessionId"));
  assert.ok(
    ensure.indexOf("getItem(TTS_SESSION_ID_KEY)") < ensure.indexOf("setItem(TTS_SESSION_ID_KEY"),
    "기존 값을 먼저 읽지 않는다 — 두 번째 호출이 새 네임스페이스를 만들어 덮어쓴다",
  );
  // 연타 가드는 여전히 각 선굽기의 첫 관문이어야 한다(story-questions 다발 발사 방지).
  for (const [fn, guard] of [["prefetchQ1Voice", "prefetchInFlight"], ["prefetchQ1GreetingVoice", "greetingPrefetchInFlight"]] as const) {
    const body = src.slice(src.indexOf(`export function ${fn}`));
    const guardAt = body.indexOf(`if (${guard}) return;`);
    const fetchAt = body.indexOf("fetch(");
    assert.ok(guardAt > 0 && fetchAt > 0, `${fn}: 가드와 fetch가 모두 있어야 한다`);
    assert.ok(guardAt < fetchAt, `${fn}: 연타 가드가 fetch 뒤로 밀렸다`);
  }
});

test("🔒 `이야기 시작!` 재진입 가드가 state가 아니라 ref다", () => {
  const src = read("../components/StoryDetailsCard.tsx");
  // state 가드는 같은 tick 연타를 못 막는다 — 실측으로 3연타가 전부 통과했다.
  assert.match(src, /if \(startingRef\.current\) return;/, "ref 재진입 가드가 사라졌다");
  assert.match(src, /startingRef\.current = true;/, "동기 잠금이 사라졌다");
  assert.ok(
    !/if \(starting\) return;/.test(src),
    "state 기반 가드로 되돌아갔다 — 같은 tick 연타를 못 막는다",
  );
  assert.match(src, /disabled=\{!localTheme \|\| !localLanguage \|\| starting\}/, "버튼 disabled에 starting이 빠졌다");
  assert.match(src, /startingRef\.current = false; setStarting\(false\); \}, 3000\)/, "안전 해제가 사라지면 죽은 버튼이 될 수 있다");
});

test("🔒 이름 입력 3종에 길이 상한이 있다", () => {
  const src = read("../components/BookCreationCard.tsx");
  assert.match(src, /const NAME_MAX = 12/);
  assert.match(src, /const FREE_TEXT_MAX = 30/);
  // character-name · author-name · customType · customSignatureItem = 4개 입력
  const caps = src.match(/maxLength=\{(NAME_MAX|FREE_TEXT_MAX)\}/g) ?? [];
  assert.equal(caps.length, 4, `maxLength 배선이 4개여야 한다 (현재 ${caps.length})`);
});

test("🔒 스튜디오 헤더 아이콘 버튼에 접근 가능한 이름이 있다", () => {
  const src = read("../pages/StoryStudio.tsx");
  assert.match(src, /aria-label="뒤로 가기"/, "뒤로가기 버튼 이름이 사라졌다");
  assert.match(src, /aria-label="만들던 이야기 저장하기"/, "저장 버튼 이름이 사라졌다");
});
