/**
 * gameOfferWiring.test.ts — [ADR-0042] 게임 제안 배선 가드(소스 검사).
 * 렌더 테스트가 아니라 소스 가드인 이유 = previewParcelWiring.test.ts와 같다: StoryStudio는
 * 4천 줄 컴포넌트라 렌더로 못 재고, 배선이 빠져도 화면이 멀쩡해 눈으로는 안 보인다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (s: string) =>
  s.split("\n").filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*")).join("\n");
const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const chatLog = codeOnly(readFileSync(join(srcDir, "components", "studio", "StudioChatLog.tsx"), "utf8"));

test("[0042] 포털 잔재가 StoryStudio에 없다 — 카드는 더 이상 문이 아니다", () => {
  for (const gone of ["pendingGameAnswerRef", "portalCard", "setPortalCard", "PORTAL_MS", "PORTAL_POOL_MS", "armGameMusicDelay", "anticipateGame"]) {
    assert.ok(!studio.includes(gone), `${gone}이(가) 남아 있다`);
  }
});

test("[0042] 카드 탭은 게임을 직접 띄우지 않는다 — setGameSlot은 [게임하기] 핸들러 한 곳뿐", () => {
  const opens = [...studio.matchAll(/setGameSlot\(resolveGameSlot\(/g)];
  assert.equal(opens.length, 1, `setGameSlot(resolveGameSlot( 호출이 ${opens.length}곳 — 한 곳(handleGameOfferPlay)이어야 한다`);
  const start = studio.indexOf("const handleGameOfferPlay");
  const end = studio.indexOf("const handleGameOfferDecline");
  assert.ok(start > 0 && end > start, "handleGameOfferPlay / handleGameOfferDecline를 찾지 못했다");
  assert.ok(opens[0].index! > start && opens[0].index! < end, "setGameSlot이 handleGameOfferPlay 밖에 있다");
});

test("[0042] 보류 훅은 편지 보류 다음·Q6 fetch 앞에 있다 — 게임 중 story-questions 0회", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  // [ADR-0045] 편지 보류 훅의 조건이 바뀌었다(Q4 상수 → 리빌 due 판정). 순서 계약은 그대로다.
  const iPreview = fn.indexOf("!hasShownCharacterReveal && revealDue");
  const iGame = fn.indexOf('block: "game-offer"');
  const iFetch = fn.indexOf("functions/v1/story-questions");
  assert.ok(iPreview > 0, "리빌 보류 훅을 찾지 못했다");
  assert.ok(iGame > iPreview, "게임 보류 훅이 리빌 보류보다 앞이다(또는 없다)");
  assert.ok(iFetch > iGame, "게임 보류 훅이 story-questions fetch 뒤에 있다 — Q6가 게임 중에 도착한다");
  const hook = fn.slice(iPreview, iFetch);
  assert.match(hook, /heldQuestionRef\.current = \{ question: nextQuestion, ctx: previousAnswers \}/, "보류 ref를 안 세운다");
  assert.match(hook, /trackFunnel\("game_offered"\)/, "제안 계측이 없다 — 수락률 분모가 비었다");
  // [2026-08-29] 한마디가 슬롯별로 갈리면서 상수 → `gameOfferTextFor(theme, seed)` 호출로 바뀌었다.
  //   시퀀서에 넘기는 것이 이 검사의 목적이므로 **무엇을** 넘기는지가 아니라 넘기는지를 본다.
  // [영어 챗 P5] 세 번째 인자로 **서버가 정한 언어**가 붙었다. 아이가 고른 `storyLanguage`가
  //   아니라 `chatLanguageRef`인 것이 계약이다 — 플래그를 프런트가 모르니 서버 판정을 받아 쓴다.
  //   여기서 `storyLanguage`를 넘기면 플래그 OFF일 때 서버는 한국어, 프런트만 영어가 된다.
  assert.match(
    hook,
    /const offerText = gameOfferTextFor\(storyTheme, variationSeed, chatLanguageRef\.current\)/,
    "슬롯별 한마디를 안 고르거나, 언어를 서버 판정이 아닌 곳에서 가져온다",
  );
  // [Q1 무음 2026-08-29] 세터가 `applySayBubbles`로 바뀌었다 — 버블과 **음성 take 경계**를 항상 같이 세팅한다.
  assert.match(hook, /applySayBubbles\(\[offerText\]\)/, "한마디를 시퀀서에 안 넘긴다 — 낭독도, choicesReady 게이트도 없어진다");
  assert.match(hook.slice(hook.indexOf('block: "game-offer"')), /return;/, "보류 뒤 return이 없다 — Q6 fetch가 이어진다");
});

test("[0042] 결정 3-B: 버튼은 choicesReady(낭독 끝·읽기시간·상한)에만 뜬다", () => {
  assert.match(studio, /gameOfferReady=\{choicesReady\}/, "ChatLog에 choicesReady를 안 넘긴다");
  assert.match(chatLog, /gameOfferReady\s*&&[\s\S]{0,200}<GameOfferButtons/, "버튼 렌더가 gameOfferReady에 묶여 있지 않다");
});

test("[0042] finishGame은 답을 확정하지 않는다 — 답은 탭 때 이미 확정됐다. 하는 일은 셸 닫기 + 보류 배달", () => {
  const fn = studio.slice(studio.indexOf("const finishGame = useCallback"), studio.indexOf("const handleGameOfferPlay"));
  assert.ok(fn.length > 0 && fn.length < 1500, "finishGame 범위를 못 잡았다");
  assert.ok(!fn.includes("handleSendMessage"), "finishGame이 아직 답을 보낸다");
  assert.match(fn, /deliverHeldQuestionRef\.current\?\.\(\)/, "보류된 Q6를 배달하지 않는다 — 게임 뒤 이야기가 멈춘다");
  assert.match(fn, /gameOpenRef\.current = false/, "1회성 가드(D8)가 없다");
});

test("[0042] 세 계측이 짝으로 있다 — offered(분모) / started·declined(분자)", () => {
  for (const s of ["game_offered", "game_started", "game_declined"]) {
    assert.ok(studio.includes(`trackFunnel("${s}")`), `${s} 없음`);
  }
});

test("[0042] 복원: 미소비 게임 제안은 재생 계획에서 제외되고, 버튼이 다시 뜬다", () => {
  const resume = readFileSync(join(srcDir, "lib", "storyResume.ts"), "utf8");
  assert.match(resume, /hasUnconsumedOffer\(messages, 'game-offer'\)\) return null/, "resolveReplayPlan이 게임 제안을 삼킨다");
  assert.match(studio, /hasUnconsumedOffer\(resume\.messages, "game-offer"\)/, "복원 후 제안 상태를 판정하지 않는다");
});
