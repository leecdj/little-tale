/**
 * chatLanguageRestoreWiring.test.ts — **영어로 끝낸 이야기를 새로고침해도 영어인가.**
 *
 * ## 왜 생겼나 (검수 지적 2026-09-02 · 실제 구멍이었다)
 *
 * 제목 팝업의 틀을 `chatLanguageRef`로 갈리게 만들었는데, **복원 경로에만 언어 공급이
 * 빠져 있었다.** `restoreFromSavedStory`는 완주한 이야기에도 쓰이고(그 안에서 제목 팝업을
 * 연다), 그 경로는 **서버 왕복이 없어 언어를 받을 자리가 아예 없다** — `chatLanguageRef`가
 * 새 마운트에서 `"ko"`로 초기화된 채 굳는다. 영어로 10문항을 끝낸 아이가 새로고침 한 번에
 * 한국어 팝업을 보는 상태였다.
 *
 * 미완주 이어하기(`replayPendingTurn`)는 이미 서버를 부르며 언어를 받고 있었다 —
 * **딱 「완주 후」 분기만** 빠진 부분 배선이었고, 브라우저 실측(`?_popup=title&_lang=en`)은
 * 그 경로를 아예 안 탄다. 그래서 게이트를 여기 둔다.
 *
 * ## 🔴 왜 `storyLanguage`를 쓰면 안 되나
 *
 * 「아이가 고른 언어」와 「챗이 실제로 진행된 언어」는 **다른 값**이다. `EN_CHAT`이 꺼져
 * 있으면 아이가 English를 골라도 챗은 한국어다(`resolveChatLanguage`). `storyLanguage`를
 * 챗 언어로 쓰면 **버블은 한국어인데 틀만 영어**가 된다 — 이 리포가 반복해서 경계해 온
 * 「한 화면에 두 말」이다. 그래서 서버 판정값을 따로 저장한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const studio = readFileSync("src/pages/StoryStudio.tsx", "utf8");
const storage = readFileSync("src/lib/storyStorage.ts", "utf8");
const persist = readFileSync("src/lib/storyPersistence.ts", "utf8");
const dbResume = readFileSync("src/lib/dbResume.ts", "utf8");

/** 그 함수 본문만 잘라 본다 — 파일 전체에서 grep하면 다른 경로의 호출이 통과시킨다. */
function bodyOf(src: string, header: string): string {
  const i = src.indexOf(header);
  assert.notEqual(i, -1, `${header} 를 못 찾았다 — 이름이 바뀌었으면 이 테스트도 따라가야 한다`);
  return src.slice(i, i + 6000);
}

test("복원 경로가 **저장된 챗 언어**를 되살린다 — 완주 후 새로고침이 한국어로 굳지 않는다", () => {
  const body = bodyOf(studio, "const restoreFromSavedStory = (");
  assert.match(body, /applyChatLanguage\(resume\.chatLanguage\)/,
    "복원이 언어를 안 되살린다 — 이 경로는 서버 왕복이 없어 여기 말고는 받을 자리가 없다");
});

test("🔴 복원이 언어를 **가장 먼저** 되살린다 — 제목 팝업을 열기 전에", () => {
  const body = bodyOf(studio, "const restoreFromSavedStory = (");
  const applied = body.indexOf("applyChatLanguage(resume.chatLanguage)");
  const opened = body.indexOf("setShowTitleSelection(true)");
  assert.ok(applied >= 0 && opened >= 0, "두 호출이 다 이 함수 안에 있어야 한다");
  assert.ok(applied < opened,
    "언어를 팝업보다 늦게 세우면 그 렌더는 «ko»로 그려진다 — ref는 리렌더를 안 일으킨다");
});

test("🔴 아이가 고른 언어로 복원하지 않는다 — 플래그 OFF면 한 화면에 두 말이 된다", () => {
  const body = bodyOf(studio, "const restoreFromSavedStory = (");
  assert.doesNotMatch(body, /applyChatLanguage\(\s*resume\.storyLanguage/,
    "`storyLanguage`는 아이가 **고른** 값이다. 챗이 실제로 진행된 언어는 서버가 정한다");
});

test("저장이 서버 판정 언어를 싣는다 — **세 자리 전부**(로컬 생성·로컬 갱신·DB 페이로드)", () => {
  const body = bodyOf(studio, "const saveProgress");
  const hits = [...body.matchAll(/chatLanguage:\s*chatLanguageRef\.current/g)];
  assert.equal(hits.length, 3,
    "한 자리라도 빠지면 첫 자동저장(서버 응답 전)의 «ko»가 굳어 영원히 안 고쳐지거나, " +
    "한쪽 경로만 언어를 잃는다 — 초상 URL이 같은 이유로 빈 채 굳었던 전례가 있다");
});

test("저장 스키마가 두 언어를 **따로** 들고 있다", () => {
  assert.match(storage, /storyLanguage\?:\s*string;/, "아이가 고른 언어");
  assert.match(storage, /chatLanguage\?:\s*string;/, "서버가 정한 언어");
});

/**
 * 스키마에 필드를 더하는 것만으로는 옛 기록이 깨지지 않는다는 것을 못 박는다 —
 * 없는 값은 `applyChatLanguage(undefined)`가 `"ko"`로 떨어뜨리고, 그건 **종전과 같은 동작**이다.
 */
test("옛 기록(필드 없음)은 한국어로 떨어진다 — 회귀 0", () => {
  const body = bodyOf(studio, "const applyChatLanguage = (");
  assert.match(body, /typeof v === "string" && v\.trim\(\) \? v\.trim\(\) : "ko"/,
    "값이 없을 때 «ko»로 떨어지는 계약이 이 복원의 안전망이다");
});

/**
 * ── 🔴 **DB 경로** — 여기가 «주 경로»다 (검수 지적 2026-09-02, 2차)
 *
 * 처음엔 로컬 저장분(`SavedStory`)만 고쳐 놓고 「모든 경로를 덮었다」고 보고했다. 틀렸다:
 * ADR-0031 §4로 **진행중 목록의 소스는 DB 하나뿐**이라, 책장에서 「이어하기」를 누르는
 * 가장 흔한 진입점이 통째로 비어 있었다. 로컬 경로는 같은 탭 새로고침·결제 복귀에만 쓰인다.
 *
 * 이 축은 네 자리가 **모두** 맞아야 산다 — 하나라도 빠지면 조용히 undefined가 흐른다:
 *   ① 컬럼이 있다(migration) ② 저장이 싣는다 ③ **조회가 실어 온다** ④ 매퍼가 읽는다
 * ③이 특히 안 보인다 — 컬럼도 있고 매퍼도 읽는데 select 문자열에만 없으면 아무도 못 본다.
 */
test("① 마이그레이션이 컬럼과 **GRANT**를 함께 준다 — GRANT를 빠뜨리면 자동저장 전체가 죽는다", () => {
  const sql = readFileSync("supabase/migrations/20260902220000_stories_chat_language.sql", "utf8");
  assert.match(sql, /ADD COLUMN IF NOT EXISTS chat_language/);
  assert.match(sql, /GRANT UPDATE \(chat_language\) ON public\.stories TO authenticated/,
    "20260711000000이 테이블 UPDATE를 회수했다 — 컬럼 GRANT가 없으면 update 전체가 실패한다");
});

test("② 저장이 DB에 싣는다 — 만들 때와 갱신할 때 **둘 다**", () => {
  const hits = [...persist.matchAll(/chat_language:\s*(initial|p)\.chatLanguage/g)];
  assert.equal(hits.length, 2, "한쪽만 실으면 첫 저장의 «ko»가 굳거나 이어하기가 값을 잃는다");
});

test("🔴 ③ **조회가 실어 온다** — 컬럼도 매퍼도 맞는데 select에만 없으면 아무도 못 본다", () => {
  const m = persist.match(/const IN_PROGRESS_LIST_COLUMNS = '([^']+)'/);
  assert.ok(m, "목록 조회 컬럼 상수를 못 찾았다");
  assert.ok(m![1].split(/\s*,\s*/).includes("chat_language"),
    "진행중 목록 조회가 chat_language를 안 실어 온다 — 복원이 영영 undefined를 받는다");
});

test("④ DB 매퍼가 읽는다 — 그리고 아이가 고른 언어로 대신하지 않는다", () => {
  assert.match(dbResume, /chatLanguage:\s*typeof r\.chat_language === 'string'/,
    "DB 행에서 서버 판정 언어를 복원해야 한다");
  assert.doesNotMatch(dbResume, /chatLanguage:\s*typeof r\.language\b/,
    "`language`는 아이가 **고른** 값이다 — 플래그 OFF면 한 화면에 두 말이 된다");
});
