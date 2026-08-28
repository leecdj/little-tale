import test from "node:test";
import assert from "node:assert/strict";
import { characterFromSearch } from "./qaCharacter.ts";

test("같은 출처 절대경로만 통과한다", () => {
  assert.equal(characterFromSearch("?character=/__capture/hero.webp"), "/__capture/hero.webp");
  assert.equal(characterFromSearch("?slot=adventure.2&character=/a/b.png"), "/a/b.png");
});

test("외부 URL은 거부한다 — 공개 라우트에 남의 이미지를 띄우지 않는다", () => {
  assert.equal(characterFromSearch("?character=https://evil.example/x.png"), null);
  assert.equal(characterFromSearch("?character=//evil.example/x.png"), null);
  assert.equal(characterFromSearch("?character=data:image/png;base64,AAAA"), null);
  assert.equal(characterFromSearch("?character=../../etc/passwd"), null);
});

test("없거나 비면 null — 호출부가 기본 주인공을 쓴다", () => {
  assert.equal(characterFromSearch(""), null);
  assert.equal(characterFromSearch("?character="), null);
  assert.equal(characterFromSearch("?character=%20%20"), null);
});

/**
 * 회귀 — reviewer가 찾은 실제 우회(2026-08-29). 프리픽스 검사 셋
 * (`/`로 시작 · `//` 아님 · `..` 없음)을 **전부 통과하는데** 브라우저는 외부 호스트로 읽는다:
 * WHATWG URL이 special scheme에서 경로 선두의 `\`를 `/`로 정규화하기 때문이다.
 *   new URL("/\\evil.example.com/x.png", "https://littletale.co.kr/")
 *     → https://evil.example.com/x.png
 */
test("백슬래시 정규화 우회를 막는다 — 브라우저는 /\\host 를 //host 로 읽는다", () => {
  assert.equal(characterFromSearch("?character=/\\evil.example.com/x.png"), null);
  assert.equal(characterFromSearch("?character=/\\/evil.example.com/x.png"), null);
  assert.equal(characterFromSearch("?character=/\\\\evil.example.com/x.png"), null);
});

test("퍼센트 인코딩된 상위 이동도 막는다 — 정규화 뒤로 판정한다", () => {
  assert.equal(characterFromSearch("?character=/%2e%2e/%2e%2e/etc/passwd"), "/etc/passwd");
});

test("정규화 결과를 돌려준다 — 소비부가 다시 해석할 여지를 없앤다", () => {
  assert.equal(characterFromSearch("?character=/a/./b.png"), "/a/b.png");
  assert.equal(characterFromSearch("?character=/assets/hero.webp?v=2"), "/assets/hero.webp?v=2");
});

/**
 * 회귀 — reviewer 2차 실측(2026-08-29). **백슬래시 없이** 뚫리던 경로다.
 * `/..//evil…`은 1차 리졸브에서 origin이 그대로인데(path-absolute로 들어가 경로 중간의
 * `//`가 authority로 안 읽힌다), dot-segment가 접히며 pathname이 `//evil…`이 된다.
 * 그 반환값을 소비부(`img.src`)가 **다시 파싱하면** protocol-relative로 외부 호스트가 된다.
 * → 왕복 자가검사가 이걸 잡는다.
 */
test("정규화 결과를 다시 파싱해도 외부로 안 나간다 — 이중 파싱 우회", () => {
  assert.equal(characterFromSearch("?character=/..//evil.example.com/x.png"), null);
  assert.equal(characterFromSearch("?character=/./..//evil.example.com/x.png"), null);
  // ⚠️ 반대 케이스 — 슬래시가 **하나**면 같은 출처 경로로 접혀서 안전하다.
  //    reviewer가 이것도 우회로 지목했으나 실측에서 뒤집혔다(2026-08-29):
  //    `/..\evil…` → 1차 pathname `/evil.example.com/x.png` → 2차 파싱도 우리 도메인.
  //    "호스트처럼 생긴 경로"는 위험이 아니다. 위험한 것은 **선두 슬래시 2개**뿐이다.
  assert.equal(characterFromSearch("?character=/..\\evil.example.com/x.png"), "/evil.example.com/x.png");
});
