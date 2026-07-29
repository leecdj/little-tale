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
