import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shouldAskStartGesture } from "./chatStartGate.ts";

/**
 * [축 A-2 · 2026-09-05] **복원 경로도 시작 관문을 받는다.**
 *
 * 편집장 보고: "채팅 Q1이 목소리가 나올 때도 있고 안 나올 때도 있어."
 *
 * 진단: 오디오 언락은 모듈 변수라 전체 페이지 로드로 사라지는데, `StoryStudio`의 첫 질문
 * effect가 복원 두 갈래를 **언락 검사보다 먼저** 처리하고 `return`했다. 그래서 로그인 왕복
 * 복귀(ADR-0053 · 소셜은 전면 리다이렉트)와 새로고침 자동복원은 관문을 한 번도 못 만나고,
 * 언락 없이 턴이 시작돼 글자로만 지나갔다.
 *
 * 여기서 잠그는 것 둘: ① 판정 자체 ② **effect 안에서의 순서**(그 순서가 곧 결함이었다).
 */

test("소리가 날 일이 남았는데 언락이 없으면 관문을 받는다", () => {
  assert.equal(shouldAskStartGesture({ audioUnlocked: false, hasTurnToStart: true }), true);
});

test("언락이 살아 있으면 관문을 띄우지 않는다 — 정상 경로는 추가 마찰 0", () => {
  // 홈 「이야기 시작」 탭에서 언락하고 SPA로 들어온 경우. 관문 도입의 전제다.
  assert.equal(shouldAskStartGesture({ audioUnlocked: true, hasTurnToStart: true }), false);
});

test("시작할 턴이 없으면 언락이 없어도 관문을 띄우지 않는다", () => {
  // 이미 대화가 진행 중인데 뒤늦게 전면 관문이 덮으면 그게 더 나쁘다.
  assert.equal(shouldAskStartGesture({ audioUnlocked: false, hasTurnToStart: false }), false);
});

/* ── 배선: 순서가 곧 계약이다 ─────────────────────────────────────────── */

const SRC = readFileSync("src/pages/StoryStudio.tsx", "utf8");

test("🔴 관문 판정이 복원 두 갈래보다 **앞**이다 — 이 순서가 뒤집혀 있어서 결함이 났다", () => {
  const iGate = SRC.indexOf("shouldAskStartGesture(");
  const iResume = SRC.indexOf("restoreFromSavedStory(resume);");
  const iAuto = SRC.indexOf("restoreFromSavedStory(autoResumeStoryRef.current);");
  assert.ok(iGate > 0, "shouldAskStartGesture를 부르지 않는다 — 관문 판정이 배선되지 않았다");
  assert.ok(iResume > 0 && iAuto > 0, "복원 두 갈래를 못 찾았다 — 리네이밍되면 이 가드를 갱신할 것");
  assert.ok(
    iGate < iResume && iGate < iAuto,
    "관문 판정이 복원보다 뒤에 있다 — 복원 경로가 return으로 빠져나가 관문을 못 만난다. " +
      "그러면 로그인 왕복·새로고침 복귀에서 첫 턴이 무음이 된다(2026-09-05 진단).",
  );
});

test("🔴 판정을 effect 안에서 다시 만들지 않는다 — 순수 함수 하나가 원본이다", () => {
  // `!isAudioUnlocked()`를 직접 조건으로 쓰는 자리가 다시 생기면 순서가 두 곳으로 갈린다.
  const inlined = SRC.match(/if \(!isAudioUnlocked\(\)\)/g) ?? [];
  assert.equal(
    inlined.length,
    0,
    `언락을 직접 조건으로 쓰는 자리가 ${inlined.length}곳 남았다 — 판정은 shouldAskStartGesture 하나여야 한다`,
  );
});

test("🔴 관문이 서면 그 아래 아무것도 시작하지 않는다 — 복원도 첫 질문도", () => {
  // 관문을 띄우고 return하지 않으면 소리 없이 턴이 흘러가 관문이 장식이 된다.
  const iGate = SRC.indexOf("shouldAskStartGesture(");
  const seg = SRC.slice(iGate, iGate + 400);
  assert.match(seg, /setNeedsStartGesture\(true\);\s*\n\s*return;/, "관문을 세우고 return하지 않는다");
});
