import { test } from "node:test";
import assert from "node:assert/strict";
import { foregroundRange, backgroundRange, isTextLocked, toPriorPages, padWithLockedPlaceholders, mergePagesByNumber, sceneFromBeat, authoredPagesInRange, canMarkCompleted, needsTextSelfHeal, isSummaryUsable, paidBookIsEmpty, canRestoreFromSession, paidDeliveryBase } from './previewAsync.ts';

// 미리보기 async 2+18 split: 포그라운드=무료 미리보기 N장, 백그라운드=나머지.
test("foregroundRange = 1..freePreviewPages", () => {
  assert.deepEqual(foregroundRange(2), { start: 1, end: 2 });
});

test("backgroundRange = (freePreviewPages+1)..total", () => {
  assert.deepEqual(backgroundRange(2, 20), { start: 3, end: 20 });
});

test("isTextLocked: pages beyond free preview are locked until paid", () => {
  assert.equal(isTextLocked(2, 2, false), false); // free page, unpaid
  assert.equal(isTextLocked(3, 2, false), true); // beyond free, unpaid → locked
  assert.equal(isTextLocked(3, 2, true), false); // beyond free, PAID → unlocked
  assert.equal(isTextLocked(1, 2, false), false); // cover-ish free page
});

test("toPriorPages maps to {pageNumber, storyText} the edge fn expects", () => {
  const rows = [
    { number: 1, content: "첫 장." },
    { number: 2, content: "둘째 장." },
  ];
  assert.deepEqual(toPriorPages(rows), [
    { pageNumber: 1, storyText: "첫 장." },
    { pageNumber: 2, storyText: "둘째 장." },
  ]);
});

// freeze 방어: 백그라운드 실패로 2장만 있어도 결제 후크(잠금 페이지)가 항상 렌더되도록 total 길이로 패딩.
test("padWithLockedPlaceholders: 빠진 페이지를 빈 잠금행으로 채워 total 길이 배열", () => {
  const partial = [
    { number: 1, content: "첫 장." },
    { number: 2, content: "둘째 장." },
  ];
  const padded = padWithLockedPlaceholders(partial, 20);
  assert.equal(padded.length, 20);
  assert.deepEqual(padded[0], { number: 1, content: "첫 장." }); // 실제 페이지 보존
  assert.deepEqual(padded[2], { number: 3, content: "" }); // 빠진 3장 = 빈 잠금 플레이스홀더
  assert.equal(padded[19].number, 20);
});

test("padWithLockedPlaceholders: 이미 완성된 20장은 그대로(플레이스홀더 0)", () => {
  const full = Array.from({ length: 20 }, (_, i) => ({ number: i + 1, content: `p${i + 1}` }));
  const padded = padWithLockedPlaceholders(full, 20);
  assert.equal(padded.length, 20);
  assert.ok(padded.every((p) => p.content !== "")); // 빈 플레이스홀더 없음
});

test("mergePagesByNumber: 포그라운드+백그라운드를 번호 오름차순 dedup 병합", () => {
  const fg = [{ number: 1, content: "a" }, { number: 2, content: "b" }];
  const bg = [{ number: 3, content: "c" }, { number: 2, content: "b2" }]; // 2 중복
  const merged = mergePagesByNumber(fg, bg);
  assert.deepEqual(merged.map((p) => p.number), [1, 2, 3]); // 오름차순
  assert.equal(merged.find((p) => p.number === 2)?.content, "b2"); // 뒤(bg) 우선
});

/**
 * 🔒 회귀 가드 — 백그라운드 텍스트 병합이 포그라운드의 **라이브 이미지 상태**(isGeneratingImage·
 * imageUrl)를 보존해야 한다. deliverPaidText(구 runBackgroundText)가 이 병합을 **라이브 state(prev)를 base**로
 * 부르는 이유다(PreviewStory.tsx). base를 stale 스냅샷으로 두면 생성 중 페이지의
 * isGeneratingImage:true가 지워져 로더 대신 "다시 그리기"가 뜬다(2026-07-20 실사고, = S2 원인).
 * ⚠️ 이 가드는 "라이브를 base로 준다"는 전제 하의 병합 결과만 검증한다 — 컴포넌트가 실제로
 *    라이브를 넘기는지는 이 레포의 test 인프라(RTL 부재)로는 못 잡으니, 소비처 주석으로 방어.
 */
test("mergePagesByNumber: 라이브 포그라운드(생성중/완성) 상태를 백그라운드 병합이 보존", () => {
  const liveFg = [
    { number: 1, content: "p1", imageUrl: "https://x/1.png", isGeneratingImage: false },
    { number: 2, content: "p2", isGeneratingImage: true }, // 생성 중
  ];
  const bg = [
    { number: 3, content: "p3", isGeneratingImage: false },
    { number: 4, content: "p4", isGeneratingImage: false },
  ];
  const merged = mergePagesByNumber(liveFg, bg);
  const p1 = merged.find((p) => p.number === 1) as { imageUrl?: string };
  const p2 = merged.find((p) => p.number === 2) as { isGeneratingImage?: boolean };
  assert.equal(p1.imageUrl, "https://x/1.png", "완성된 포그라운드 imageUrl이 지워짐");
  assert.equal(p2.isGeneratingImage, true, "생성 중 포그라운드 플래그가 지워짐 → '다시 그리기' 오표시");
  assert.deepEqual(merged.map((p) => p.number), [1, 2, 3, 4]);
});

test("sceneFromBeat: 괄호 연출지시 제거", () => {
  assert.equal(
    sceneFromBeat("별이가 커다란 풍선을 꺼냈어요! (위기를 넘긴 뒤 \"휴, 다행이야\")"),
    "별이가 커다란 풍선을 꺼냈어요!",
  );
});

test("sceneFromBeat: 메타라벨 제거", () => {
  assert.equal(
    sceneFromBeat("현관문 소리가 났어요. 첫 번째 위기: 누군가 현관문을 열고 들어옴"),
    "현관문 소리가 났어요.",
  );
});

test("sceneFromBeat: 깨끗한 문장은 그대로", () => {
  assert.equal(sceneFromBeat("포근한 거실에 아침 햇살이 내려앉았어요."), "포근한 거실에 아침 햇살이 내려앉았어요.");
});

const rows = (pages: Array<{ page: number; storyText?: string; beat?: string }>) => pages;

test("authoredPagesInRange: 범위 전부 저작 → StoryPageRow[]", () => {
  const o = rows([
    { page: 1, storyText: "첫 장이에요.", beat: "무대 (도입)" },
    { page: 2, storyText: "둘째 장이에요.", beat: "놀이" },
    { page: 3, storyText: "셋째 장이에요.", beat: "발견" },
  ]);
  const got = authoredPagesInRange(o, { start: 1, end: 2 });
  assert.equal(got?.length, 2);
  assert.deepEqual(got?.[0], { number: 1, content: "첫 장이에요.", imagePrompt: "무대", sceneSpec: undefined, imageUrl: undefined, isGeneratingImage: false });
});

test("authoredPagesInRange: 범위 중 하나라도 미저작 → null", () => {
  const o = rows([
    { page: 1, storyText: "첫 장이에요." },
    { page: 2, storyText: "" },       // 빈 문자열 = 미저작
    { page: 3 },                       // storyText 없음
  ]);
  assert.equal(authoredPagesInRange(o, { start: 1, end: 2 }), null);
  assert.equal(authoredPagesInRange(o, { start: 2, end: 3 }), null);
});

test("authoredPagesInRange: sceneSpec 패스스루", () => {
  const outline = Array.from({ length: 3 }, (_, i) => ({
    page: i + 1, beat: `b${i + 1}`, storyText: `t${i + 1}`,
    sceneSpec: { version: 1, cast: [{ ref: "hero", name: "별이", expression: "peaceful" }], action: `a${i + 1}`, crowd: "none", emotion: "peaceful" },
  }));
  const rows = authoredPagesInRange(outline as never, { start: 1, end: 3 })!;
  assert.equal((rows[0] as { sceneSpec?: { action: string } }).sceneSpec?.action, "a1");
});


// ── 미완 책 완성확정 차단 (감사 P0-6) ──

test('🔴 전량 미만이면 완성표시를 찍지 않는다 — 4페이지 책 영구확정 방지', () => {
  assert.equal(canMarkCompleted(4, 20), false, '결제 후 복구 실패분(4장)이 완성책이 된다');
  assert.equal(canMarkCompleted(19, 20), false, '한 장이라도 비면 미완이다');
  assert.equal(canMarkCompleted(0, 20), false);
});

test('전량이면 완성표시 — 초과분도 허용(방어적)', () => {
  assert.equal(canMarkCompleted(20, 20), true);
  assert.equal(canMarkCompleted(21, 20), true);
});

test('expectedTotal이 0/음수면 완성표시 금지 — 상수 오염 시 오확정 방지', () => {
  assert.equal(canMarkCompleted(5, 0), false);
  assert.equal(canMarkCompleted(5, -1), false);
});

test('텍스트 self-heal 조건: 결제됨 + 일부만 있음', () => {
  assert.equal(needsTextSelfHeal(4, 20, 'paid'), true);
  assert.equal(needsTextSelfHeal(20, 20, 'paid'), false, '전량이면 고칠 게 없다');
  assert.equal(needsTextSelfHeal(4, 20, 'unpaid'), false, '미결제는 무료 미리보기라 정상 상태');
  assert.equal(needsTextSelfHeal(4, 20, null), false);
  assert.equal(needsTextSelfHeal(0, 20, 'paid'), false, '0장은 로드 실패지 부분완성이 아니다');
});


// ── 요약 응답 사용가능 판정 (파이프라인 감사 F7) ──

test('🔴 outline20이 비면 200이라도 사용 불가 — 저작본 경로가 통째로 우회된다', () => {
  assert.equal(isSummaryUsable({ outline20: [] }), false, '빈 배열 = 저작본 무력화');
  assert.equal(isSummaryUsable({ summary: '있음', titleSuggestions: ['a'] }), false, 'outline20 자체가 없음');
  assert.equal(isSummaryUsable({ outline20: null }), false);
});

test('outline20이 채워졌으면 사용 가능', () => {
  assert.equal(isSummaryUsable({ outline20: [{ page: 1 }] }), true);
});

test('비정상 입력에도 throw하지 않고 false — 실패 경로에서 호출되므로 안전해야 한다', () => {
  for (const bad of [null, undefined, 'string', 42, [], { outline20: 'not-array' }]) {
    assert.equal(isSummaryUsable(bad), false, `입력 ${JSON.stringify(bad)}`);
  }
});

test("[결제복구] 결제했는데 0페이지면 복구 화면 — '완성됐어요' 거짓말 차단", () => {
  assert.equal(paidBookIsEmpty(0, true), true, "실결제 복귀 시 DB가 비면 이 상태가 된다");
  assert.equal(paidBookIsEmpty(20, true), false);
  assert.equal(paidBookIsEmpty(2, true), false, "부분 복구는 self-heal 몫이지 복구 화면이 아니다");
});

test("[결제복구] 미결제는 이 판정에 걸리지 않는다 — 무료 구간은 원래 페이지가 있다", () => {
  assert.equal(paidBookIsEmpty(0, false), false);
});

test("[결제복구] needsTextSelfHeal은 0페이지를 못 잡는다 — 그래서 별도 판정이 필요했다", () => {
  assert.equal(needsTextSelfHeal(0, 20, "paid"), false, "이 구멍이 빈 책 착지의 원인이었다");
  assert.equal(paidBookIsEmpty(0, true), true, "새 판정이 그 구멍을 덮는다");
});

test("[결제복구] 세션 사본은 같은 책일 때만 쓴다 — 틀린 책 복원 차단", () => {
  assert.equal(canRestoreFromSession("story-a", "story-a"), true);
  assert.equal(canRestoreFromSession("story-a", "story-b"), false, "A 사본을 B에 쓰면 안 된다");
});

test("[결제복구] 표식 없는 구버전 사본은 거부 — 틀린 책보다 빈 책이 낫다", () => {
  assert.equal(canRestoreFromSession(undefined, "story-a"), false);
  assert.equal(canRestoreFromSession(null, "story-a"), false);
  assert.equal(canRestoreFromSession("story-a", undefined), false);
});

// [결제배달 2026-10-08 · 실사고 be81eae5] storyGenRequestBase는 탭 전역 — 방금 만든 B책의 base로
// 책장에서 연 A책의 뒷이야기를 받아 A책에 저장했다(로라 책 4~10쪽이 동섭 책으로 덮였다).
test("[결제배달] 다른 책의 base는 버리고 지금 책 id만 보낸다 — 서버가 row에서 재료를 채운다", () => {
  const base = { storyId: "story-b", theme: "family", outline20: [{ page: 4, storyText: "B책" }] };
  assert.deepEqual(paidDeliveryBase(base, "story-a"), { storyId: "story-a" });
});

test("[결제배달] 같은 책의 base는 그대로 쓴다(결제 직후 정상 경로)", () => {
  const base = { storyId: "story-a", theme: "family" };
  assert.equal(paidDeliveryBase(base, "story-a"), base);
});

test("[결제배달] 표식 없는 base는 어느 책 것인지 모른다 — 버린다", () => {
  assert.deepEqual(paidDeliveryBase({ theme: "family" }, "story-a"), { storyId: "story-a" });
});

test("[결제배달] 지금 책 id를 모르면 대조할 수 없다 — 종전대로 base를 쓴다", () => {
  const base = { storyId: "story-b" };
  assert.equal(paidDeliveryBase(base, null), base);
});
