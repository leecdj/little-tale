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

/**
 * 🔴 [뒤집힘 2026-10-07] **낭독 게이트와 그 8초 백스톱을 걷었다** — 팝업이 낭독을 안 기다린다.
 *
 * 편집장 「제목 고르는 팝업이 너무 늦게 뜬다 — 책이 완성됐어요 팝업이 닫히면 바로 뜨도록」.
 * 실측: 연출 2.6초 + 낭독 대기 8초 + 재생 8.5초 = **최대 19초**. 그리고 그 낭독은 **늘
 * 무음**이었다(마무리 멘트가 아이 이름을 품어 씨딩 불가 → 매번 콜드 → 상한 초과).
 *
 * 백스톱을 함께 걷을 수 있었던 이유: 그것은 「낭독 신호가 안 오면」을 위한 것이었고,
 * 이제 기다리는 항이 요약 하나인데 **요약은 성공·실패 양쪽에서 켜진다**(아래 폴백 가드).
 *
 * 이제 이 가드가 지키는 것은 **되돌아가지 않는다**는 것 — 낭독 항이 다시 끼면 19초가 돌아온다.
 */
test("🔴 [뒤집힘] 제목 팝업은 낭독을 기다리지 않는다 — 요약 단일 게이트", () => {
  assert.match(
    studio,
    /shouldOpenTitleDialog\(\{[\s\S]{0,160}summaryDone: finaleSummaryDoneRef\.current,/,
    "요약 게이트 호출이 사라졌다 — 팝업을 여는 유일한 문이 없어진다",
  );
  assert.ok(
    !/narrationDone/.test(studio),
    "낭독 게이트가 되살아났다 — 팝업이 최대 19초 늦어지고, 그 낭독은 씨딩 불가라 늘 무음이다",
  );
  assert.ok(
    !/finaleNarrationDoneRef/.test(studio),
    "낭독 ref 가 되살아났다 — 소비처 없이 남으면 orphan, 게이트로 쓰이면 19초 회귀",
  );
  // 게이트 모듈 자체에도 그 항이 없어야 한다(호출부만 지우면 판정이 남는다).
  assert.ok(!/narrationDone/.test(gate), "게이트 모듈에 낭독 항이 남아 있다");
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
