import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [회상 제거 2026-08-02] Q10 챗의 조각 회상(S9)을 걷어낸 뒤의 계약을 소스에서 지킨다.
 *
 * 왜 걷어냈나 — 실측이 전제를 뒤집었다: 요약·제목은 결정론 저작으로 프로덕션 0.8~1.6초
 * 즉답이다(2026-08-02 실측 2회). S9가 채우려던 "~27초 무방비 대기"는 텍스트 생성이
 * 이 콜에 얹혀 있던 시절 이야기고, 지금은 회상 게이트(한 바퀴 7.8초)가 오히려 제목
 * 팝업을 잡아두는 유일한 항이었다. 조각 연출은 미리보기 이미지 대기(조각 극장, PR-2)로
 * 이사한다 — 같은 연출이 챗·책 두 번 나오면 신선함이 죽는다(편집장 결정).
 *
 * ## 지키는 것
 * 제목 다이얼로그는 아이가 챗을 떠나 책으로 가는 **유일한 문**이다. 회상 게이트를
 * 걷어낸 뒤에도 남은 두 게이트(낭독·요약)와 그 안전망은 그대로여야 한다:
 *   ① 낭독+요약 이중 게이트(팝업이 마무리 멘트를 끊지 않게)
 *   ② 낭독 신호 유실 8초 백스톱(TTS 실패에도 여정이 안 멈춤)
 *   ③ 요약 실패 1회 재시도 + 실패 폴백(deterministicTitleSuggestions)
 *
 * ## 왜 소스 검사인가
 * 이 계약은 ref 초깃값·게이트 조건이라 컴포넌트 테스트로 잡으려면 Q10 완주·요약
 * fetch·버블 시퀀서를 전부 세워야 한다 — recallTitleGateWiring.test.ts(삭제됨)와
 * 같은 방침을 반대 방향으로 잇는다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const chatLog = codeOnly(readFileSync(join(srcDir, "components", "studio", "StudioChatLog.tsx"), "utf8"));
const gate = codeOnly(readFileSync(join(srcDir, "lib", "finaleTitleGate.ts"), "utf8"));

test("🔴 [회상 제거] 회상 컴포넌트·라이브러리 파일이 없다 — 반쪽 제거(orphan) 방지", () => {
  assert.equal(
    existsSync(join(srcDir, "components", "studio", "SummaryRecall.tsx")),
    false,
    "SummaryRecall.tsx가 살아 있다 — 소비자 없는 컴포넌트는 지워야 한다(조각 연출은 PR-2 극장으로)",
  );
  assert.equal(
    existsSync(join(srcDir, "lib", "summaryRecall.ts")),
    false,
    "summaryRecall.ts가 살아 있다 — 카드 추출은 PR-2가 미리보기 쪽에 새로 배선한다",
  );
});

test("🔴 [회상 제거] StoryStudio에 회상 게이트 잔재가 없다", () => {
  for (const banned of [
    "finaleRecallDoneRef",
    "recallHoldMsRef",
    "recallFailOpenTimerRef",
    "RECALL_FAIL_OPEN_MARGIN_MS",
    "setFinaleRecallActive",
    "summaryRecallCards",
    "openRecallGate",
  ]) {
    assert.ok(
      !studio.includes(banned),
      `StoryStudio에 ${banned}가 남아 있다 — 죽은 게이트가 제목 팝업을 다시 잡아둘 수 있다`,
    );
  }
});

test("🔴 [남는 안전망] 낭독+요약 이중 게이트는 그대로다", () => {
  assert.match(
    studio,
    /shouldOpenTitleDialog\(\{[\s\S]{0,200}narrationDone: finaleNarrationDoneRef\.current,[\s\S]{0,80}summaryDone: finaleSummaryDoneRef\.current,/,
    "이중 게이트 호출이 사라졌다 — 팝업이 마무리 멘트 낭독을 끊는 2026-07-12 버그로 회귀",
  );
});

test("🔴 [남는 안전망] 낭독 8초 백스톱이 살아 있다", () => {
  assert.match(
    studio,
    /finaleNarrationDoneRef\.current = true;[\s\S]{0,80}maybeOpenTitleDialog\(\);[\s\S]{0,40}\}, 8000\)/,
    "낭독 백스톱이 없다 — TTS 실패 세션에서 제목 팝업이 영영 안 열린다",
  );
});

test("🔴 [남는 안전망] 요약 실패 재시도·폴백이 살아 있다", () => {
  assert.ok(
    (studio.match(/await callSummary\(\)/g) ?? []).length >= 2,
    "요약 1회 재시도가 사라졌다 — outline20 빈 응답이 저작본 경로를 무력화한다(F7)",
  );
  assert.match(studio, /deterministicTitleSuggestions\(/, "요약 실패 폴백 제목이 사라졌다 — 갇힘 방지 경로 훼손");
});

test("🔴 [점 3개 복귀] StudioChatLog는 회상 없이 기존 로딩 표시만 쓴다", () => {
  assert.ok(!chatLog.includes("SummaryRecall"), "StudioChatLog가 아직 회상을 렌더한다");
  assert.match(
    chatLog,
    /shouldShowChatLoadingIndicator\(\{ isLoading, bubbleRevealActive \}\) \?/,
    "TypingIndicator 조건이 바뀌었다 — Q1~Q9 로딩 표시 회귀 위험",
  );
});

test("🔴 [게이트 축소] shouldOpenTitleDialog에 recallDone 항이 없다", () => {
  assert.ok(
    !gate.includes("recallDone"),
    "게이트 predicate에 recallDone이 남아 있다 — 호출부가 없는데 항만 남으면 다음 사람이 다시 배선한다",
  );
});
