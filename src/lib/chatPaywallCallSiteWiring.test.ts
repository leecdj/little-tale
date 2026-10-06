/**
 * chatPaywallCallSiteWiring.test.ts — [Q3 페이월 Fix round 1, Finding 2] 403 분기가 세
 * 호출부에 실제로, 올바른 순서로 배선돼 있는지 잠그는 소스 가드.
 *
 * ## 왜 있나 (독립 검수자 지적)
 * `chatPaywallResponse.test.ts`는 순수 판별 함수(`isChatPaywallResponse`)의 참/거짓 계약만
 * 본다. 다음 회귀는 전혀 못 잡는다:
 *   - 세 호출부 중 하나에서 403 분기를 통째로 지운다
 *   - 403 분기를 402 분기 **아래**로 옮긴다 — 그러면 403이 `throw`/`recoverTurnInWorld()`로
 *     떨어져 이 페이즈가 막으려던 바로 그 무한 재시도 루프가 된다(메인 호출부가 제일 치명적 —
 *     `recoverTurnInWorld()`를 갖고 있다)
 *   - `storyId`를 body에서 뺀다(서버 게이트가 fail-closed로 막긴 하지만, 클라가 애초에
 *     storyId를 안 보내면 항상 그 fail-closed 분기만 타서 정상 결제 세션도 막힌다)
 *   - `{ok:true}`를 `{ok:false}`로(또는 반대로) 뒤집는다
 * 함수 자체 로직은 그대로라 순수 유닛테스트는 이 중 무엇도 못 잡는다. 여기서 소스 텍스트로
 * 세 가지를 직접 잠근다: ① 403 분기 존재 ② 429·402·throw보다 앞 ③ storyId가 body에 실림.
 *
 * ## 왜 소스 검사인가
 * StoryStudio.tsx는 3600줄 컴포넌트라 렌더 테스트로 이 배선 순서를 재기 어렵다
 * (`gameOfferWiring.test.ts`·`previewParcelWiring.test.ts`와 같은 사정 — 배선이 빠져도
 * 화면은 멀쩡해 눈으로는 안 보인다). 컨벤션은 `gameOfferWiring.test.ts:12-16,33-51`을 그대로
 * 따른다(codeOnly 필터 + indexOf 순서 비교).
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

// 네 함수의 시작 위치 — q=1 첫 질문 경로(`generateFirstQuestion`)는 브리프 지시대로 제외
// 대상이라 검사하지 않지만, `flushHeldQuestion` 구간의 끝을 자르는 경계로는 쓰지 않는다
// (`deliverHeldQuestion`이 그 바로 다음 함수라 더 타이트한 경계다).
const iFlushStart = studio.indexOf("const flushHeldQuestion = React.useCallback");
const iDeliverStart = studio.indexOf("const deliverHeldQuestion = async");
const iReplayStart = studio.indexOf("const replayPendingTurn = async");
const iHandleSendStart = studio.indexOf("const handleSendMessage = async");

test("[사전조건] 네 함수 선언을 전부 찾는다 — 리네이밍되면 이 파일 전체가 무의미해진다", () => {
  assert.ok(iFlushStart >= 0, "flushHeldQuestion 선언을 못 찾았다");
  assert.ok(iDeliverStart >= 0, "deliverHeldQuestion 선언을 못 찾았다");
  assert.ok(iReplayStart >= 0, "replayPendingTurn 선언을 못 찾았다");
  assert.ok(iHandleSendStart >= 0, "handleSendMessage 선언을 못 찾았다");
  assert.ok(
    iFlushStart < iDeliverStart && iDeliverStart < iReplayStart && iReplayStart < iHandleSendStart,
    "네 함수의 파일 내 순서 가정이 깨졌다 — 아래 slice 경계를 다시 잡아야 한다",
  );
});

/**
 * 세 호출부. `body`는 그 함수 시작부터 **다음 함수 시작 직전까지**로 끊는다 — story-questions
 * fetch가 파일에 4곳 있어서(q=1 경로 포함) 끝을 안 자르면 뒤쪽 호출부까지 슬라이스에 들어와
 * indexOf가 엉뚱한 곳을 잡는다. `handleSendMessage`만 예외로 파일 끝까지 슬라이스한다 —
 * 이 함수보다 뒤에는 story-questions 호출이 없다(네 곳 전부 이 함수보다 앞이거나 이 함수 자신).
 */
const sites = [
  { name: "flushHeldQuestion(보류질문 flush)", body: studio.slice(iFlushStart, iDeliverStart) },
  { name: "replayPendingTurn(복원 재생)", body: studio.slice(iReplayStart, iHandleSendStart) },
  { name: "handleSendMessage(메인 다음질문 생성)", body: studio.slice(iHandleSendStart) },
];

for (const { name, body } of sites) {
  test(`[Q3 페이월 Fix round 1] ${name} — story-questions fetch를 찾는다`, () => {
    assert.ok(body.indexOf("functions/v1/story-questions") >= 0, `${name}에서 story-questions fetch를 못 찾았다`);
  });

  test(`[Q3 페이월 Fix round 1] ${name} — storyId가 fetch body에 실린다`, () => {
    const iFetch = body.indexOf("functions/v1/story-questions");
    const iStoryId = body.indexOf(
      "...(dbStoryIdRef.current ? { storyId: dbStoryIdRef.current } : {})",
      iFetch,
    );
    assert.ok(
      iStoryId > iFetch,
      `${name}의 fetch body에 storyId 스프레드가 없다 — 서버 게이트가 fail-closed로 막아 ` +
        `정상 결제 세션까지 매번 403을 받는다`,
    );
  });

  /**
   * 🔴 [Task 8 — 부분 문자열 검사의 사각] 아래 순서 검사와 블록 검사는 **조건을 뒤집어도**
   * 전부 통과한다. `if (!(await isChatPaywallResponse(response)))`로 바꾸면
   * `isChatPaywallResponse(response)`라는 substring이 같은 자리에 그대로 남아 indexOf가
   * 같은 값을 주고, 블록 안의 `setChatPaywallOpen(true)`·`trackFunnel` 검사도 그대로다.
   * 그런데 실제 동작은 정반대다 — 403에는 아무 일도 안 일어나고(그대로 흘러 429·402·폴백
   * 경로로 떨어진다) **정상 응답에서** 결제 모달이 뜬다.
   *
   * 형제 가드 `supabase/functions/story-questions/prewarmPaywallWiring.test.ts`가 같은 사각을
   * `doesNotMatch(/!\s*isChatPaywallQ3Enabled/)`로 막고 있다 — 여기 그 짝을 둔다.
   * 부정형 금지(파일 전체)와 **조건식 리터럴 고정**(호출부별) 둘 다 건다: 앞은 `!`를,
   * 뒤는 `||` 스왑·`&&` 추가·await 제거 같은 재배치를 잡는다.
   */
  test(`[Task 8] ${name} — 403 판정이 부정되지 않았다(조건식 리터럴 고정)`, () => {
    const iFetch = body.indexOf("functions/v1/story-questions");
    const iPaywall = body.indexOf("isChatPaywallResponse(response)", iFetch);
    assert.ok(iPaywall >= 0, `${name}에 isChatPaywallResponse 분기가 없다`);
    // 판정 앞뒤를 통째로 고정한다 — `if (await …)` 정확히 이 형태만 통과한다.
    const around = body.slice(Math.max(0, iPaywall - 60), iPaywall + 40);
    assert.ok(
      around.includes("if (await isChatPaywallResponse(response)) {"),
      `${name}의 403 판정이 'if (await isChatPaywallResponse(response)) {'와 글자 그대로 다르다 — ` +
        `부정(!)·연산자 스왑·await 제거는 substring 검사로는 안 잡힌다. 실제 자리: …${around}…`,
    );
  });

  test(`[Q3 페이월 Fix round 1] ${name} — 403 분기가 429·402·throw보다 앞이다`, () => {
    const iFetch = body.indexOf("functions/v1/story-questions");
    const iPaywall = body.indexOf("isChatPaywallResponse(response)", iFetch);
    assert.ok(
      iPaywall >= 0,
      `${name}에 isChatPaywallResponse 분기가 없다 — 403이 일반 오류 경로(재시도·폴백)로 떨어진다`,
    );

    // 🔴 429·402·throw는 fetch **뒤**(iFetch부터)에서만 찾는다 — handleSendMessage에는
    // "모든 질문 완료" 분기 안에 무관한 `throw new Error(...)`가 fetch보다 앞에 있어서,
    // 검색 시작점을 안 좁히면 그 무관한 throw가 걸려 오탐(false fail)이 난다.
    const laterChecks = (
      [
        ["429", body.indexOf("response.status === 429", iFetch)],
        ["402", body.indexOf("response.status === 402", iFetch)],
        ["throw", body.indexOf("throw new Error", iFetch)],
      ] as const
    ).filter(([, i]) => i >= 0);
    assert.ok(laterChecks.length > 0, `${name}에서 429·402·throw 앵커를 하나도 못 찾았다 — 검사 대상이 없다`);
    for (const [label, i] of laterChecks) {
      assert.ok(
        iPaywall < i,
        `${name}의 403 분기(${iPaywall})가 ${label} 분기/throw(${i})보다 뒤에 있다 — 순서가 뒤집혔다. ` +
          `403이 이 뒤로 밀리면 결제 게이트 응답이 일반 오류 처리(재시도·폴백)로 떨어진다`,
      );
    }
  });

  test(`[Q3 페이월 Fix round 1] ${name} — 403 분기 안에서 폴백·재시도로 떨어지지 않는다`, () => {
    const iFetch = body.indexOf("functions/v1/story-questions");
    const iPaywall = body.indexOf("isChatPaywallResponse(response)", iFetch);
    const nextAnchors = [
      body.indexOf("response.status === 429", iPaywall),
      body.indexOf("response.status === 402", iPaywall),
      body.indexOf("throw new Error", iPaywall + 1),
    ].filter((i) => i > iPaywall);
    const blockEnd = nextAnchors.length ? Math.min(...nextAnchors) : iPaywall + 400;
    const paywallBlock = body.slice(iPaywall, blockEnd);

    assert.ok(
      !paywallBlock.includes("recoverTurnInWorld()"),
      `${name}의 403 분기가 recoverTurnInWorld()를 부른다 — 결제 없이 재시도 버블로 빠진다`,
    );
    assert.ok(
      !paywallBlock.includes("companionFallbackChoices"),
      `${name}의 403 분기가 companionFallbackChoices로 떨어진다 — 결제 없이 폴백 카드가 깔린다`,
    );
    /* 🔴 2026-10-07: 세 분기가 각자 열던 것을 `openPaywallOrSpendCredit` 하나로 모았다 —
       벽 앞에 「잔량이 있으면 한 장 쓰고 지나간다」가 끼는데, 복제된 자리 중 하나만
       배선하면 같은 부모가 경로에 따라 다른 화면을 본다. 계약은 그대로고(이 분기가
       결제 화면으로 간다) 간접이 한 단계 늘었다. 그 함수가 실제로 벽을 열고 계측하는지는
       `creditBypassWiring.test.ts` 가 따로 잰다. */
    assert.ok(
      paywallBlock.includes("openPaywallOrSpendCredit("),
      `${name}의 403 분기가 결제 화면 입구(openPaywallOrSpendCredit)로 가지 않는다`,
    );
    // [Fix round 3 — 계측 단위] 발화는 공용 헬퍼 `trackChatPaywallShown()`을 거친다 —
    // 그 헬퍼가 dedup 스코프(이야기 단위)를 얼리고 나서 쏜다. 세 분기가 각자 trackFunnel을
    // 직접 부르면 스코프 갱신을 빠뜨린 분기가 생기고, 그 분기의 분모만 이전 이야기 키로
    // 잠긴다. 스코프 배선 자체는 `chatPaywallRenderWiring.test.ts` ⑮가 본다.
    /* 계측도 같은 입구로 옮겼다. 🔴 그리고 **벽을 띄울 때만** 쏜다 — 차감으로 지나간 턴까지
       세면 퍼널의 「벽을 봤다」가 부풀어 전환율이 실제보다 낮게 읽힌다.
       그 순서(열기 → 계측)는 `creditBypassWiring.test.ts` 가 잰다. */
    assert.ok(
      !/trackFunnel\(\s*"chat_paywall_shown"/.test(paywallBlock),
      `${name}의 403 분기가 trackFunnel("chat_paywall_shown")을 직접 부른다 — dedup 스코프를 ` +
        `건너뛰어 분모가 탭 세션 단위로 잠긴다(분자와 다른 것을 센다)`,
    );
  });
}

/**
 * 🔴 [Task 8] 파일 전체 부정형 금지 — 위 리터럴 고정이 호출부별로 거는 것과 같은 축을
 * **한 번 더, 넓게** 건다. 세 호출부 밖(예: 새로 생긴 네 번째 호출부, 헬퍼 함수)에서
 * 판정을 뒤집어 쓰는 것도 여기서 걸린다. 형제 가드:
 * `supabase/functions/story-questions/prewarmPaywallWiring.test.ts`의 같은 이름 단언.
 *
 * ⚠️ 정당한 부정형이 생기면(예: `const notPaywall = !(await isChatPaywallResponse(r))`)
 *    이 테스트를 지우지 말고 그 자리를 이름 있는 상수로 바꿔 의도를 드러낼 것.
 */
test("[Task 8] isChatPaywallResponse가 부정된 채로 쓰이지 않는다 — 뒤집히면 게이트가 정반대가 된다", () => {
  assert.doesNotMatch(
    studio,
    /!\s*\(?\s*await\s+isChatPaywallResponse/,
    "isChatPaywallResponse가 부정(!)돼 있다 — 403은 폴백·재시도로 떨어지고, " +
      "정상 응답에서 결제 모달이 뜬다(게이트가 통째로 뒤집힌다)",
  );
});
