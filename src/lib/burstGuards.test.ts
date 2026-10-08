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

test("🔒 TTS 네임스페이스는 **값이 정한다** — 호출 순서·정리 시점에 안 흔들린다", () => {
  /**
   * [Q1 무음 회귀 2026-08-29] 계약이 두 번 바뀌었다.
   * ① 옛 계약 «연타 가드가 bucketId 생성보다 앞» → 선굽기가 두 시점으로 늘며 부족해졌다.
   * ② 그다음 «setItem은 한 곳뿐» → 그것도 부족했다. `clearPerStorySession`이 사이에 끼어
   *    스텝1에서 구운 접두부를 지웠고 **Q1이 다시 무음**이 됐다(라이브 재현).
   * 그래서 이제 «누가 먼저 부르나»가 아니라 **«값이 정한다»**를 검사한다 —
   *   · 규칙은 `ttsSessionId.ts` 한 파일에만 있다(다른 곳에서 세션 키를 쓰면 실패)
   *   · 정리 목록에 다시 들어가면 실패(그게 이번 결함의 직접 원인이다)
   * 동작 자체는 `ttsSessionId.test.ts`가 실행으로 잠근다.
   */
  const ns = read("./ttsSessionId.ts");
  assert.equal((ns.match(/sessionStorage\.setItem\(TTS_SESSION_ID_KEY/g) ?? []).length, 1,
    "네임스페이스를 쓰는 곳이 둘 이상이다 — 나중 것이 앞 선굽기를 고아로 만든다");
  assert.match(ns, /crypto\.randomUUID\(\)/, "이름에서 유도하면 membership oracle이 되살아난다");

  const pre = read("./q1VoicePrefetch.ts");
  assert.ok(!/sessionStorage\.(set|remove)Item\(TTS_SESSION_ID_KEY/.test(pre),
    "선굽기가 네임스페이스를 직접 쓴다 — 규칙이 두 곳으로 갈렸다");

  const clear = read("./newStorySession.ts");
  const keys = clear.slice(clear.indexOf("PER_STORY_SESSION_KEYS"), clear.indexOf("] as const"));
  assert.ok(!/"ttsSessionId"/.test(keys),
    "정리 목록에 ttsSessionId가 다시 들어갔다 — 스텝1에서 구운 접두부가 고아가 되고 Q1이 무음이 된다");

  // 연타 가드는 여전히 각 선굽기의 첫 관문이어야 한다(story-questions 다발 발사 방지).
  // ⚠️ [2026-09-05] `prefetchQ1GreetingVoice`가 목록에서 빠졌다 — **가드를 푼 게 아니라
  //    그 선굽기가 사라졌다.** ADR-0048로 인사에 토큰이 0개가 되면서 `turnSplit`이 늘 0이라
  //    한 장도 굽지 않는 죽은 코드였다(라이브 응답으로 확인). 남은 선굽기는 하나뿐이고,
  //    그것의 연타 가드는 아래에서 그대로 지킨다.
  for (const [fn, guard] of [["prefetchQ1Voice", "prefetchInFlight"]] as const) {
    const body = pre.slice(pre.indexOf(`export function ${fn}`));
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

test("🔒 [테마 먼저 2026-10-08] 랜딩 실제 시작(2단계 마무리)도 ref 재진입 가드 + 3초 안전 해제", () => {
  const src = read("../pages/HomePage.tsx");
  const body = src.slice(src.indexOf("const handleCharacterDone"));
  assert.match(body, /if \(startingRef\.current\) return;/, "랜딩 시작 경로의 ref 재진입 가드가 사라졌다");
  assert.match(body, /startingRef\.current = true;/, "동기 잠금이 사라졌다");
  assert.match(body, /startingRef\.current = false; \}, 3000\)/, "안전 해제가 사라지면 죽은 버튼이 될 수 있다");
});

test("🔒 이름·자유입력 3종에 길이 상한이 있다", () => {
  const src = read("../components/BookCreationCard.tsx");
  assert.match(src, /const NAME_MAX = 12/);
  assert.match(src, /const FREE_TEXT_MAX = 30/);
  /* character-name · customType · customSignatureItem = **3개** 입력.
     🔴 2026-10-05에 4 → 3이 됐다 — 편집장이 「작가 이름 + 주인공 이름 = 아이 이름」으로
     합쳐 `author-name` 칸이 사라졌다(`BookCreationCard.tsx`). 이 수는 **입력 개수**이지
     상한의 세기가 아니므로, 칸이 줄면 같이 줄어야 한다. 늘어나는 방향일 때만 위험하다
     (상한 없는 새 입력이 생긴 것) — 그때는 이 가드가 빨개져서 알려 준다. */
  const caps = src.match(/maxLength=\{(NAME_MAX|FREE_TEXT_MAX)\}/g) ?? [];
  assert.equal(caps.length, 3, `maxLength 배선이 3개여야 한다 (현재 ${caps.length})`);
});

/**
 * [ADR-0062 「이름은 하나」 · 2026-10-05]
 *
 * 🔴 미리보기의 「제목 수정」 창에 **작가 이름 칸을 다시 넣지 않는다.**
 *    그 칸은 되던 기능이 아니라 **거짓말**이었다 — `handleSaveChanges`가 제목만 저장하는데
 *    토스트는 「제목과 작가명이 변경되었습니다」라고 말했고, 새로고침하면 DB에서 다시 읽혀
 *    되돌아갔다. 저장되게 고치는 쪽도 택하지 않았다: 이름이 하나가 된 지금 그 이름은
 *    **이미 구워진 본문 10쪽의 주인공 이름**이라, 표지만 고치면 표지와 본문이 갈린다.
 * ⚠️ 이 가드는 「칸이 없다」만 보지 않는다 — **토스트가 작가명을 바꿨다고 말하지 않는지**도 본다.
 *    칸을 지우고 문구를 안 고치면 거짓말이 그대로 남는다(실제로 그 상태였다).
 */
test("🔒 「제목 수정」 창은 작가 이름을 건드린다고 말하지 않는다", () => {
  const src = read("../pages/PreviewStory.tsx");
  assert.doesNotMatch(src, /htmlFor="author"/, "작가 이름 입력이 되살아났다 — 저장되지 않는 칸이다");
  assert.doesNotMatch(src, /제목과 작가명이/, "토스트가 아직 작가명을 바꿨다고 말한다");
  /* 🔴 구분자를 고정하지 않는다 — 창 제목은 슬래시, 진입 버튼 `aria-label`은 가운뎃점으로
     달랐다(「제목 / 작가 수정」 vs 「제목·작가 수정」). 한 쪽만 적었더니 **aria-label 되돌림을
     못 잡았다**(돌연변이로 확인). 스크린리더에만 옛 거짓말이 남는 것이 이 PR의 동기와 정반대다.
     🔴 그리고 이 주석에 슬래시+별을 그대로 쓰면 **블록 주석이 거기서 닫혀 파일이 깨진다** —
        실제로 한 번 깨뜨렸고, 그때 「원복 상태에서도 빨간불」이라 가드가 고장난 걸 알았다. */
  assert.doesNotMatch(src, /작가\s*수정/, "창 제목·버튼 이름이 아직 작가를 고칠 수 있다고 말한다");
  // 표지 바이라인 복원은 **그대로 살아 있어야 한다** — 칸만 뺀 것이지 이름을 지운 게 아니다.
  /* 🔴 복원 경로는 **둘**이다 — 세션(`resolveAuthorName`)과 DB-load(`dbAuthorName` 분기).
     한쪽만 보면 커버리지가 절반이고, 실제로 DB 분기를 지우는 돌연변이가 안 잡혔다(검수 지적). */
  assert.match(src, /setAuthorName\(resolveAuthorName/, "세션 복원이 지워졌다 — 표지 바이라인이 빈다");
  assert.match(src, /if \(dbAuthorName\) setAuthorName\(dbAuthorName\)/, "DB-load 복원이 지워졌다 — 재열람 시 「어린 작가」로 떨어진다");
});

test("🔒 스튜디오 헤더 아이콘 버튼에 접근 가능한 이름이 있다", () => {
  const src = read("../pages/StoryStudio.tsx");
  assert.match(src, /aria-label="뒤로 가기"/, "뒤로가기 버튼 이름이 사라졌다");
  assert.match(src, /aria-label="만들던 이야기 저장하기"/, "저장 버튼 이름이 사라졌다");
});
