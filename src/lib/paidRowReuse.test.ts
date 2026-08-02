/**
 * paidRowReuse.test.ts — "결제한 책 row를 새 이야기가 재사용하지 않는다" 불변식 가드.
 *
 * 왜 소스 문자열 검사인가: `storyPersistence.ts`는 supabase 클라이언트에 직접 의존해
 * node 유닛테스트 그물 밖이다(주입 지점 없음). 이 리포의 다른 배선 불변식과 같은 방식으로
 * 지킨다(`clientFunnelWiring.test.ts`·`securitySurface.test.ts`).
 *
 * 지키는 계약 2개 — **둘은 반대 방향이고, 둘 다 필요하다**:
 * 1. `createInProgressStory`는 기존 row를 **아예 조회하지 않는다**(항상 새로 만든다).
 *    [2026-08-02 강화] 옛 계약은 "재사용 쿼리를 `payment_status='unpaid'`로 걸러라"였다.
 *    그 필터는 재사용의 최악 사례(결제된 책 덮어쓰기 → 409로 두 번째 책 무료)만 잘라냈을 뿐,
 *    "빈 진행중 책이 두 권"이라는 정상 상황에서는 여전히 한쪽을 덮었다(감사 P0-2 본체).
 *    재사용이 없으면 그 위험은 필터가 아니라 **구조로** 불가능하다.
 * 2. `loadInProgress`는 `payment_status` 필터를 **걸면 안 된다**. 소비자가 결제 상태 복원이라
 *    (`payment_status==='paid'` → hasPaid) paid row를 찾아야 한다. 여기에 필터를 넣으면
 *    탭을 닫았다 온 결제 유저에게 페이월이 다시 뜬다.
 *
 * 계약 2가 있는 이유: 1을 고치는 사람이 "같은 버그가 아래에도 있네" 하고 loadInProgress까지
 * 고치기 쉽다. 그게 회귀다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "storyPersistence.ts"),
  "utf8",
);

/** 주석을 걷어낸 코드만 — 설명문의 단어가 가드를 통과시키지 않도록. */
function codeOnly(s: string): string {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

/** 함수 선언부터 다음 top-level `export ` 직전까지를 잘라낸다. */
function fnBody(name: string): string {
  const code = codeOnly(src);
  const start = code.indexOf(`export async function ${name}`);
  assert.ok(start >= 0, `${name}을 찾지 못했다 — 함수명이 바뀌었으면 이 테스트를 갱신하라`);
  const rest = code.slice(start + 1);
  const end = rest.indexOf("\nexport ");
  return end >= 0 ? rest.slice(0, end) : rest;
}

/**
 * 🔴 [2026-08-02] 재사용 자체를 없앴다 — 아래 두 테스트가 그 계약을 잠근다.
 *
 * 옛 테스트 2건은 "재사용 쿼리에 `payment_status='unpaid'` 필터가 있을 것"과
 * "`pages === 0`일 때만 재사용할 것"을 요구했다. 둘 다 **재사용의 최악 사례만** 잘라냈고,
 * "빈 진행중 책이 두 권"이라는 정상 상황에서는 여전히 한쪽을 덮었다(감사 P0-2 본체).
 * 재사용이 사라지면 그 위험들은 필터가 아니라 **구조로** 불가능해진다 — 검사 대상을
 * "필터의 존재"에서 "재사용 조회의 부재"로 올린 것이므로 **강화**다.
 */
test("새 이야기는 기존 row를 조회하지 않는다 — 덮어쓰기가 구조적으로 불가능", () => {
  const body = fnBody("createInProgressStory");
  assert.doesNotMatch(
    body,
    /\.eq\(\s*['"]status['"]\s*,\s*['"]in-progress['"]\s*\)/,
    "기존 in-progress row를 조회한다 — 재사용이 되살아났다. A를 만들다 나간 뒤 B를 시작하면 " +
      "B가 A의 row를 덮어쓰고(감사 P0-2), 두 로컬 기록이 한 row를 가리켜 " +
      "한쪽 삭제 시 다른 쪽이 소멸한다(ADR-0012 §2)",
  );
  assert.doesNotMatch(
    body,
    /maybeSingle\(\)/,
    "단건 조회가 남아 있다 — 재사용 경로의 흔적",
  );
});

test("새 이야기는 항상 insert한다 — 조회도 insert도 없으면 저장이 죽는다", () => {
  const body = fnBody("createInProgressStory");
  assert.match(body, /\.insert\(/, "insert가 사라졌다 — 새 이야기가 DB에 만들어지지 않는다");
});

test("loadInProgress는 결제된 row를 계속 찾을 수 있어야 한다 (반대 방향 가드)", () => {
  const body = fnBody("loadInProgress");
  assert.doesNotMatch(
    body,
    /\.eq\(\s*['"]payment_status['"]/,
    "loadInProgress에 payment_status 필터가 들어갔다 — 이 함수의 소비자는 결제 상태 복원이라 " +
      "(payment_status==='paid' → hasPaid) paid row를 찾아야 한다. 탭을 닫았다 온 결제 유저에게 " +
      "페이월이 다시 뜬다",
  );
});

test("insert 기본값은 여전히 unpaid다 (서버 트리거와 이중)", () => {
  const body = fnBody("createInProgressStory");
  assert.match(body, /payment_status:\s*['"]unpaid['"]/, "신규 row의 payment_status 기본값이 사라졌다");
});
