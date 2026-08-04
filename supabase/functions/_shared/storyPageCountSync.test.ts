/**
 * 페이지 수 이원화 가드 — 서버 판정 기준(_shared/storyPageCount.ts)과 프런트 상수
 * (src/lib/storyConstants.ts)가 어긋나면 공유 발급이 "완성인데 미완성"으로 거부되거나
 * 그 반대가 된다. 두 파일을 소스로 읽어 숫자가 같음을 강제한다(pricingSync와 같은 방식).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));

test("[F9] 서버 페이지 수 == 프런트 STORYBOOK_PAGE_COUNT", () => {
  const server = readFileSync(join(here, "storyPageCount.ts"), "utf8");
  const client = readFileSync(join(here, "../../../src/lib/storyConstants.ts"), "utf8");

  const serverCount = server.match(/STORYBOOK_PAGE_COUNT\s*=\s*(\d+)/)?.[1];
  const clientCount = client.match(/export const STORYBOOK_PAGE_COUNT\s*=\s*(\d+)/)?.[1];

  assert.ok(serverCount, "storyPageCount.ts 파싱 실패 — 정규식/파일 확인");
  assert.ok(clientCount, "storyConstants.ts 파싱 실패 — 정규식/파일 확인");
  assert.equal(
    serverCount,
    clientCount,
    `페이지 수 불일치: 서버 ${serverCount} vs 프런트 ${clientCount} — 같은 커밋에서 함께 바꿀 것`,
  );
});

/**
 * 무료 미리보기 장수 이원화 가드 — 2026-08-04 15장 전환에서 **실제로 어긋났다.**
 *
 * 프런트를 4 → 3으로 내렸는데 서버(paymentGate.ts)가 4로 남아, 화면은 3장만 보여주면서
 * 서버는 4장째까지 무검증으로 내주는 상태가 됐다. 페이지 수(STORYBOOK_PAGE_COUNT)에는
 * 이 가드가 있었지만 무료 장수에는 없어서 typecheck·테스트 어디에도 안 걸렸다.
 *
 * 배포 순서 주의는 paymentGate.ts 주석에 있다 — 이 테스트는 "같은 값인가"만 본다.
 */
test("[15장 전환] 서버 무료 장수 == 프런트 FREE_PREVIEW_PAGES", () => {
  const server = readFileSync(join(here, "paymentGate.ts"), "utf8");
  const client = readFileSync(join(here, "../../../src/lib/storyConstants.ts"), "utf8");

  const serverFree = server.match(/export const FREE_PREVIEW_PAGES\s*=\s*(\d+)/)?.[1];
  const clientFree = client.match(/export const FREE_PREVIEW_PAGES\s*=\s*(\d+)/)?.[1];

  assert.ok(serverFree, "paymentGate.ts 파싱 실패 — 정규식/파일 확인");
  assert.ok(clientFree, "storyConstants.ts 파싱 실패 — 정규식/파일 확인");
  assert.equal(
    serverFree,
    clientFree,
    `무료 장수 불일치: 서버 ${serverFree} vs 프런트 ${clientFree} — 서버가 더 크면 유료 페이지가 공짜로 샌다`,
  );
});
