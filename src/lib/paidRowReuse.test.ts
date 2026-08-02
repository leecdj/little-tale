/**
 * paidRowReuse.test.ts — "결제한 책 row를 새 이야기가 재사용하지 않는다" 불변식 가드.
 *
 * 왜 소스 문자열 검사인가: `storyPersistence.ts`는 supabase 클라이언트에 직접 의존해
 * node 유닛테스트 그물 밖이다(주입 지점 없음). 이 리포의 다른 배선 불변식과 같은 방식으로
 * 지킨다(`clientFunnelWiring.test.ts`·`securitySurface.test.ts`).
 *
 * 지키는 계약 2개 — **둘은 반대 방향이고, 둘 다 필요하다**:
 * 1. `getOrCreateInProgressStory`의 재사용 쿼리는 `payment_status='unpaid'`로 **걸러야** 한다.
 *    없으면 새 이야기가 결제한 책을 덮어쓰고, 그 뒤 409 already_paid가 잠금을 풀어
 *    **두 번째 책이 무료**가 된다(감사 §B P0-4).
 * 2. `loadInProgress`는 그 필터를 **걸면 안 된다**. 소비자가 결제 상태 복원이라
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

test("getOrCreateInProgressStory는 결제된 row를 재사용하지 않는다", () => {
  const body = fnBody("getOrCreateInProgressStory");
  assert.match(
    body,
    /\.eq\(\s*['"]payment_status['"]\s*,\s*['"]unpaid['"]\s*\)/,
    "재사용 쿼리에 payment_status='unpaid' 필터가 없다 — 새 이야기가 결제한 책을 덮어쓰고, " +
      "이어서 409 already_paid가 잠금을 풀어 두 번째 책이 무료가 된다(감사 §B P0-4)",
  );
});

test("getOrCreateInProgressStory는 미리보기 도달(pages≥1) row를 재사용하지 않는다 (ADR-0030)", () => {
  const body = fnBody("getOrCreateInProgressStory");
  assert.match(
    body,
    /pagesLengthOf\(/,
    "재사용 채택에 pages 길이 가드가 없다 — 새 이야기가 미리보기까지 간 책의 row를 이어받아 " +
      "제목·캐릭터는 덮고 pages는 남겨, 책장 preview-ready 카드가 '새 제목 + 헌 내용' " +
      "오염 카드가 된다(감사 P0-2 최소 가드 · 검수 2026-08-02 실증)",
  );
  assert.match(
    body,
    /=== 0\)? && |=== 0\) return existing\.id/,
    "pages 가드가 '0일 때만 재사용' 방향이 아니다 — 방향이 뒤집히면 빈 row를 버리고 " +
      "오염 row만 재사용하게 된다",
  );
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
  const body = fnBody("getOrCreateInProgressStory");
  assert.match(body, /payment_status:\s*['"]unpaid['"]/, "신규 row의 payment_status 기본값이 사라졌다");
});
