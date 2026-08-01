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

test("🔒 가드가 bucketId 생성보다 앞에 있다 (sessionStorage 덮어쓰기 방지)", () => {
  const src = read("./q1VoicePrefetch.ts");
  const guardAt = src.indexOf("if (prefetchInFlight) return;");
  const bucketAt = src.indexOf("const bucketId =");
  assert.ok(guardAt > 0 && bucketAt > 0, "두 지점이 모두 있어야 한다");
  assert.ok(
    guardAt < bucketAt,
    "가드가 bucketId 생성 뒤로 밀리면 sessionStorage가 이미 덮어써진다",
  );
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
