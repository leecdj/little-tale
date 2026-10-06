/**
 * chatPaywallRenderWiring.test.ts — [Task 8] **플래그 OFF 동결**과 **재개 경로 단일성**을
 * 소스로 잠근다.
 *
 * ## 왜 소스 검사인가
 * `StoryStudio.tsx`는 3,600줄이라 렌더 테스트로 이 배선을 재기 어렵다 —
 * `chatPaywallCallSiteWiring.test.ts`·`gameOfferWiring.test.ts`와 같은 사정이고 관례도 같다
 * (codeOnly 필터 + indexOf).
 *
 * ## 여기서 지키는 계약 넷
 *  ① **OFF 동결**: 페이월 상태를 켜는 곳은 403 분기뿐이다. 서버 플래그가 꺼져 있으면
 *     403이 오지 않으므로 이 화면은 오늘과 동작이 같다 — 다른 곳에서 `setChatPaywallOpen(true)`가
 *     생기는 순간 그 성질이 깨진다(예: "테스트하려고" 임시로 연 코드가 남는 사고).
 *  ② **입력 영역 대체**: 페이월이 떠 있는 동안 선택 카드가 함께 서 있으면 그게 곧 우회로다
 *     (카드 탭 = 다음 턴 요청). 두 카드 분기에 `!chatPaywallOpen`이 걸려 있어야 한다.
 *  ③ **재개는 deliverHeldQuestion 하나**: 결제 성공 후 story-questions를 **새로** 부르는
 *     코드가 생기면 403 분기·재시도 가드·프리페치가 두 벌이 된다. [Fix round 1 — Important 2]
 *     `flushHeldQuestion`을 직접 부르지 않는 이유 — 그건 실패를 토스트로만 알리고 그친다.
 *     결제 직후엔 이미 `chatPaywallOpen`이 꺼져 입력창이 복귀해 있어, 토스트가 사라지면
 *     부모에게 재시도 수단이 없다. `deliverHeldQuestion`은 같은 flush를 부르되 실패 시
 *     재시도 버블(`retryAction: "held-question"`)을 세운다(ADR-0037).
 *  ④ **막힌 턴 보존**: 세 호출부가 `chatPaywallHeldRef`를 세워야 결제 후 재개할 번호가 있다.
 *     Q3 답변 직후의 페이월은 `heldQuestionNumber`(블록 메시지 전용)로 되도출되지 않는다.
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

test("① [OFF 동결] 페이월을 여는 곳은 **한 곳**이고, 403 분기 셋이 거기로 모인다", () => {
  /* 🔴 2026-10-07 에 «셋»에서 «하나»로 바뀌었다. 종전엔 403 분기 셋이 각자
     `setChatPaywallOpen(true)` 를 불렀고, 이 가드는 그 수가 정확히 3 인지를 봤다.
     묶음(이용권)이 붙으면서 그 모양이 **위험**해졌다 — 벽을 띄우기 전에 「잔량이 있으면
     한 장 쓰고 지나간다」가 끼는데, 복제된 세 자리 중 **한 곳만** 배선하면 같은 부모가
     어떤 경로로 막혔느냐에 따라 어떤 날은 열리고 어떤 날은 벽을 본다.
     그래서 셋을 `openPaywallOrSpendCredit` 하나로 모았다.

     이 가드가 지키는 계약은 **그대로**다: 벽이 뜨는 입구가 통제돼 있는가.
     다만 이제 「셋이 각자」가 아니라 「하나로 모였는가 + 셋이 전부 그리로 가는가」를 센다. */
  const opens = studio.match(/setChatPaywallOpen\(true\)/g) ?? [];
  assert.equal(
    opens.length,
    1,
    `setChatPaywallOpen(true) 호출이 ${opens.length}곳이다 — 입구는 하나여야 한다. ` +
      `늘었다면 그 자리에만 이용권 차감이 빠져 묶음을 산 부모가 다시 벽을 본다`,
  );
  const routed = studio.match(/await openPaywallOrSpendCredit\(/g) ?? [];
  assert.equal(routed.length, 3, `403 경로는 셋인데 ${routed.length}곳만 그 입구로 간다`);
  // 각 호출이 실제로 403 판정 뒤에 있는지는 chatPaywallCallSiteWiring.test.ts가 본다.
  const judgements = studio.match(/isChatPaywallResponse\(response\)/g) ?? [];
  assert.equal(judgements.length, 3, "403 판정 수와 페이월 경로 수가 어긋난다");
});

test("② 페이월이 떠 있으면 선택 카드가 함께 서지 않는다 (카드 탭 = 다음 턴 요청)", () => {
  /* 🔴 앵커가 2026-09-30 에 바뀌었다 — 카드 가시 판정이 `stageCardsVisible()` 로 옮겨갔다
     (살아 있는 무대: 밀리의 물러남이 같은 사실을 봐야 해서 한 곳으로 모았다).
     이 가드가 보는 계약은 그대로다: **그 분기에 `!chatPaywallOpen` 이 붙어 있는가.** */
  const hintGrid = studio.indexOf("branchHintsOpen &&\n                stageCardsVisible(");
  assert.ok(hintGrid > 0, "힌트 카드 분기를 못 찾았다 — 리네이밍되면 이 가드를 갱신할 것");
  const line = studio.slice(studio.lastIndexOf("{", hintGrid), hintGrid);
  assert.ok(
    line.includes("!chatPaywallOpen"),
    "힌트 카드 분기에 !chatPaywallOpen이 없다 — 페이월 뒤에 탭 가능한 카드가 깔린다(우회로)",
  );
  const bulb = studio.indexOf("showBranchHintBulb && !isCompanionChatEnabled()");
  assert.ok(bulb > 0, "갈래 힌트 전구 분기를 못 찾았다");
  assert.ok(
    studio.slice(studio.lastIndexOf("{", bulb), bulb).includes("!chatPaywallOpen"),
    "갈래 힌트 전구 분기에 !chatPaywallOpen이 없다",
  );
  assert.ok(studio.includes("<ChatPaywall"), "ChatPaywall이 마운트돼 있지 않다 — 상태만 있고 화면이 없다");
  assert.ok(studio.includes("<CheckoutSheet"), "CheckoutSheet가 마운트돼 있지 않다 — 결제로 갈 길이 없다");
});

test("③ 결제 후 재개는 deliverHeldQuestion 하나다 — 새 story-questions 호출을 만들지 않는다", () => {
  const iResume = studio.indexOf("const resumeChatAfterPayment");
  assert.ok(iResume > 0, "resumeChatAfterPayment를 못 찾았다");
  const body = studio.slice(iResume, iResume + 1600);
  const end = body.indexOf("\n  };");
  const fn = end > 0 ? body.slice(0, end) : body;
  assert.ok(
    fn.includes("deliverHeldQuestion()"),
    "재개가 deliverHeldQuestion을 부르지 않는다 — flushHeldQuestion을 직접 부르면 결제 후 " +
      "재개가 실패했을 때 부모에게 재시도 수단이 없다(토스트만 뜨고 사라진다, Fix round 1 Important 2)",
  );
  assert.ok(
    !fn.includes("flushHeldQuestion()"),
    "재개가 flushHeldQuestion을 직접 부른다 — deliverHeldQuestion을 거치지 않으면 실패 시 " +
      "재시도 버블이 안 뜬다",
  );
  assert.ok(
    !fn.includes("functions/v1/story-questions"),
    "재개 경로가 story-questions를 직접 부른다 — 403 분기·재시도 가드·프리페치가 두 벌이 된다",
  );
  assert.ok(
    fn.includes("heldQuestionRef.current = chatPaywallHeldRef.current"),
    "막힌 턴을 heldQuestionRef로 올리지 않는다 — flush가 되돌릴 번호를 못 찾아 조용히 no-op이 된다",
  );
});

test("④ 막힌 턴이 보존된다 — 없으면 결제 후 재개할 번호가 사라진다", () => {
  /* 🔴 2026-10-07: 보존이 세 자리에 복제돼 있던 것을 `openPaywallOrSpendCredit` 한 곳으로 모았다
     (①의 같은 이유). 그래서 「3곳 이상」이 아니라 **「그 입구가 보존한다 + 셋이 거기로 간다」**를 잰다.
     계약은 그대로다: Q3 답변 직후의 페이월은 `heldQuestionNumber`(블록 메시지 전용)로
     되도출되지 않으므로, 막힌 턴을 **그 순간에** 붙잡아 두지 않으면 재개할 번호가 사라진다. */
  const at = studio.indexOf("const openPaywallOrSpendCredit");
  assert.ok(at > 0, "openPaywallOrSpendCredit 을 못 찾았다 — 이름이 바뀌었으면 이 가드도 갱신할 것");
  const body = studio.slice(at, at + 1200);
  assert.ok(
    body.includes("chatPaywallHeldRef.current = held"),
    "입구가 막힌 턴을 보존하지 않는다 — 결제·차감 뒤 재개할 번호가 사라진다",
  );
  const routed = studio.match(/await openPaywallOrSpendCredit\(/g) ?? [];
  assert.equal(routed.length, 3, `403 분기 셋 중 ${routed.length}곳만 그 입구로 간다`);
});

test("⑤ 결제 복귀 표식은 챗이 심고 착지가 소비한다 — 오펀 금지", () => {
  assert.ok(
    studio.includes("CHAT_PAY_RETURN_KEY"),
    "StoryStudio가 복귀 표식을 남기지 않는다 — 토스 리다이렉트 뒤 부모가 빈 책으로 떨어진다",
  );
  const landing = codeOnly(readFileSync(join(srcDir, "pages", "PaymentSuccess.tsx"), "utf8"));
  assert.ok(
    landing.includes("chatPayReturnMatches("),
    "착지가 표식을 읽지 않는다 — producer만 있고 consumer 0건 = orphan",
  );
  assert.ok(
    landing.includes('navigate("/story-studio/new"'),
    "착지가 챗으로 돌려보내지 않는다 — 승인 후 아직 안 쓰인 책이 열린다",
  );
  assert.ok(
    !landing.includes("clearPerStorySession"),
    "착지가 clearPerStorySession을 부른다 — 방금 세운 hasPaid·dbStoryId를 지워 결제가 무효화된다",
  );
});

/**
 * [Fix round 1 — Critical] DB row 없이는 결제 시트를 열지 않는다.
 *
 * 독립 검수자 지적: `openChatCheckout`이 `dbStoryIdRef.current`를 확인하지 않고
 * `setCheckoutOpen(true)`를 부르면, storyId 없는 `createPaymentOrder`가 서버에서 **아무
 * in-progress 행이나** 골라 결제를 그 책에 붙인다 — `chatPaywallGate.ts`의 `verifyChatPaid`가
 * storyId 없으면 즉시 fail-closed로 막아 둔 바로 그 우회로를 클라이언트가 자청해서 여는 것.
 * `canOpenChatCheckout`의 순수 판정 계약은 `chatCheckoutGate.test.ts`가 본다 — 여기서는
 * **호출부 순서**(await 뒤 · setCheckoutOpen 앞)만 잠근다.
 */
test("⑥ [Critical] openChatCheckout — DB row 없이는 시트를 열지 않는다", () => {
  const iOpen = studio.indexOf("const openChatCheckout = async");
  assert.ok(iOpen > 0, "openChatCheckout을 못 찾았다 — async 함수가 아니게 되돌아갔는가?");
  const end = studio.indexOf("\n  };", iOpen);
  assert.ok(end > iOpen, "openChatCheckout 본문의 끝(\\n  };)을 못 찾았다");
  const fn = studio.slice(iOpen, end);

  const iAwaitSave = fn.indexOf("await saveProgressToDb()");
  /**
   * 🔴 [ADR-0053 2026-09-03] **리터럴 전문 일치를 정규식으로 좁혔다 — 지운 게 아니다.**
   *
   * 옛 검사는 `"if (!canOpenChatCheckout(dbStoryIdRef.current)) {"` 전문을 찾았다. 그 계약이
   * 지키려던 것은 **부정(!)이 빠지거나 조건이 바뀌는 것**인데, 전문 일치는 «조건이 더해지는 것»
   * 까지 함께 막았다. ADR-0053이 같은 자리에 `!portraitReady`를 **앞에** 더한다 —
   * 초안 초상이 아직 dataURL이면 그것도 시트를 열면 안 되는 이유이기 때문이다
   * (base64가 `stories.story_bible`에 박히고 이미지 앵커로도 못 쓴다 — 절대룰 #8).
   *
   * 그래서 검사를 «`!canOpenChatCheckout(dbStoryIdRef.current)`가 조건 안에 부정으로
   * 들어 있는가»로 좁힌다. 부정이 빠지면(`if (canOpen…`) 여전히 잡히고, 가드가 통째로
   * 사라져도 잡힌다. 늘어나는 것만 허용한다 — 가드는 강해지는 방향으로만 바뀌어야 한다.
   */
  const guardRe = /if \((?:[^)]*\|\|\s*)?!canOpenChatCheckout\(dbStoryIdRef\.current\)\)\s*\{/;
  const guardMatch = fn.match(guardRe);
  const iGuard = guardMatch ? fn.indexOf(guardMatch[0]) : -1;
  const iSetCheckout = fn.indexOf("setCheckoutOpen(true)");
  assert.ok(iAwaitSave >= 0, "openChatCheckout이 saveProgressToDb를 기다리지 않는다(await 없음) — dbStoryIdRef가 아직 null일 때 시트가 열릴 수 있다");
  assert.ok(
    iGuard >= 0,
    "openChatCheckout에 '!canOpenChatCheckout(dbStoryIdRef.current)' 가드가 없다 — " +
      "부정(!)이 빠지거나 가드가 사라지면 이 검사가 잡는다(조건이 더해지는 것은 허용)",
  );
  assert.ok(iSetCheckout >= 0, "openChatCheckout이 setCheckoutOpen(true)를 부르지 않는다");
  assert.ok(
    iAwaitSave < iGuard && iGuard < iSetCheckout,
    `순서가 어긋났다 — await(${iAwaitSave}) → 가드(${iGuard}) → setCheckoutOpen(${iSetCheckout}) ` +
      `순이어야 한다. 가드가 setCheckoutOpen보다 뒤에 있으면 시트가 이미 열린 뒤에 판정하는 것이라 무의미하다`,
  );
  // 가드 블록 안에서 setCheckoutOpen에 닿지 않고 return해야 한다 — 다음 '}'까지 사이에 return이
  // 있고, 그 return이 setCheckoutOpen보다 앞이어야 "실패하면 시트를 안 연다"가 성립한다.
  const guardBodyEnd = fn.indexOf("\n      }", iGuard);
  assert.ok(guardBodyEnd > iGuard, "가드 if 블록의 닫는 '}'를 못 찾았다");
  const guardBody = fn.slice(iGuard + (guardMatch?.[0].length ?? 0), guardBodyEnd);
  assert.ok(
    guardBody.includes("return"),
    "canOpenChatCheckout 가드가 실패 시 return하지 않는다 — 검증 결과를 무시하고 계속 진행할 수 있다",
  );
  // [은퇴 2026-09-16] 여기 있던 `setChatPaywallGateFailTick` 단언을 걷었다 — 재무장 장치가
  // 통째로 은퇴했다(ChatPaywall에 리셋할 상태가 없다). 이 실패 경로에서 아이가 결제 버튼을
  // 눌러도 열리는 것은 부모 게이트가 선 결제 시트다. 근거 = StoryStudio의 은퇴 주석 + ⑯.
  assert.ok(
    guardBodyEnd < iSetCheckout,
    "가드 블록이 setCheckoutOpen(true) **뒤**에 있다 — 시트가 이미 열린 뒤에 판정하는 것이라 무의미하다",
  );
});

test("⑦ [Also address] flags OFF ⇒ CheckoutSheet는 아예 마운트되지 않는다", () => {
  const iMount = studio.indexOf("<CheckoutSheet");
  assert.ok(iMount > 0, "CheckoutSheet 마운트 지점을 못 찾았다");
  const before = studio.slice(Math.max(0, iMount - 120), iMount);
  assert.ok(
    before.includes("(chatPaywallOpen || checkoutOpen) && ("),
    "CheckoutSheet가 (chatPaywallOpen || checkoutOpen) 조건 없이 무조건 마운트된다 — 플래그가 " +
      "꺼져 있어도 매 챗 세션마다 CheckoutSheet의 useAuth 구독 + Radix Dialog 루트가 추가로 선다 " +
      "(렌더된 DOM은 동일해도 런타임은 다르다 — '플래그 OFF ⇒ 동일'의 실질적 위반)",
  );
});

test("⑧ [Important 1] CheckoutSheet 재오픈 리셋은 useLayoutEffect다(useEffect 금지)", () => {
  const sheet = codeOnly(readFileSync(join(srcDir, "components", "CheckoutSheet.tsx"), "utf8"));
  const iReset = sheet.indexOf("useLayoutEffect(() => {");
  assert.ok(iReset > 0, "useLayoutEffect 리셋을 못 찾았다");
  /**
   * 🔴 [2026-09-05] 여기는 원래 **`useEffect(`가 파일에 한 글자도 없을 것**을 요구했다.
   * 그 검사가 지키던 것은 스스로 적어 둔 대로 «재오픈 리셋 타이밍» 하나인데, 파일 전체
   * 금지는 그 이유보다 넓었다 — 리셋과 무관한 정리 effect(토스 결제창 걷기)까지 막았다.
   *
   * ⚠️ **자를 느슨하게 바꾼 것이 아니다.** 지키던 것은 그대로 지킨다: «리셋을 하는 effect는
   * 반드시 `useLayoutEffect`». 그래서 검사를 «리셋 신호를 만지는 effect 블록»으로 좁힌다.
   * 넓은 금지로 되돌리고 싶어지면 먼저 이유부터 적을 것 — 이유 없는 금지는 다음 사람이
   * 통과하려고 자를 건드리게 만든다.
   */
  const RESET_SIGNALS = ["setAdultVerified(", "hasAgreedToCurrentTerms(", "setRequiresConsent("];
  /** effect **자기 몸통만** 본다 — 글자 수로 창을 자르면 뒤따르는 `handlePayment`가 딸려 온다. */
  const bodyOf = (from: number): string => {
    let depth = 0;
    for (let i = from; i < sheet.length; i++) {
      if (sheet[i] === "(") depth++;
      else if (sheet[i] === ")" && --depth === 0) return sheet.slice(from, i + 1);
    }
    return sheet.slice(from);
  };
  for (const m of sheet.matchAll(/\buse(Layout)?Effect\(/g)) {
    const isLayout = m[1] === "Layout";
    const body = bodyOf(m.index! + m[0].length - 1);
    const touches = RESET_SIGNALS.filter((s) => body.includes(s));
    if (touches.length === 0) continue;
    assert.ok(
      isLayout,
      `CheckoutSheet의 useEffect가 재오픈 리셋(${touches.join(", ")})을 만진다 — 그 리셋은 ` +
        "반드시 useLayoutEffect여야 한다. useEffect는 페인트 뒤에 돌 수 있어, 리셋되지 않은 " +
        "상태(adultVerified=true)로 결제 버튼이 한 프레임 노출된다(감사 P0-3이 막으려던 창).",
    );
  }
  /**
   * 🔴 [Fix round 3 — Critical 1] 마운트-전이 감지를 **되살리지 못하게** 잠근다.
   * 부모가 `key={useReopenKey(open)}`으로 여는 전이마다 리마운트시키므로, 이 컴포넌트는
   * 실제 합성에서 **항상 `open=true`로 새로 마운트**된다 — `useRef(open)` 기반 "이전 open"은
   * 마운트 시점에 이미 true라 열림 본문을 영원히 건너뛴다(동의 조회 0회 · 체크박스 상시 노출).
   * 실렌더 증명은 `checkoutSheetReopenKeyComposition.test.tsx`가 하고, 여기서는 그 패턴이
   * 소스에 다시 들어오는 것을 막는다.
   */
  assert.ok(
    !sheet.includes("prevOpenRef"),
    "CheckoutSheet에 prevOpenRef(마운트-전이 감지)가 되살아났다 — key 리마운트와 겹치면 " +
      "열림 본문이 한 번도 실행되지 않는다(hasAgreedToCurrentTerms 0회 = 재동의 강요)",
  );
  const effectHead = sheet.slice(iReset, iReset + 200);
  assert.ok(
    /useLayoutEffect\(\(\) => \{\s*if \(!open\) return;/.test(effectHead),
    "리셋 effect의 조기 반환이 'if (!open) return;' 하나가 아니다 — 조건이 늘면 " +
      "리마운트와 이중으로 세게 되어 열림 1회당 1회 계약이 깨진다",
  );
  assert.ok(
    sheet.includes("void hasAgreedToCurrentTerms().then("),
    "동의 이력 조회가 리셋 경로에서 사라졌다 — requiresConsent가 fail-closed true에 고정된다",
  );
});

/**
 * [Fix round 2 — Important] "그 await엔 화면이 없었다" — `saveProgressToDb()`가 도는 동안
 * `ChatPaywall`이 pending 상태를 받지 못하면 버튼이 무반응으로 보이고, 재탭은
 * `openingChatCheckoutRef`가 조용히 삼킨다. `pending` prop 배선 자체를 잠근다(버튼의
 * disabled/스피너 계약은 `ChatPaywall.test.tsx`가 실렌더로 본다).
 */
test("⑨ [Fix round 2] openChatCheckout이 chatCheckoutPending을 세우고 ChatPaywall에 넘긴다", () => {
  assert.ok(
    studio.includes("const [chatCheckoutPending, setChatCheckoutPending] = useState(false);"),
    "chatCheckoutPending state를 못 찾았다",
  );
  assert.ok(
    studio.includes("pending={chatCheckoutPending}"),
    "ChatPaywall에 pending prop이 배선돼 있지 않다 — 버튼이 대기 상태를 못 받는다",
  );

  const iOpen = studio.indexOf("const openChatCheckout = async");
  const end = studio.indexOf("\n  };", iOpen);
  const fn = studio.slice(iOpen, end);
  const iTry = fn.indexOf("try {");
  const iSetPendingTrue = fn.indexOf("setChatCheckoutPending(true)");
  const iFinally = fn.indexOf("} finally {");
  assert.ok(iTry >= 0 && iSetPendingTrue >= 0 && iFinally >= 0, "try/pending(true)/finally 중 못 찾은 것이 있다");
  assert.ok(
    iSetPendingTrue < iTry,
    "setChatCheckoutPending(true)가 try 블록 진입 전에 없다 — await 시작 전에 대기 상태가 서야 " +
      "그 사이의 무반응 창이 없어진다",
  );
  const finallyBody = fn.slice(iFinally);
  assert.ok(
    finallyBody.includes("setChatCheckoutPending(false)"),
    "finally 블록이 setChatCheckoutPending(false)로 되돌리지 않는다 — 성공하든 실패하든 버튼이 " +
      "영원히 처리 중으로 멈춘다",
  );
});

/**
 * [Fix round 2 — Important] "throw하면 조용히 죽는다" — `saveProgress`·`saveProgressToDb`가
 * (PostgREST 오류가 아니라) 클라이언트 예외로 throw하면 `catch` 없이는 unhandled rejection이라
 * 버튼이 이유 없이 고장난 것처럼 보인다. try 전체를 감싸는 catch가 있고 그 안에서 복구
 * 가능한 토스트를 띄우는지 잠근다.
 */
test("⑩ [Fix round 2] openChatCheckout의 throw 경로가 조용히 죽지 않는다", () => {
  const iOpen = studio.indexOf("const openChatCheckout = async");
  const end = studio.indexOf("\n  };", iOpen);
  const fn = studio.slice(iOpen, end);
  const iTryStart = fn.indexOf("try {");
  const iCatch = fn.indexOf("} catch (e) {", iTryStart);
  const iFinally = fn.indexOf("} finally {", iCatch);
  assert.ok(iTryStart >= 0, "try 블록을 못 찾았다");
  assert.ok(
    iCatch > iTryStart,
    "try 본문을 감싸는 최상위 catch가 없다 — saveProgress/saveProgressToDb가 throw하면 " +
      "unhandled rejection으로 죽어 버튼이 원인 없이 고장난 것처럼 보인다",
  );
  assert.ok(iFinally > iCatch, "catch 뒤에 finally가 없다 — pending·더블탭 가드가 실패 시 안 풀릴 수 있다");
  const catchBody = fn.slice(iCatch, iFinally);
  assert.ok(
    // [점화 Phase 1 Task 3, 2026-09-04] 편집장 확정 후 "편집장 확정 대기" 접미사를 뗐다 —
    // 상수 이름만 CHAT_CHECKOUT_OPEN_FAILED_TITLE로 바뀌었고 값·용도는 그대로다.
    catchBody.includes("toast({") && catchBody.includes("CHAT_CHECKOUT_OPEN_FAILED_TITLE"),
    "catch 블록이 복구 가능한 토스트를 띄우지 않는다 — 실패가 화면에 전혀 안 보인다",
  );
  // [은퇴 2026-09-16] 여기 있던 `setChatPaywallGateFailTick` 단언을 걷었다 — 재무장 장치가
  // 통째로 은퇴했다(⑥ 주석 참조). ⑥처럼 블록을 통째로 지운다: `assert.ok(true, "…")` 껍데기만
  // 남기면 **영원히 도달 못 하는 실패 메시지**가 남아, 다음 사람이 그 문장을 살아 있는 계약으로
  // 읽는다(검수 지적 2026-09-16).
});

test("⑪ [Fix round 2] CheckoutSheet는 재오픈 때만 리마운트된다(key={open} 그대로 쓰지 않는다)", () => {
  const iMount = studio.indexOf("<CheckoutSheet");
  assert.ok(iMount > 0, "CheckoutSheet 마운트 지점을 못 찾았다");
  // props는 태그 **뒤**에 온다 — open={checkoutOpen} 전까지만 본다(다음 엘리먼트로 안 넘어가게).
  const iOpenProp = studio.indexOf("open={checkoutOpen}", iMount);
  assert.ok(iOpenProp > iMount, "open={checkoutOpen} prop을 못 찾았다");
  const tagOpening = studio.slice(iMount, iOpenProp);
  assert.ok(
    /key=\{checkoutRemountKey\}/.test(tagOpening),
    "CheckoutSheet에 key={checkoutRemountKey}가 없다 — agreedTerms·isPaying처럼 " +
      "useLayoutEffect가 나열하지 않은 state가 재오픈 시 남는다",
  );
  assert.ok(
    !/key=\{checkoutOpen\}/.test(tagOpening) && !/key=\{open\}/.test(tagOpening),
    "CheckoutSheet의 key가 open 값 그대로다 — 그러면 **닫힐 때도** 리마운트되어 " +
      "DialogContent의 닫힘 애니메이션(fade/zoom/slide-out)이 잘린다. useReopenKey를 거쳐야 " +
      "열리는 전이에서만 바뀐다",
  );
  assert.ok(
    studio.includes("const checkoutRemountKey = useReopenKey(checkoutOpen);"),
    "checkoutRemountKey가 useReopenKey(checkoutOpen)로 계산되지 않는다",
  );
});

/**
 * [Fix round 2 — PreviewStory 영향 확인] `useReopenKey`는 `open`이 false→true로 바뀔 때만
 * 리마운트를 만든다. Toss 위젯 결제창이 떠 있는 동안 `open`이 그대로면(=닫혔다 다시 켜지는
 * 전이가 없으면) 결제 도중 리마운트가 끼어들 수 없다 — 그 전제를 여기서 소스로 확인한다.
 * `CheckoutSheet`는 `PreviewStory`·`StoryStudio` 공용 단일 구현이라 한 번만 확인하면 된다.
 */
test("⑫ [Fix round 2] Toss 위젯 redirect 분기는 open을 안 건드린다 — 결제 도중 리마운트 불가", () => {
  const sheet = codeOnly(readFileSync(join(srcDir, "components", "CheckoutSheet.tsx"), "utf8"));
  const iRedirect = sheet.indexOf("if (pay.redirected) {");
  assert.ok(iRedirect > 0, "pay.redirected 분기를 못 찾았다 — Toss 위젯 리다이렉트 처리가 사라졌는가?");
  const blockEnd = sheet.indexOf("\n      }", iRedirect);
  assert.ok(blockEnd > iRedirect, "pay.redirected 블록의 닫는 '}'를 못 찾았다");
  const block = sheet.slice(iRedirect, blockEnd);
  assert.ok(
    !block.includes("onOpenChange("),
    "pay.redirected 분기가 onOpenChange를 부른다 — 결제창이 떠 있는 동안 open이 꺼졌다 다시 " +
      "켜지면 useReopenKey가 리마운트를 만들어 진행 중이던 결제 상태(isPaying 등)를 날릴 수 있다",
  );
});

test("⑬ [Fix round 2] PreviewStory의 CheckoutSheet도 같은 재오픈 key를 쓴다", () => {
  const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));
  assert.ok(
    preview.includes("const checkoutRemountKey = useReopenKey(showPayModal);"),
    "PreviewStory가 checkoutRemountKey를 useReopenKey(showPayModal)로 계산하지 않는다",
  );
  const iMount = preview.indexOf("<CheckoutSheet");
  const iOpenProp = preview.indexOf("open={showPayModal}", iMount);
  assert.ok(iMount > 0 && iOpenProp > iMount, "PreviewStory의 CheckoutSheet 마운트를 못 찾았다");
  const tagOpening = preview.slice(iMount, iOpenProp);
  assert.ok(
    /key=\{checkoutRemountKey\}/.test(tagOpening),
    "PreviewStory의 CheckoutSheet에 key={checkoutRemountKey}가 없다",
  );
  assert.ok(
    !/key=\{showPayModal\}/.test(tagOpening),
    "PreviewStory의 CheckoutSheet key가 showPayModal 값 그대로다 — 닫힘 애니메이션이 잘린다",
  );
  /**
   * [Fix round 3] 결제 시트를 **한 번도 안 여는 세션**에 useAuth 구독 + Radix 루트를 얹지
   * 않는다(⑦이 StoryStudio에서 잠근 것과 같은 축). 래치라 닫힘 애니메이션은 그대로다 —
   * `{showPayModal && …}`로 바꾸면 그 전환이 잘린다.
   */
  assert.ok(
    preview.includes("const [checkoutEverOpened, setCheckoutEverOpened] = useState(showPayModal);"),
    "PreviewStory에 결제 시트 마운트 래치(checkoutEverOpened)가 없다",
  );
  assert.ok(
    preview.slice(Math.max(0, iMount - 120), iMount).includes("{checkoutEverOpened && ("),
    "PreviewStory의 CheckoutSheet가 checkoutEverOpened 조건 없이 무조건 마운트된다",
  );
  assert.ok(
    !preview.includes("{showPayModal && ("),
    "마운트 조건이 showPayModal 그대로다 — 닫는 순간 언마운트되어 DialogContent의 닫힘 " +
      "전환(duration-200)이 재생 기회 없이 잘린다(useReopenKey가 지켜 낸 성질)",
  );
});

/**
 * 🔴 [은퇴 2026-09-16] 여기 있던 ⑭ 「결제 시트가 닫히면 ChatPaywall의 부모 게이트가 다시
 * 무장한다」를 걷었다.
 *
 * 그 테스트는 `ChatPaywall`이 **`passed`(덧셈 통과) 상태를 들고 있던 시절**의 계약을 잠갔다 —
 * 리마운트 key(`chatPaywallGateKey`:`chatPaywallGateFailTick`)가 그 상태를 지워야 아이가
 * 결제 버튼에 원탭으로 닿지 못했다. 편집장 지시로 순서가 «가격 먼저 → 결제하기를 누르면
 * 그때 어른 확인»으로 바뀌면서 **`ChatPaywall`에 상태가 하나도 안 남았고**, 그 key는
 * 아무것도 리셋하지 않는 장치가 됐다. 그래서 key도 테스트도 함께 은퇴했다.
 *
 * ⚠️ **지키던 성질은 사라지지 않고 두 곳으로 옮겨갔다**(둘 다 살아 있는 가드다):
 *   - 「시트를 취소하고 다시 열면 어른 확인을 처음부터 다시 받는다」
 *     → `chatPaywallFlow.test.tsx` (실컴포넌트 렌더)
 *   - 「챗 페이월 시트에 `adultVerifiedInitially`를 넘기지 않는다」 → 아래 ⑯ (소스 배선)
 *
 * 죽은 가드를 초록으로 남겨 두지 않은 이유: 결제 게이트 주변의 죽은 방어 장치는 다음 사람이
 * 그것을 진짜 방어로 오인하게 만들고, 그러면 진짜 방어를 건드린다(검수 지적 2026-09-16).
 */

test("⑮ [계측] chat_paywall 3단이 같은 dedup 스코프를 쓴다", () => {
  assert.ok(
    studio.includes("const trackChatPaywallShown = () => {"),
    "trackChatPaywallShown 헬퍼가 없다 — 세 403 분기가 각자 계측하면 스코프 갱신을 " +
      "빠뜨리는 분기가 생긴다",
  );
  /* 🔴 2026-10-07: 「3곳」에서 **「1곳」**으로 바뀌었다. 403 분기 셋이 각자 계측하던 것을
     `openPaywallOrSpendCredit` 하나로 모았다(① 참조 — 벽 앞에 이용권 차감이 끼면서
     복제된 자리 중 하나만 배선되는 사고를 구조로 막아야 했다).
     🔴 지키는 성질은 **더 강해졌다**: 종전엔 「세 분기가 전부 헬퍼를 쓴다」였는데
     이제 「발화 자리가 아예 하나뿐」이라 빠뜨릴 분기 자체가 없다.
     ⚠️ 그리고 그 한 곳은 **벽을 실제로 띄울 때만** 쏜다 — 차감으로 지나간 턴까지 세면
        분모가 부풀어 전환율이 실제보다 낮게 읽힌다. 그 순서는 `creditBypassWiring.test.ts`. */
  const shownCalls = studio.match(/trackChatPaywallShown\(\)/g) ?? [];
  assert.equal(
    shownCalls.length,
    1, // 공용 입구 1곳(정의부는 `= () => {` 라 이 정규식에 안 걸린다)
    `trackChatPaywallShown 호출이 ${shownCalls.length}곳이다 — 공용 입구 1곳이어야 한다`,
  );
  assert.ok(
    !/void trackFunnel\("chat_paywall_shown"\)/.test(studio),
    "dedup 키 없는 trackFunnel(\"chat_paywall_shown\")이 남아 있다 — 그러면 그 발화만 " +
      "탭 세션 단위로 잠겨 분모가 다른 것을 센다",
  );
  assert.ok(
    studio.includes("funnelScope={chatPaywallFunnelScopeRef.current}"),
    "ChatPaywall에 funnelScope가 배선되지 않았다 — 분자(gate_passed·dismissed)가 분모와 " +
      "다른 단위로 세어진다(producer만 있고 consumer 0건과 같은 모양의 조용한 오류)",
  );
  const paywall = codeOnly(readFileSync(join(srcDir, "components", "ChatPaywall.tsx"), "utf8"));
  for (const stage of ["chat_paywall_gate_passed", "chat_paywall_dismissed"]) {
    assert.ok(
      paywall.includes(`funnelScope ? \`${stage}:\${funnelScope}\` : undefined`),
      `${stage}가 funnelScope를 dedup 키로 쓰지 않는다`,
    );
  }
});

/**
 * [Fix round 1, 2026-09-04 검수 지적 — Minor] `gate === "wait"`도 시트를 못 연 실패다.
 *
 * 시나리오: 부모가 덧셈을 풀고(passed=true) → 토큰 갱신 등으로 authLoading이 잠깐 튀어
 * `resolvePayGate`가 "wait"를 줌 → 부모가 결제 버튼을 눌러도 여기서 조용히 return(토스트도
 * 없다) → 부모는 "안 눌렸나" 하고 폰을 아이에게 건넴 → 인증이 풀리는 순간 이미 노출돼
 * 있던 같은 결제 버튼을 아이가 원탭 → ₩9,900 시트가 열린다. `canOpenChatCheckout` 가드·
 * catch와 같은 클래스의 구멍이라 같은 처방(`chatPaywallGateFailTick`)을 쓴다.
 */
/**
 * 🔴 [repoint 2026-09-16] 이 테스트는 원래 「`gate === "wait"` 분기가 재무장 tick을 올린다」를
 * 잠갔다. 그 장치가 은퇴하면서(ChatPaywall에 리셋할 상태가 없다) **잠글 것이 사라졌다.**
 *
 * 그런데 그 분기가 막으려던 **사고 자체는 그대로 있다**: 부모가 버튼을 눌렀는데 세션 해석
 * 중이라 조용히 return → 부모가 "안 눌렸나" 하고 폰을 아이에게 건넴 → 아이가 같은 버튼을 탭.
 * 지금 그 사고를 막는 것은 재무장이 아니라 **「그 탭으로 열리는 시트에 부모 게이트가 서 있다」**이고,
 * 그것을 보장하는 유일한 배선이 **`adultVerifiedInitially`를 안 넘기는 것**이다.
 * 그래서 이 테스트를 그 배선으로 옮긴다 — 죽은 가드를 초록으로 두느니 진짜를 잠근다.
 */
test("⑯ 챗 페이월 결제 시트에 adultVerifiedInitially를 넘기지 않는다 — 넘기면 부모 게이트가 통째로 건너뛰어진다", () => {
  const iMount = studio.indexOf('<CheckoutSheet');
  assert.ok(iMount > 0, "CheckoutSheet 마운트 지점을 못 찾았다");
  const close = studio.indexOf("/>", iMount);
  assert.ok(close > iMount, "CheckoutSheet 여는 태그의 끝을 못 찾았다");
  /**
   * 🔴 **JSX 블록 주석을 걷고 본다.** 파일 상단의 `codeOnly`는 `//`·`*`로 **시작하는 줄**만
   * 걷어서, `/* … *\/` 한 줄짜리·여는 줄은 그대로 남는다. 그래서 「이 prop을 다시 넣지 말
   * 것」이라고 **경고하는 주석 자체**가 이 검사에 걸렸다(초판이 실제로 그렇게 빨개졌다).
   * 경고를 적을 수 있어야 하므로 자를 고친다 — 주석은 코드가 아니다.
   */
  const props = studio.slice(iMount, close).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(
    props.includes('variant="chatPaywall"'),
    "이 마운트가 챗 페이월용이 아니다 — 테스트가 엉뚱한 CheckoutSheet를 보고 있다",
  );
  /**
   * 🔴 여기 `adultVerifiedInitially`가 다시 들어오면 **결제창이 어른 확인 없이 열린다.**
   * 챗 경로에는 어른 확인을 겸하는 것이 하나도 없어(레거시는 계정 생성 4필드가 겸한다)
   * 이 게이트가 유일한 방어선이다 — ADR-0053 D6 · 민법 5조 · EU UCPD 부칙 I 28항.
   */
  assert.ok(
    !props.includes("adultVerifiedInitially"),
    "챗 페이월 CheckoutSheet에 adultVerifiedInitially가 넘어간다 — 부모 게이트(곱셈구구, ADR-0056)가 " +
      "통째로 건너뛰어져 아이가 결제창에 원탭으로 닿는다(ADR-0053 D6이 막는 바로 그 경로)",
  );
});
