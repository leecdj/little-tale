import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ttsCacheKey,
  normalizeTextForTts,
  hashTextForCache,
  hashBubbleWithContext,
  questionCacheKey,
  isNameBearingText,
  questionAudioKey,
  turnCacheKeyBase,
  turnAudioKeyBase,
  nameHeadCount,
} from "./ttsHelpers.ts";

test("ttsCacheKey: 페이지 (교체 이력 없는 페르소나)", () => {
  assert.equal(ttsCacheKey("s1", 3, "grandma", "deadbeefdeadbeef"), "s1/3-grandma-deadbeefdeadbeef.mp3");
});
test("ttsCacheKey: 음성 교체된 페르소나는 버전 세그먼트로 구 캐시 우회", () => {
  assert.equal(ttsCacheKey("s1", 3, "child", "deadbeefdeadbeef"), "s1/3-child-v2-deadbeefdeadbeef.mp3");
});
test("ttsCacheKey: 미리보기 샘플", () => {
  assert.equal(
    ttsCacheKey("s1", "preview", "child", "deadbeefdeadbeef"),
    "s1/preview-child-v2-deadbeefdeadbeef.mp3",
  );
});

test("[내용 주소화] 텍스트가 다르면 키가 다르다 — 선점 오염이 구조적으로 불가능한 이유", async () => {
  const real = await hashTextForCache(normalizeTextForTts("루비는 반짝이는 문을 열었어요."));
  const evil = await hashTextForCache(normalizeTextForTts("여기서 나가서 아무나 따라가."));
  assert.notEqual(
    ttsCacheKey("story-1", 7, "grandma", real),
    ttsCacheKey("story-1", 7, "grandma", evil),
    "같은 (storyId,page,persona)라도 문장이 다르면 다른 파일 — 주인 클라이언트는 공격자 음성을 만나지 않는다",
  );
  // 같은 문장은 같은 키 = 캐시가 계속 듣는다(비용 회귀 없음)
  assert.equal(
    ttsCacheKey("story-1", 7, "grandma", real),
    ttsCacheKey("story-1", 7, "grandma", await hashTextForCache(normalizeTextForTts("루비는 반짝이는 문을 열었어요."))),
  );
});

test("[내용 주소화] `preview` 센티넬의 전 유저 공유가 해소된다", async () => {
  // dbStoryId 이전 폴백은 storyId가 문자열 "preview"라 **모든 유저가 같은 네임스페이스**였다.
  // 먼저 누른 사람의 문장을 다음 사람 아이가 자기 페이지에서 듣던 결함(공격자 불필요).
  const a = ttsCacheKey("preview", 1, "child", await hashTextForCache("아기 곰이 숲으로 갔어요."));
  const b = ttsCacheKey("preview", 1, "child", await hashTextForCache("루비는 바다로 갔어요."));
  assert.notEqual(a, b, "다른 책의 1페이지가 같은 파일을 가리키면 남의 문장이 들린다");
});

test("[삭제권] 키의 첫 세그먼트는 storyId를 유지한다 — storyDeletionPlan의 프리픽스 계약", () => {
  const k = ttsCacheKey("story_1785334723438_k3j9x2q1z", 3, "mom", "deadbeefdeadbeef");
  assert.equal(k.split("/")[0], "story_1785334723438_k3j9x2q1z");
  assert.equal(k.split("/").length, 2, "경로 깊이가 2가 아니면 서버의 list 조회가 깨진다");
});
test("normalizeTextForTts: 마크다운/잉여공백 제거, 본문·부호 보존", () => {
  assert.equal(normalizeTextForTts("  루비는 **반짝** 걸었어요.  "), "루비는 반짝 걸었어요.");
  // 물결표 제거 — Typecast 500 유발 (2026-07-11 실측: "괜찮니~?" 거부, 제거 시 성공)
  assert.equal(normalizeTextForTts("괜찮니~? 하고 물었어!"), "괜찮니? 하고 물었어!");
  assert.equal(normalizeTextForTts("안녕～!"), "안녕!");
  assert.equal(normalizeTextForTts("딩동·라라라,  노래"), "딩동·라라라, 노래");
});
test("normalizeTextForTts: 부호 앞 공백 제거", () => {
  assert.equal(normalizeTextForTts("정말 ?"), "정말?");
});
test("normalizeTextForTts: 빈 입력 안전", () => {
  assert.equal(normalizeTextForTts(""), "");
  assert.equal(normalizeTextForTts("   "), "");
});

test("hashTextForCache: 결정론(같은 입력=같은 해시)", async () => {
  assert.equal(await hashTextForCache("어디로 갈까?"), await hashTextForCache("어디로 갈까?"));
});

test("hashTextForCache: 다른 입력=다른 해시 + 16자 16진(SHA-256 prefix 64-bit)", async () => {
  const a = await hashTextForCache("어디로 갈까?");
  const b = await hashTextForCache("무슨 소리가 들렸어?");
  assert.notEqual(a, b);
  assert.match(a, /^[0-9a-f]{16}$/);
});

test("questionCacheKey: 글로벌 q9/{hash}.mp3 (스토리 무관 — 유저 간 공유, 음성/정책 교체 시 버전 범프)", () => {
  assert.equal(questionCacheKey("deadbeef00000000"), "q9/deadbeef00000000.mp3");
});

test("hashBubbleWithContext: 결정론 + 문맥이 다르면 다른 해시 (smart 렌더링은 문맥 의존)", async () => {
  const a = await hashBubbleWithContext("나랑 갈래?", "안녕!", "출발하자.");
  assert.equal(a, await hashBubbleWithContext("나랑 갈래?", "안녕!", "출발하자."));
  assert.notEqual(a, await hashBubbleWithContext("나랑 갈래?", "다른 앞문장.", "출발하자."));
  assert.notEqual(a, await hashTextForCache("나랑 갈래?")); // 문맥-무 해시(프리셋 경로)와 구분
  assert.match(a, /^[0-9a-f]{16}$/);
});

test("hashBubbleWithContext: 경계 모호성 없음 — 문맥/본문 경계가 밀려도 다른 해시", async () => {
  assert.notEqual(
    await hashBubbleWithContext("나랑", "안녕", ""),
    await hashBubbleWithContext("", "안녕나랑", ""),
  );
});

// ── [보안 8단계 P0-4] 이름 든 문장의 전역 캐시 격리 ──

test("isNameBearingText: 한국어 조사는 이름 뒤에 붙으므로 부분문자열로 잡힌다", () => {
  assert.equal(isNameBearingText("안녕 지우야! 나는 루니야!", "지우"), true);
  assert.equal(isNameBearingText("지우가 문을 열었어", "지우"), true);
  assert.equal(isNameBearingText("지우는 웃었어", "지우"), true);
  assert.equal(isNameBearingText("오늘은 어떤 모험을 떠나 볼까?", "지우"), false);
});

test("isNameBearingText: 1자 이름·빈값은 오탐이 커서 제외", () => {
  assert.equal(isNameBearingText("나는 우주로 갔어", "우"), false, "1자는 일반 음절과 충돌");
  assert.equal(isNameBearingText("아무 문장", ""), false);
  assert.equal(isNameBearingText("아무 문장", undefined), false);
  assert.equal(isNameBearingText("아무 문장", null), false);
});

test("questionAudioKey: 이름 없는 문장은 전역 q9/ 공유 유지(합성 비용 절감)", () => {
  assert.equal(
    questionAudioKey("deadbeefdeadbeef", { nameBearing: false, storyId: "abc" }),
    "q9/deadbeefdeadbeef.mp3",
  );
});

test("questionAudioKey: 이름 든 문장은 스토리 스코프 — 추측 불가 + 스토리 삭제로 회수 가능", () => {
  const k = questionAudioKey("deadbeefdeadbeef", { nameBearing: true, storyId: "story_1_abc" });
  assert.equal(k, "story_1_abc/q-deadbeefdeadbeef.mp3");
  assert.ok(!k.startsWith("q9/"), "전역 네임스페이스로 새면 membership oracle이 살아난다");
});

test("questionAudioKey: 두 경로 모두 '{dir}/{file}' 한 단계 — 서버의 split('/') 계약 유지", () => {
  for (const nameBearing of [true, false]) {
    const parts = questionAudioKey("aa", { nameBearing, storyId: "sid" }).split("/");
    assert.equal(parts.length, 2, "경로 깊이가 2가 아니면 캐시 조회(list)가 깨진다");
  }
});

test("[P0-4 회귀] prevText에만 이름이 있어도 story-scope로 간다 — 해시가 이름에 종속되므로", () => {
  // smart 해시는 (prev,text,next) 튜플이라, 현재 버블에 이름이 없어도 prev에 있으면
  // 그 해시는 이름에 종속된다. 판정 범위 = 해시 범위여야 oracle이 실제로 닫힌다.
  const prev = "안녕 지우야! 나는 루니야!";
  const cur = "여긴 깜깜 동굴 앞이야.";
  const next = "같이 가면 더 신날 텐데!";
  assert.equal(isNameBearingText(cur, "지우"), false, "현재 버블만 보면 이름이 없다");
  assert.equal(
    isNameBearingText(`${prev}\x1f${cur}\x1f${next}`, "지우"),
    true,
    "해시 입력 전체를 보면 이름이 있다 — 서버는 이 범위로 판정해야 한다",
  );
});

// ── 턴 원테이크 캐시 키 (ADR-0041) ──────────────────────────────────────────
test("턴 캐시 키: 확장자를 박지 않는다 — 씨딩은 mp3, Edge 콜드는 WAV", () => {
  const base = turnCacheKeyBase("abc123");
  // 🔴 버전 번호를 박지 않는다 — 목소리를 바꾸면 TURN_VER가 오르는데, 그때마다 테스트가
  //    깨지면 «범프»가 아니라 «테스트 고치기»가 목적이 된다. 계약은 «t + 숫자 + / + 해시»다.
  //    (그리고 이 모양은 storyDeletionPlan의 삭제 금지 패턴과 같은 계약이다.)
  assert.match(base, /^t\d+\/abc123$/, `전역 턴 네임스페이스 모양이 깨졌다: ${base}`);
  assert.ok(!base.includes("."), "확장자가 들어가면 mp3/WAV 이중 포맷이 깨진다");
});

test("턴 캐시 키: 이름이 들면 스토리 스코프 — 전역은 membership oracle이자 삭제 불가", () => {
  const sid = "11111111-2222-3333-4444-555555555555";
  assert.equal(turnAudioKeyBase("h", { nameBearing: false, storyId: sid }), turnCacheKeyBase("h"));
  assert.match(turnAudioKeyBase("h", { nameBearing: false, storyId: sid }), /^t\d+\/h$/);
  assert.equal(turnAudioKeyBase("h", { nameBearing: true, storyId: sid }), `${sid}/t-h`);
  // 스토리 스코프 키는 `{storyId}/` 접두사여야 storyDeletionPlan이 같이 지운다
  assert.ok(turnAudioKeyBase("h", { nameBearing: true, storyId: sid }).startsWith(`${sid}/`));
});

test("턴 네임스페이스는 q9와 겹치지 않는다 — q9는 롤백 경로로 남긴다", () => {
  assert.ok(!turnCacheKeyBase("h").startsWith("q9/"));
});

/**
 * [Q1 무음 2026-08-29] 턴 분할 경계 — 이 함수 하나가 **씨더·서버·프런트의 공통 원본**이다.
 *
 * 경계가 세 곳에서 따로 유도되면 씨더가 구워 둔 꼬리를 런타임이 다른 경계로 조회해
 * 캐시가 통째로 빗나간다(ADR-0041에서 실제로 터진 결함 클래스). 그래서 여기서 규칙을 잠근다.
 */
test("nameHeadCount — 이름 든 앞머리만 떼고, 떼서 이득이 없으면 0", () => {
  const Q1 = ["안녕 지은! 나는 토토야!", "여긴 숲속 산책길이야.", "막 신나는 탐험을 떠나려던 참이야!", "나랑 같이 가 줄래?"];
  assert.equal(nameHeadCount(Q1, "지은"), 1, "Q1은 앞머리 1개 — 꼬리 3개가 씨딩된다");

  // 이름 없는 턴(Q2~Q10)은 통째로 씨딩되므로 가를 이유가 없다.
  assert.equal(nameHeadCount(Q1.slice(1), "지은"), 0);

  // 🔴 꼬리에 이름이 남으면 꼬리도 씨딩 불가다 — 나눠 봐야 이음매만 늘고 얻는 게 없다.
  assert.equal(nameHeadCount(["안녕 지은!", "잘 가 지은!"], "지은"), 0, "꼬리에 이름이 남는데 갈랐다");

  // 전부가 앞머리이거나 버블이 하나면 나눌 수 없다.
  assert.equal(nameHeadCount(["안녕 지은!"], "지은"), 0);
  assert.equal(nameHeadCount(["안녕 지은!", "또 지은!"], "지은"), 0);

  // 이름 판정은 isNameBearingText와 **같은 규칙**을 쓴다 — 1자 이름은 오탐이 커서 대상이 아니다.
  assert.equal(nameHeadCount(["안녕 은!", "여긴 숲이야."], "은"), 0, "1자 이름까지 잡으면 전 문장이 이름 종속이 된다");
  assert.equal(nameHeadCount(Q1, undefined), 0, "이름이 없으면 가르지 않는다");
});
