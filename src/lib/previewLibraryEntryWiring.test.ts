import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * "책장에서 열었다" 표식이 **producer↔consumer 양쪽에 살아 있는지** 소스에서 확인한다.
 *
 * ## 지키는 것
 * ① 책장의 `/preview/:id` 이동은 **하나도 빠짐없이** FROM_LIBRARY를 실어야 한다.
 *    한 곳이라도 빠지면 그 경로로 연 책에만 "내 책장에서 보기"가 되살아나 —
 *    누르면 방금 떠나온 목록으로 되돌아가는 제자리걸음 CTA가 된다(2026-07-31 CEO 지적).
 * ② PreviewStory가 그 표식을 실제로 **읽어서 버튼을 가려야** 한다. producer만 있고
 *    consumer가 0이면 orphan이다(CLAUDE.md 영향도 분석 규칙).
 *
 * ## 왜 소스 검사인가
 * 계약이 "라우터 state 한 개"라서, 컴포넌트 테스트로 잡으려면 라우터·Supabase·결제 상태를
 * 세운 뒤 완독 카드까지 도달시켜야 한다. `audioStartGateWiring.test.ts`와 같은 방침.
 * 판정 함수 자체(모르는 state는 false)는 `previewEntry.test.ts`가 순수 테스트로 지킨다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const library = codeOnly(readFileSync(join(srcDir, "pages", "MyLibrary.tsx"), "utf8"));
const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("🔴 [진입 표식] 책장의 /preview 이동은 전부 FROM_LIBRARY를 싣는다", () => {
  const all = library.match(/navigate\(`\/preview\/[^`]+`[^)]*\)/g) ?? [];
  assert.ok(all.length >= 2, `책장의 /preview 이동을 못 찾았다(${all.length}건) — 셀렉터가 낡았다`);
  const bare = all.filter((call) => !call.includes("FROM_LIBRARY"));
  assert.deepEqual(bare, [], "표식 없이 여는 경로가 남았다 — 그 책에만 제자리걸음 CTA가 되살아난다");
  assert.match(library, /import \{ FROM_LIBRARY \} from '@\/lib\/previewEntry'/, "표식 상수를 계약 모듈에서 가져오지 않는다");
});

test("[진입 표식] PreviewStory가 표식을 읽어 책장 CTA를 가린다", () => {
  assert.match(
    preview,
    /cameFromLibrary\(useLocation\(\)\.state\)/,
    "라우터 state를 판정 함수에 넘기지 않는다 — 표식이 있어도 읽는 사람이 없다",
  );
  assert.match(
    preview,
    /\{!openedFromLibrary && \(/,
    "책장 CTA가 표식으로 가려지지 않는다",
  );
});

test("🔴 [진입 표식] 결제 복귀 경로에는 표식을 달지 않는다", () => {
  const paymentSuccess = codeOnly(readFileSync(join(srcDir, "pages", "PaymentSuccess.tsx"), "utf8"));
  assert.ok(
    !paymentSuccess.includes("FROM_LIBRARY"),
    "결제 성공 복귀가 책장 표식을 달면, 돈 낸 직후 자기 책을 어디서 찾는지 알려주는 유일한 안내가 사라진다",
  );
});
