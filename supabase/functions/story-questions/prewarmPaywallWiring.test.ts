/**
 * prewarmPaywallWiring.test.ts — [Q3 페이월 Fix round 1, Finding 1] prewarm도 콘텐츠
 * 경로라는 사실을 지킨다.
 *
 * ## 왜 있나 (독립 검수자 지적)
 * `nextTurnPrewarmCandidates`는 다음 턴(q=nextQ)의 버블 **원문**을 렌더해 이번(현재
 * 질문) 응답에 실어 보낸다 — 이건 메타데이터가 아니라 콘텐츠 배달이다. 본문 게이트
 * (`isPaidGatedQuestion(currentQuestionNumber, ...)`)는 **현재** 질문만 본다. nextQ가
 * 유료 구간(>=4)인데 그 원문을 미리 구워 내려보내면, 결제 없이 유료 턴이 새는 경로가 된다.
 *
 * 오늘은 이름 종속 문항이 Q1뿐이라(`turnPrewarm.test.ts`의 "실측 잠금" 테스트) nextQ>=4에서
 * 후보가 항상 비어 **우연히** 무해하다 — 저작이 바뀌어 Q4 버블에 이름 토큰이 들어가는 순간
 * 조용히 새는 경로가 된다. 그래서 이 억제는 우연이 아니라 **선언**이어야 한다
 * (`chatPaywallGate.ts`의 `isPrewarmSuppressed`).
 *
 * ## 왜 소스 검사인가
 * edge 본체(index.ts)는 `https://deno.land/...` · `https://esm.sh/...` URL import와
 * `Deno.env`를 쓰기 때문에 node 유닛테스트 그물 밖이다(index.order.test.ts·
 * coverHelpeeWiring.test.ts와 같은 사정). `isPrewarmSuppressed` 자체의 참/거짓 계약은
 * chatPaywallGate.test.ts가 이미 잠근다 — 여기서 잠그는 건 **그 함수가 실제로 이 호출부에
 * 배선돼 있는가**(오펀 방지)와 **prewarm 계산이 그 결과를 실제로 소비하는가**다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "index.ts"), "utf8");

const nextQDeclIdx = src.indexOf("const nextQ = currentQuestionNumber + 1;");
const suppressCallIdx = src.indexOf("isPrewarmSuppressed(nextQ,");
const prewarmComputeIdx = src.indexOf("const prewarmTurns =");
const prewarmCallIdx = src.indexOf("nextTurnPrewarmCandidates(");

test("[Q3 페이월] isPrewarmSuppressed가 story-questions에서 import된다", () => {
  assert.match(
    src,
    /import\s*\{[^}]*isPrewarmSuppressed[^}]*\}\s*from\s*["']\.\.\/_shared\/chatPaywallGate\.ts["']/,
    "isPrewarmSuppressed import가 없다 — chatPaywallGate.ts에 함수만 있고 아무도 안 쓰면 오펀이다",
  );
});

test("[Q3 페이월] nextQ 선언 → 억제 판정 → prewarm 계산 → 실제 렌더 호출 순서가 지켜진다", () => {
  assert.ok(nextQDeclIdx >= 0, "nextQ 선언을 찾지 못함 — 리네이밍 시 이 테스트도 갱신");
  assert.ok(
    suppressCallIdx >= 0,
    "isPrewarmSuppressed(nextQ, ...) 호출이 사라졌다 — prewarm도 콘텐츠 경로다, '최적화'로 지우지 말 것",
  );
  assert.ok(prewarmComputeIdx >= 0, "prewarmTurns 대입식을 찾지 못함");
  assert.ok(prewarmCallIdx >= 0, "nextTurnPrewarmCandidates 호출을 찾지 못함");
  assert.ok(nextQDeclIdx < suppressCallIdx, "nextQ 선언이 억제 판정보다 뒤 — TDZ");
  assert.ok(suppressCallIdx < prewarmComputeIdx, "억제 판정이 prewarmTurns 계산보다 뒤 — 계산 시점에 못 쓴다");
  assert.ok(prewarmComputeIdx < prewarmCallIdx, "prewarmTurns 대입식이 실제 렌더 호출보다 뒤에 있다");
});

test("[Q3 페이월] prewarmTurns 대입식이 억제 판정 결과를 실제로 소비한다", () => {
  const stmt = src.slice(prewarmComputeIdx, prewarmCallIdx);
  assert.match(
    stmt,
    /!nextQSuppressed/,
    "prewarmTurns 조건식이 억제 판정을 안 쓴다 — 계산만 하고 버려지면 억제가 아니다",
  );
});
