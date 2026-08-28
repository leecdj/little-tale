import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [안 C 2026-08-04] 이어하기 = **미답변 턴 서버 재생** 배선 잠금.
 *
 * ## 지키는 것
 * ① 복원이 `resolveReplayPlan`을 거친다 — 안 거치면 스냅샷 복원으로 되돌아가고,
 *    카드 없는 구기록은 다시 폴백(그림 없는 카드), 질문 대기 중 저장분은 다시 카드 0장이 된다.
 * ② 오퍼 경계 상수를 **넘겨준다** — 안 넘기면 재생이 미리보기 오퍼를 건너뛰어
 *    결제 전 유일한 전환 후크가 사라진다.
 * ③ 재생 실패는 `restoreSavedCards`로 강등한다 — 재생이 새 단일 장애점이 되면 안 된다.
 * ④ companion OFF에서는 재생하지 않는다 — 결정론 전제가 companion 경로에만 있어서,
 *    OFF에서 재생하면 아이가 보던 질문이 LLM이 새로 쓴 다른 문장으로 바뀐다.
 * ⑤ 재생 요청 입력은 **복원본**에서 읽는다 — 컴포넌트 state는 방금 setState라 아직 낡았고,
 *    시드가 어긋나면 배경·목표쌍이 바뀐다(ADR-0020과 같은 사고).
 *
 * ## 왜 소스 검사인가
 * 복원 경로는 라우터 state + fetch + 10여 개 ref가 얽혀 node 유닛 그물 밖이다
 * (`deadChatEscapeWiring.test.ts`와 같은 사정). 순수 판정은 `storyResume.test.ts`가 덮고,
 * 여기서는 그 판정이 실제로 **연결돼 있는지**만 잠근다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));

test("🔴 [턴 재생] 복원이 resolveReplayPlan을 거친다", () => {
  assert.match(
    studio,
    /resolveReplayPlan\(/,
    "복원이 재생 계획을 세우지 않는다 — 구기록은 폴백 카드, 질문 대기 저장분은 카드 0장으로 되돌아간다",
  );
  assert.match(
    studio,
    /void replayPendingTurn\(resume, replay\)/,
    "계획만 세우고 재생을 실행하지 않는다",
  );
});

test("🔴 [ADR-0045] 재생 계획은 **카드 존재**로 판정한다 — 번호 경계를 다시 넘기지 않는다", () => {
  const call = studio.match(/resolveReplayPlan\([\s\S]{0,240}?\)/)?.[0] ?? "";
  assert.ok(call.length > 0, "resolveReplayPlan 호출을 찾지 못했다");
  // 리빌은 자리가 고정이 아니다(Q1 뒤 또는 Q2 뒤) — 번호로 경계를 잡으면 한쪽이 틀린다.
  //   판정은 `hasUnconsumedCharacterReveal`(카드 존재) 하나이고, 그건 순수 함수 쪽 테스트가 본다.
  assert.equal(
    /AFTER_QUESTION/.test(call),
    false,
    "번호 경계를 다시 넘긴다 — 자리가 고정이 아니라 그 인자는 항상 한쪽을 틀리게 만든다",
  );
});

test("🔴 [강등] 재생 실패는 스냅샷 복원으로 떨어진다", () => {
  const fn = studio.match(/const replayPendingTurn[\s\S]*?\n  };/)?.[0] ?? "";
  assert.ok(fn.length > 0, "replayPendingTurn을 찾지 못했다");
  assert.ok(
    /catch[\s\S]*?restoreSavedCards\(resume\)/.test(fn),
    "재생 실패 시 강등 경로가 없다 — 네트워크 실패가 곧 죽은 화면이 된다",
  );
});

test("🔴 [OFF 보존] companion OFF면 재생하지 않는다", () => {
  assert.match(
    studio,
    /isCompanionChatEnabled\(\)\s*\?\s*resolveReplayPlan\(/,
    "OFF 경로에도 재생이 돈다 — 결정론이 아니라 LLM이 질문을 새로 써서 아이가 보던 문장이 바뀐다",
  );
});

test("🔴 [시드 정합] 재생 요청 입력을 복원본에서 읽는다 (컴포넌트 state 금지)", () => {
  const fn = studio.match(/const replayPendingTurn[\s\S]*?\n  };/)?.[0] ?? "";
  assert.ok(
    fn.includes("previousAnswers: qa"),
    "답변을 복원본에서 안 읽는다 — state는 방금 setState라 낡았다",
  );
  assert.ok(
    /variationSeed:\s*\n?\s*typeof resume\.variationSeed/.test(fn),
    "시드를 복원본에서 안 읽는다 — 틀린 시드로 재생하면 아이가 보던 배경·목표쌍이 바뀐다",
  );
});

test("🔴 [테마 fail-closed] 테마를 모르면 재생하지 않는다 (기본값 밀어넣기 금지)", () => {
  const fn = studio.match(/const replayPendingTurn[\s\S]*?\n  };/)?.[0] ?? "";
  assert.ok(
    /const replayTheme = resume\.storyTheme \|\| storyTheme;/.test(fn),
    "테마 해석이 없다",
  );
  assert.ok(
    /if \(!replayTheme\) \{ restoreSavedCards\(resume\); return; \}/.test(fn),
    "테마 미상일 때 재생을 막지 않는다 — 다른 테마의 턴이 렌더돼 아이가 만들던 세계가 바뀐다",
  );
  assert.ok(
    !/storyTheme:.*"adventure"/.test(fn),
    "요청에 테마 기본값을 밀어 넣는다 — fail-closed가 무력화된다",
  );
});
