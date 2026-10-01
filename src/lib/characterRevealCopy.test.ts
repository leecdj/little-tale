import { test } from "node:test";
import assert from "node:assert/strict";
import {
  revealDoneHeadline,
  revealLetterCopy,
  CHARACTER_REVEAL_TEXT,
  CHARACTER_REVEAL_TEXT_EN,
} from "./characterRevealCopy.ts";

/**
 * 「받는 사람이 적혀 있다」 문구 — 편집장 확정 3-다(2026-10-01).
 *
 * 🔴 조사(을/를) 분기가 다섯 갈래인데 가드가 0개였다(검수 지적 2026-10-01). 순수함수라
 *    깨져도 타입은 통과하고 화면에서만 어색해진다 — 「보리을 만나봐!」는 아무 테스트도 안 터뜨린다.
 */

test("받침이 있으면 「을」 — 지안, 하늘, 동동", () => {
  assert.equal(revealDoneHeadline("지안"), "지안을 만나봐!");
  assert.equal(revealDoneHeadline("하늘"), "하늘을 만나봐!");
  assert.equal(revealDoneHeadline("동동"), "동동을 만나봐!");
});

test("받침이 없으면 「를」 — 보리, 루나, 가비", () => {
  assert.equal(revealDoneHeadline("보리"), "보리를 만나봐!");
  assert.equal(revealDoneHeadline("루나"), "루나를 만나봐!");
  assert.equal(revealDoneHeadline("가비"), "가비를 만나봐!");
});

test("이름이 없거나 공백뿐이면 **이름 없는 판**으로 진다 — 「를 만나봐!」를 내지 않는다", () => {
  assert.equal(revealDoneHeadline(undefined), "네 주인공을 만나봐!");
  assert.equal(revealDoneHeadline(""), "네 주인공을 만나봐!");
  assert.equal(revealDoneHeadline("   "), "네 주인공을 만나봐!");
});

test("앞뒤 공백은 떼고 읽는다 — 이름 입력에 공백이 섞여 들어온다", () => {
  assert.equal(revealDoneHeadline("  보리 "), "보리를 만나봐!");
});

/**
 * 🔴 비한글 이름은 **받침을 읽을 수 없다.**
 *    `_shared/koreanJosa.ts` 의 `josa()` 는 같은 입력에서 「을」을 고른다(끝 글자가 한글
 *    음절 범위 밖이라 `(code-0xac00)%28` 이 0이 아니게 되기 때문이고, 의도된 설계가 아니다).
 *    두 코드가 만나는 라이브 경로는 없지만 **값이 다르다는 사실**을 여기 박아 둔다 —
 *    「미러니까 같겠지」로 읽고 한쪽만 고치면 그때 어긋난다.
 */
test("비한글 이름은 「를」로 간다 — 백엔드 josa()와 **다르다**(미러 아님)", () => {
  assert.equal(revealDoneHeadline("Luna"), "Luna를 만나봐!");
  assert.equal(revealDoneHeadline("7"), "7를 만나봐!");
});

test("영어 판은 조사가 없다 — 이름만 넣는다", () => {
  assert.equal(revealDoneHeadline("Bori", "en"), "Meet Bori!");
  assert.equal(revealDoneHeadline(undefined, "en"), "Meet your hero!");
  assert.equal(revealDoneHeadline("보리", "en"), "Meet 보리!");
});

test("봉투 겉면·열린 뒤 문구가 두 언어를 덮는다", () => {
  const ko = revealLetterCopy("ko");
  const en = revealLetterCopy("en");
  assert.equal(ko.addressTo, "작가님께");
  assert.equal(en.addressTo, "Dear Author");
  assert.ok(!/[가-힣]/.test(en.addressLabel + en.addressTo + en.doneCaption), "영어 판에 한글이 남았다");
  // 모르는 언어·없음은 한국어 — 빈 화면보다 낫다(낭독 문구와 같은 규율).
  assert.deepEqual(revealLetterCopy(undefined), ko);
  assert.deepEqual(revealLetterCopy("ja"), ko);
});

test("🔴 낭독 문구는 **이 파일에서 안 건드린다** — 다시 재야 하는 값(2440ms)이 걸려 있다", () => {
  assert.equal(CHARACTER_REVEAL_TEXT, "작가님의 동화 주인공을 만나봐!");
  assert.equal(CHARACTER_REVEAL_TEXT_EN, "Come and meet your story hero!");
});
