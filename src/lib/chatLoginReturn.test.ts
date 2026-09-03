import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_LOGIN_RETURN_KEY,
  CHAT_LOGIN_RETURN_TO,
  parseChatLoginReturn,
  serializeChatLoginReturn,
} from "./chatLoginReturn.ts";

/**
 * [ADR-0053 §2.4] 챗에서 시작한 로그인이 **돌아올 자리**를 남기는 표식.
 *
 * 형제(`chatPayReturn.ts`)와 같은 방어 규율을 쓴다 — 손상·구버전·타입 불일치는 전부 `null`로
 * 접는다. 복원이 실패해도 로그인은 이미 끝났으므로, 표식 하나 때문에 화면을 죽이지 않는다.
 */

test("왕복", () => {
  const v = { savedId: "story_1", q: 3 };
  assert.deepEqual(parseChatLoginReturn(serializeChatLoginReturn(v)), v);
});

test("🔴 손상·구버전·타입불일치는 전부 null", () => {
  for (const raw of [
    null,
    undefined,
    "",
    "{",
    "{}",
    '{"savedId":1,"q":3}',
    '{"savedId":"","q":3}',
    '{"savedId":"a"}',
    '{"savedId":"a","q":"3"}',
    '{"q":3}',
    "[]",
  ]) {
    assert.equal(parseChatLoginReturn(raw as string | null), null, `통과하면 안 된다: ${raw}`);
  }
});

test("🔴 복귀 주소는 앱 내부 페이지다 — 하드 착지로는 챗이 복원되지 않는다", () => {
  // `/story-studio/<id>`로 착지하면 셋이 동시에 없다: StoryStudio에 `useParams` 0건 ·
  // `storyResume.ts`가 `locationKey === 'default'`를 무조건 무시 · `location.state` 없음.
  // 그래서 빈 챗이 뜬다(`StoryStudio.tsx:3163-3182`에 이미 기록된 함정).
  // 토스 왕복이 되는 이유는 `/payment/success`가 **앱 내부 페이지**이고 거기서 클라
  // 내비게이션으로 `state.resumeStory`를 실어 보내기 때문이다.
  assert.ok(CHAT_LOGIN_RETURN_TO.startsWith("/login"), "착지는 앱 내부 페이지여야 한다");
  assert.ok(!CHAT_LOGIN_RETURN_TO.startsWith("/story-studio"), "하드 착지는 챗을 복원하지 못한다");
});

test("키는 탭 단위 표식이다 — 버전이 이름에 박혀 있다", () => {
  // 형식이 바뀌면 키를 올린다. 옛 탭이 남긴 표식을 새 코드가 읽어 엉뚱한 곳으로 보내지 않게.
  assert.match(CHAT_LOGIN_RETURN_KEY, /_v\d+$/);
});
