import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 부록 진행 저장의 **수명과 뒷정리**를 잠근다 (production 2회차 `PRD-P1-002` · 편집장 A안 2026-08-08).
 *
 * ## 무엇이 바뀌었나
 * 진행 저장이 `sessionStorage` → `localStorage`가 됐다. 아이가 탭을 닫았다 다음 날 열어도
 * 모은 낱말이 남는다 — 부록은 미니게임과 달리 **결제한 책의 일부**라 수집물이 사라지면
 * 게임 리셋과 다른 종류의 기대 위반이 된다.
 *
 * ## 그래서 새로 생긴 의무 (이 테스트가 지키는 것)
 * 세션 저장 시절엔 탭을 닫으면 저절로 사라져 **고아가 생길 수 없었다.** 이제는 지우지
 * 않으면 없는 책의 진행이 기기에 영구히 남는다. 그래서 둘이 한 쌍이다:
 *   ① 저장·복원이 `localStorage`를 쓴다 (수명)
 *   ② 책 삭제 경로가 그 저장본을 지운다 (뒷정리)
 *
 * ②가 조용히 끊겨도 화면은 멀쩡하다 — 그래서 소스 배선을 직접 읽어 잠근다.
 * (`appendixReopenWiring.test.ts`와 같은 방식: 런타임으로는 안 잡히는 배선 소실을 본다.)
 */

const here = dirname(fileURLToPath(import.meta.url));
const read = (p: string) => readFileSync(join(here, p), "utf8");

const bus = read("appendixBus.ts");
const persistence = read("../storyPersistence.ts");

test("① 진행 저장·복원이 localStorage를 쓴다 — 탭을 닫아도 남아야 한다", () => {
  assert.match(bus, /localStorage\.setItem\(SAVE_PREFIX/, "저장이 localStorage여야 한다");
  assert.match(bus, /localStorage\.getItem\(SAVE_PREFIX/, "복원이 localStorage여야 한다");
  // 되돌아가면 "다음 날 열면 처음부터"가 재발한다.
  assert.ok(
    !/sessionStorage\.(setItem|getItem)\(SAVE_PREFIX/.test(bus),
    "sessionStorage로 되돌아가면 안 된다 — 그게 PRD-P1-002가 고친 것이다",
  );
});

test("② 책을 지우면 그 책의 진행 저장본도 지운다 — 안 그러면 기기에 고아가 쌓인다", () => {
  assert.match(
    bus,
    /export function clearAppendixProgressFor/,
    "삭제용 함수가 있어야 한다",
  );
  assert.match(
    bus,
    /localStorage\.removeItem\(SAVE_PREFIX/,
    "그 함수가 실제로 키를 지워야 한다",
  );
  // producer만 있고 consumer가 0이면 그건 고아 정리가 아니라 죽은 코드다.
  assert.match(
    persistence,
    /clearAppendixProgressFor\(/,
    "책 삭제 경로(deleteStoryEverywhere)가 그 함수를 불러야 한다",
  );
});

test("③ 저장 키에 책 id가 들어간다 — 두 번째 책이 첫 책 진행을 물려받지 않게(FLOW-P0-001)", () => {
  // 수명이 길어진 만큼 이 규칙은 선택이 아니라 필수다: 세션과 달리 지우지 않으면 남는다.
  assert.match(bus, /SAVE_PREFIX \+ storyId/, "키가 책 id로 갈려야 한다");
});

test("④ 저장 페이로드에 아이 이름·문장이 들어가지 않는다 — id만 담는다", () => {
  // 최소 수집(개인정보 처리방침과 같은 축). 저장 수명이 길어졌으므로 더 엄격해야 한다.
  const payloadBlock = bus.slice(bus.indexOf("function persist("), bus.indexOf("clearAppendixProgressFor"));
  assert.ok(
    !/childName|authorName|sentence|text:/.test(payloadBlock),
    "저장 페이로드에 이름·문장이 섞이면 안 된다",
  );
  assert.match(payloadBlock, /solvedWordsBySlot/, "담는 것은 진행 셋(id)뿐이다");
});
