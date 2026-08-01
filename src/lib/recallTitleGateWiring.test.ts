import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 회상 게이트가 **여정을 막지 않는지** 소스에서 확인한다.
 *
 * ## 지키는 것 (이 기능의 유일한 치명 실패 모드)
 * 제목 다이얼로그는 아이가 챗을 떠나 책으로 가는 **유일한 문**이다. 회상 게이트가
 * 안 열리면 그 문이 영원히 안 열린다 — 연출 하나 때문에 여정 전체가 죽는다.
 * 그래서 방어를 3겹으로 둔다:
 *   ① `finaleRecallDoneRef` 기본값 = **true** (모르면 열려 있는다)
 *   ② 기다릴 시간이 실제로 있을 때(`recallGateHoldMs !== 0`)만 false로 무장
 *   ③ 신호가 유실돼도 시간이 대신 여는 fail-open 백스톱 타이머
 * 하나라도 사라지면 카드 0장·모션 감소·컴포넌트 미마운트 경로에서 여정이 멈춘다.
 *
 * ## 왜 소스 검사인가
 * 이 계약은 렌더 결과가 아니라 **ref 초깃값과 무장 조건**이라, 컴포넌트 테스트로 잡으려면
 * Q10 완주·요약 fetch·버블 시퀀서를 전부 세워야 한다. `audioStartGateWiring.test.ts`와
 * 같은 방침 — 순수 규칙(`recallGateHoldMs`)은 `summaryRecall.test.ts`가 따로 지킨다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const recall = codeOnly(readFileSync(join(srcDir, "components", "studio", "SummaryRecall.tsx"), "utf8"));
const chatLog = codeOnly(readFileSync(join(srcDir, "components", "studio", "StudioChatLog.tsx"), "utf8"));

test("🔴 [회상 게이트] 기본값이 열림(true)이다 — 모르면 통과시킨다", () => {
  assert.match(
    studio,
    /const finaleRecallDoneRef = useRef\(true\)/,
    "기본값이 false면 회상이 안 뜨는 경로에서 제목 팝업이 영원히 안 열린다",
  );
});

test("🔴 [회상 게이트] 기다릴 시간이 있을 때만 무장한다", () => {
  assert.match(
    studio,
    /finaleRecallDoneRef\.current = recallHoldMsRef\.current === 0/,
    "holdMs와 무관하게 무장하면 카드 0장·모션 감소에서 여정이 막힌다",
  );
  assert.match(studio, /recallHoldMsRef\.current = recallGateHoldMs\(/, "홀드 시간을 순수 함수로 계산하지 않는다");
});

test("🔴 [회상 게이트] fail-open 백스톱이 살아 있다", () => {
  assert.match(
    studio,
    /recallFailOpenTimerRef\.current = setTimeout\(/,
    "백스톱 타이머가 없다 — 회상 신호가 유실되면 제목 팝업이 안 열린다",
  );
  assert.match(
    studio,
    /RECALL_FAIL_OPEN_MARGIN_MS/,
    "백스톱 여유 상수가 없다 — 회상 마운트 지연을 못 흡수한다",
  );
});

test("[회상 게이트] 게이트가 열릴 때 백스톱을 정리한다(중복 발화 방지)", () => {
  assert.match(studio, /clearTimeout\(recallFailOpenTimerRef\.current\)/, "백스톱 정리가 없다");
});

test("🔴 [회상 게이트] 완료 신호 콜백이 안정 참조다(useCallback)", () => {
  assert.match(
    studio,
    /const openRecallGate = useCallback\(/,
    "매 렌더 새 함수면 SummaryRecall의 홀드 타이머 effect가 리셋돼 완료 신호가 무기한 밀린다",
  );
});

test("[회상 게이트] 회상 컴포넌트가 한 바퀴 완료를 1회만 알린다", () => {
  assert.match(recall, /onFirstPassDone\?: \(\) => void/, "완료 신호 prop이 없다");
  assert.match(recall, /passDoneRef\.current/, "1회 발화 가드가 없다 — 리렌더마다 신호가 반복된다");
  assert.match(
    recall,
    /recallGateHoldMs\(\{ cardCount: cards\.length, reduced: !!reduced \}\)/,
    "홀드 시간을 게이트와 같은 순수 함수로 계산하지 않는다 — 두 값이 갈리면 연출이 어긋난다",
  );
});

test("[회상 게이트] StoryStudio가 완료 신호를 실제로 배선했다", () => {
  assert.match(studio, /onRecallFirstPassDone=\{openRecallGate\}/, "신호가 컴포넌트까지 안 내려간다(orphan)");
});

/**
 * 🔴 [2026-08-01 CEO 실사용] 홀드는 **아이가 보는 시간**으로 세야 한다.
 * 풀스크린(조각→책)이 덮고 있는 동안에도 타이머가 돌아서 비트가 "1초 + 3초"로 쪼개졌다.
 * 두 신호가 필요하다 — ref는 풀스크린이 뜨기 전 동기 창까지, state는 닫힐 때 리렌더 보장.
 */
test("🔴 [회상 비트] 풀스크린이 덮는 동안엔 회상을 내린다(타이머가 안 보이는 시간을 세지 않게)", () => {
  assert.match(
    studio,
    /finaleRecallActive && !interstitialOpenRef\.current && interstitialScene === null/,
    "풀스크린 중에도 회상이 살아 있다 — 아이가 못 보는 시간을 한 바퀴로 세게 된다",
  );
});

/**
 * 아래 둘은 **검수에서 실제로 깨진 채 발견된 계약**이다(2026-08-01 reviewer FAIL).
 * 게이트만 걸고 회상의 수명을 요약 fetch에 남겨두면, 요약이 빠를 때 회상이 한 바퀴를 돌기
 * 전에 언마운트돼 완료 신호가 유실되고 fail-open이 빈 화면 ~10초를 만든다 —
 * 고치려던 증상보다 나쁜 화면. 그래서 "누가 회상을 끄는가"가 이 기능의 핵심 계약이다.
 */
test("🔴 [회상 수명] 요약 finally가 게이트를 확인하고서만 회상을 끈다", () => {
  assert.match(
    studio,
    /if \(finaleRecallDoneRef\.current\) setFinaleRecallActive\(false\)/,
    "요약 완료 시 무조건 회상을 끄면, 한 바퀴 돌기 전에 언마운트돼 완료 신호가 유실된다",
  );
});

/**
 * 🔴 **JS 의미론 함정** — `return`도 감싸는 `finally`를 전부 실행한다.
 * Q10 분기는 정상 성공에서도 `return`으로 빠지므로, 바깥 `finally`에 회상 정리를 두면
 * **정상 경로에서도** 실행돼 안쪽 finally의 조건부 가드를 매번 무효화한다
 * (검수 2라운드에서 재발견 — 1라운드 수정이 통째로 무력화돼 있었다).
 * 그래서 "회상을 무조건 끄는 정리"는 예외 경로(`catch`)에만 있어야 한다.
 */
/**
 * `finally { ... }` 몸통을 **중괄호 깊이로** 잘라낸다.
 * ⚠️ 들여쓰기 폭으로 끝을 찾으면 안 된다(검수 3라운드 지적) — 이 파일엔 4·8칸 finally가
 *    섞여 있어 `\n\s{4}\}` 같은 앵커는 안쪽 블록의 끝을 못 찾고 뒤따르는 코드 수천 자를
 *    통째로 삼킨다. 그 상태로도 우연히 통과했었지만, 코드가 재배치되면 조용히 무력화된다.
 */
function finallyBlockBodies(src: string): string[] {
  const bodies: string[] = [];
  const re = /\bfinally\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < src.length && depth > 0) {
      const c = src[i];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      i++;
    }
    if (depth === 0) bodies.push(src.slice(start, i - 1));
  }
  return bodies;
}

test("🔴 [회상 수명] 무조건 소등은 finally가 아니라 catch에 있다", () => {
  const finallyBodies = finallyBlockBodies(studio);
  assert.ok(finallyBodies.length > 0, "finally 블록을 못 찾았다 — 셀렉터가 낡았다");
  // 경계 파싱이 실제로 좁게 잘렸는지 자체 점검 — 하나라도 파일 전체급이면 파서가 깨진 것이다.
  const longest = Math.max(...finallyBodies.map((b) => b.length));
  assert.ok(
    longest < 1500,
    `finally 몸통 최대 ${longest}자 — 경계 파싱이 뒤 코드를 삼켰다(가드가 무력화된다)`,
  );
  for (const body of finallyBodies) {
    const unguardedOff = /(^|\n)\s*setFinaleRecallActive\(false\)/.test(body);
    assert.equal(
      unguardedOff,
      false,
      "finally 안에 조건 없는 setFinaleRecallActive(false)가 있다 — return에도 실행돼 정상 경로의 회상을 죽인다",
    );
    assert.equal(
      /finaleRecallDoneRef\.current = true/.test(body),
      false,
      "finally 안에서 게이트를 강제 개방한다 — 정상 경로의 회상 한 바퀴가 통째로 스킵된다",
    );
  }
});

test("🔴 [회상 수명] 렌더 조건이 isLoading에서 분리돼 있다", () => {
  assert.match(
    chatLog,
    /summaryRecallCards && summaryRecallCards\.length > 0 && !bubbleRevealActive \?/,
    "회상이 다시 shouldShowChatLoadingIndicator(=isLoading) 아래로 들어갔다 — 요약이 끝나는 순간 사라진다",
  );
  // 점 3개는 종전 조건 그대로여야 한다(회귀 0).
  assert.match(
    chatLog,
    /shouldShowChatLoadingIndicator\(\{ isLoading, bubbleRevealActive \}\) \?/,
    "TypingIndicator 조건이 바뀌었다 — Q1~Q9 로딩 표시 회귀 위험",
  );
});
