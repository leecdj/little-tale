import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { chatShellCopy } from "./chatShellCopy.ts";

/**
 * Q1 생성 실패 화면이 **가짜 질문으로 되돌아가지 않는지** 소스에서 확인한다(T4).
 *
 * 왜 소스 검사인가: `audioStartGateWiring.test.ts`와 같은 방침 — 지키려는 계약이
 * StoryStudio(3000줄+) 안의 실패 분기 3곳이고, 컴포넌트 테스트로 그 지점까지 도달시키려면
 * 라우터·세션·초상·TTS·edge 실패를 전부 세워야 한다. 계약이 짧으면 소스가 곧 계약이다.
 *
 * 🔴 지키는 것 2가지:
 * 1. **저작본이 아닌 인사말을 질문 자리에 세우지 않는다.** 예전 폴백
 *    (`안녕! 나는 X야! … 어떤 일이 일어났으면 좋겠니?`)은 질문처럼 생겼지만 저작본이 아니었다.
 * 2. **실패 메시지엔 `block`이 붙는다.** 이어하기 복원(`resolveRestoreChoicePrompt`)은 block 있는
 *    AI 메시지를 질문으로 잡지 않는다 — 이게 "복원이 실패 문구를 질문으로 되살리는" 경로를
 *    구조적으로 막는 유일한 장치다. block을 떼면 조용히 그 버그가 돌아온다.
 *
 * 이 가드가 없으면 폴백이 되살아나도 **아무 테스트도 깨지지 않고**, 아이가 실패한 화면을
 * 이어하기로 다시 열었을 때만 드러난다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const chatLog = codeOnly(readFileSync(join(srcDir, "components", "studio", "StudioChatLog.tsx"), "utf8"));

test("[Q1 실패] 저작본 아닌 가짜 인사말을 질문 자리에 세우지 않는다", () => {
  assert.equal(
    /함께 멋진 모험을 만들어보자/.test(studio),
    false,
    "옛 하드코딩 인사말이 되살아났다 — 저작본이 아니고, block이 없어 이어하기가 질문으로 오인한다",
  );
  assert.equal(
    /어떤 일이 일어났으면 좋겠니/.test(studio),
    false,
    "가짜 질문 문구가 되살아났다 — 실패 문구는 toChildSafeMessage(저작본)를 쓴다",
  );
});

test("🔴 [Q1 실패] 실패 메시지는 block으로 표시해 복원이 질문으로 오인하지 않게 한다", () => {
  const fn = studio.match(/const showFirstQuestionFailure[\s\S]*?\n {4}\};/);
  assert.ok(fn, "showFirstQuestionFailure가 사라졌다 — 실패 화면을 세우는 단일 지점이 필요하다");
  assert.match(fn[0], /block:\s*"retry-notice"/, "실패 메시지에서 block이 빠졌다 — 복원이 질문으로 되살린다");
  assert.match(fn[0], /toChildSafeMessage\(/, "아이 채널 문구가 저작본(toChildSafeMessage)이 아니다");
});

test("[Q1 실패] 실패 분기 전부가 그 단일 지점을 쓴다 (429·402·catch)", () => {
  // 429 · 402 · 바깥 catch = 3곳. (정의는 `= (err…) =>` 형태라 이 패턴에 안 걸린다.)
  const calls = studio.match(/showFirstQuestionFailure\(/g) ?? [];
  assert.ok(calls.length >= 3, `실패 분기 일부가 단일 지점을 우회한다 (발견 ${calls.length}, 기대 ≥3)`);
});

test("🔴 [빈 기록] 수동 저장도 자동저장과 같은 게이트를 통과해야 한다", () => {
  // 나가기 확인·저장 버튼이 게이트 없이 saveProgress를 부르던 것이 죽은 기록의 유입 경로였다.
  // 게이트를 saveProgress **안**에 두었으므로 호출부가 몇 곳이든 새지 않는다.
  assert.match(
    studio,
    /const saveProgress = \(\) => \{[\s\S]{0,400}?hasResumableProgress\(messages, answers\)/,
    "saveProgress에서 빈 기록 게이트가 빠졌다 — Q1 실패 화면이 다시 책장에 저장된다",
  );
});

/**
 * [T5] 실패 화면의 **재시도 어포던스**가 살아 있는지. 이게 없으면 Q1 실패가 다시
 * 막다른 골목이 된다 — 화면엔 선택 카드도 입력창도 없어서 버튼이 유일한 출구다.
 * 브라우저로 실증했지만(스크린샷), 배선이 조용히 끊기는 것은 그 검증이 못 막는다.
 */
test("🔴 [Q1 실패] 아이가 스스로 재시도할 버튼이 배선돼 있다", () => {
  assert.match(studio, /retryAction: "first-question"/, "실패 메시지가 버튼을 요청하지 않는다");
  assert.match(studio, /onRetryFirstQuestion=\{retryFirstQuestion\}/, "StudioChatLog에 재시도 핸들러가 안 넘어간다");
  assert.match(chatLog, /msg\.retryAction === "first-question"/, "채팅 로그가 버튼 분기를 잃었다");
  // [영어 챗 2026-09-01] 문구가 `chatShellCopy`로 옮겨졌다 — **의도는 그대로**다.
  //   ①로그가 그 문구를 부르는가 ②한국어 표에 그 문구가 살아 있는가, 둘 다 본다.
  //   문자열만 보던 옛 검사는 옮기는 순간 «사라졌다»고 오탐했다(이 커밋에서 실제로 그랬다).
  assert.match(chatLog, /\{shell\.retry\}/, "채팅 로그가 재시도 문구를 안 부른다");
  assert.equal(chatShellCopy("ko").retry, "응, 다시!", "한국어 버튼 문구가 바뀌었다");
  assert.ok(chatShellCopy("en").retry.trim().length > 0, "영어 버튼 문구가 비었다");
});

test("[Q1 실패] 자동 재시도는 로딩을 끄지 않는다 — 껐다 켜면 화면이 깜빡인다", () => {
  assert.match(
    studio,
    /if \(!autoRetryScheduled\) setIsLoading\(false\);/,
    "finally가 무조건 로딩을 끈다 — 자동 재시도 중 빈 화면이 보인다",
  );
});

test("[Q1 실패] 자동 재시도 타이머를 언마운트에서 정리한다", () => {
  assert.match(
    studio,
    /firstQuestionRetryTimerRef\.current\) clearTimeout/,
    "대기 중 나가면 죽은 타이머가 setState를 부른다",
  );
});
