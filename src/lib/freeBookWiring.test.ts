/**
 * freeBookWiring.test.ts — 무료 권한의 **클라이언트 배선** 가드.
 *
 * `supabase.functions.invoke` 를 타는 코드는 node 그물 밖이라 소스 문자열로 쥔다
 * (`creditBypassWiring`·`chatPaywallRenderWiring` 과 같은 방식). 여기서 지키는 것은 **네 가지**이고
 * 넷 다 「돈이 걸린 분기가 조용히 뒤집히는」 자리다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const lib = readFileSync(join(here, "freeBook.ts"), "utf8");
const hook = readFileSync(join(here, "..", "hooks", "useFreeBookOffer.ts"), "utf8");

test("🔴 [조회] storyId 를 보내지 않는다 — 조회가 발급을 일으키면 새로고침 한 번에 한 권이 사라진다", () => {
  const fn = lib.slice(lib.indexOf("export async function fetchFreeBookOffer"), lib.indexOf("export async function claimFreeBook"));
  assert.match(fn, /invoke\('claim-free-book',\s*\{\s*body:\s*\{\}\s*\}\)/, "조회가 빈 body 로 부르지 않는다");
  /* 🔴 **보내는 것**만 본다. 이 함수는 `storyId` 를 **돌려주는** 것이 일이라(이미 쓴 책이 어느
     것인지), 단어 등장만으로 막으면 정상 코드가 걸린다 — 첫 실행에서 실제로 그랬다. */
  assert.doesNotMatch(
    fn,
    /body:\s*\{[^}]*storyId/,
    "조회의 body 에 storyId 가 실린다 — 서버가 그걸 발급 요청으로 받는다",
  );
});

test("🔴 [실패≠자격없음] 조회 실패는 'unavailable' 이다 — 'eligible: false' 로 접지 않는다", () => {
  const fn = lib.slice(lib.indexOf("export async function fetchFreeBookOffer"), lib.indexOf("export async function claimFreeBook"));
  assert.match(fn, /if \(error\)[\s\S]{0,160}return 'unavailable'/, "조회 실패가 unavailable 로 안 간다");
  assert.match(
    fn,
    /typeof d\.eligible !== 'boolean'[\s\S]{0,60}return 'unavailable'/,
    "응답이 뭉개졌을 때 자격 있음으로 읽을 수 있다 — 명시적 boolean 일 때만 믿어야 한다",
  );
});

test("🔴 [402] 자격 없음을 error 와 구분한다 — 섞이면 「다시 시도」를 권하게 된다", () => {
  const fn = lib.slice(lib.indexOf("export async function claimFreeBook"));
  assert.match(fn, /readInvokeError\(error\)/, "invoke 에러 본문을 읽지 않는다(402 가 500 으로 뭉개진다)");
  assert.match(fn, /status === 402[\s\S]{0,60}'used'/, "402 를 'used' 로 가르지 않는다");
});

test("🔴 [훅] 비로그인·익명은 'unavailable' 이다 — 「자격 없음」이 아니다", () => {
  assert.match(
    hook,
    /* ⚠️ `!user` 가 아니라 `!userId` 다 — 2026-10-15 에 effect 가 `user` **객체** 대신
       id 에 걸리도록 바뀌었다(탭 복귀마다 가격 절이 비는 것을 막으려고). 지키는 것은
       **「비로그인·익명 = unavailable」** 이지 변수 이름이 아니다. */
    /if \(!userId \|\| isAnonymous\)[\s\S]{0,80}setOffer\('unavailable'\)/,
    "비로그인/익명이 unavailable 로 안 간다 — 로그인 전에는 서버가 답할 수 없다",
  );
  assert.match(hook, /if \(authLoading\)[\s\S]{0,60}setOffer\('loading'\)/, "세션 해석 중이 loading 이 아니다");
  assert.doesNotMatch(
    hook,
    /fetchFreeBookOffer\(\)[\s\S]{0,200}catch[\s\S]{0,80}eligible:\s*true/,
    "실패를 자격 있음으로 접는다 — 공짜로 여는 방향의 오류다",
  );
});

test("[훅] 언마운트 뒤 상태를 쓰지 않는다 (alive 가드)", () => {
  assert.match(hook, /let alive = true/, "alive 가드가 없다");
  assert.match(hook, /if \(alive\) setOffer/, "응답을 무조건 쓴다 — 언마운트 뒤 경고가 난다");
});
