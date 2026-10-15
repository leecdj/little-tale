import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DIGITAL_STORY_PRODUCT,
  DIGITAL_PRICE_LABEL,
  checkoutDisplayName,
  checkoutOrderName,
  checkoutAccountAddress,
  CHECKOUT_ACCOUNT_NOTICE_TAIL,
  CHECKOUT_VALUE_STACK,
  LANDING_VALUE_STACK,
  CHECKOUT_VALUE_LINE,
  CHECKOUT_VOLUME_PAREN,
  APPENDIX_WORD_BANNED_PHRASES,
  SERVICE_DELIVERY_PERIOD_LABEL,
  SERVICE_DELIVERY_PERIOD_DETAIL,
  FREE_BOOK_OFFER_LINE,
  CHAT_PAYWALL_FREE_PRICE_LINE,
  FREE_BOOK_UNAVAILABLE_LINE,
  FREE_BOOK_OPENED_TITLE,
  FREE_BOOK_OPENED_DESC,
  FREE_BOOK_CTA,
  FREE_BOOK_LOGIN_CTA,
} from "./checkoutProduct.ts";
import { FALLBACK_AUTHOR_NAME } from "./paywallCopy.ts";
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT } from "./storyConstants.ts";
import { backMatterNounItem } from "./backMatterCopy.ts";
import { PERSONA_UI } from "./voicePersonas.ts";
import { findSequenceClaim, normalizeClaim } from "./sequenceClaimGuard.ts";

test("checkoutDisplayName: 제목+실명 → 《제목》 — {이름} 작가의 동화책", () => {
  assert.equal(
    checkoutDisplayName("루비와 숲속 친구들", "지우"),
    "《루비와 숲속 친구들》 — 지우 작가의 동화책",
  );
});

test("checkoutDisplayName: 폴백 매트릭스 (제목/이름 각각 없음)", () => {
  // 이름 없음·폴백명 → "우리 아이" 프레임 ("어린 작가 작가" 방지)
  assert.equal(
    checkoutDisplayName("루비와 숲속 친구들", undefined),
    "《루비와 숲속 친구들》 — 우리 아이의 동화책",
  );
  assert.equal(
    checkoutDisplayName("루비와 숲속 친구들", FALLBACK_AUTHOR_NAME),
    "《루비와 숲속 친구들》 — 우리 아이의 동화책",
  );
  // 제목 없음 → 이름만으로
  assert.equal(checkoutDisplayName("", "지우"), "지우 작가의 동화책");
  assert.equal(checkoutDisplayName("   ", "지우"), "지우 작가의 동화책");
  // 둘 다 없음 → 기본 상품명
  assert.equal(checkoutDisplayName(undefined, undefined), DIGITAL_STORY_PRODUCT.name);
  assert.equal(checkoutDisplayName("", FALLBACK_AUTHOR_NAME), DIGITAL_STORY_PRODUCT.name);
});

test("checkoutDisplayName: 공백 정규화 + 긴 제목 말줄임", () => {
  assert.equal(
    checkoutDisplayName("  루비와   숲속  친구들  ", "지우"),
    "《루비와 숲속 친구들》 — 지우 작가의 동화책",
  );
  const long = "가".repeat(60);
  const out = checkoutDisplayName(long, "지우");
  assert.ok(out.includes("…"), "긴 제목은 말줄임된다");
  assert.ok(out.length < 60, "말줄임 후 전체 길이가 원제보다 짧다");
});

test("checkoutOrderName: 제목만 개인화 — 아이 이름은 절대 미포함 (제3자 결제 기록 PII 최소화)", () => {
  const order = checkoutOrderName("루비와 숲속 친구들");
  assert.equal(order, "《루비와 숲속 친구들》 — 우리 아이의 동화책");
  // 시그니처 자체가 authorName을 받지 않는다 — 이름이 들어갈 경로가 타입으로 차단됨
  assert.equal(checkoutOrderName.length, 1);
});

test("checkoutOrderName: 제목 없으면 기본 상품명 · Toss 100자 상한 보장", () => {
  assert.equal(checkoutOrderName(undefined), DIGITAL_STORY_PRODUCT.name);
  assert.equal(checkoutOrderName("   "), DIGITAL_STORY_PRODUCT.name);
  const long = "아주 긴 제목 ".repeat(30);
  assert.ok(checkoutOrderName(long).length <= 100, "Toss orderName 100자 상한");
});

test("가치 스택: 수량이 상수를 따른다 (복제 금지 불변식)", () => {
  const joined = [...CHECKOUT_VALUE_STACK, CHECKOUT_VOLUME_PAREN, CHECKOUT_VALUE_LINE].join(" / ");
  assert.ok(joined.includes(`${STORYBOOK_PAGE_COUNT}페이지`), "페이지 수 = STORYBOOK_PAGE_COUNT");
  assert.ok(joined.includes(`${STORYBOOK_PAGE_COUNT}장`), "삽화 수 = STORYBOOK_PAGE_COUNT");
  assert.ok(joined.includes(`${PERSONA_UI.length}가지`) || joined.includes(`${PERSONA_UI.length}종`),
    "목소리 수 = PERSONA_UI.length");
  // 부록 수량은 본문과 **다른 상수**다 — 숫자만으로 재면 본문 수와 충돌한다
  // (부록이 5장이던 시절 "5장"이 "15장"에도 걸려 무음 통과했다).
  // 라벨까지 붙은 완전 문구로 잰다. 괄호 안 공백은 NBSP다(아래 테스트).
  assert.ok(CHECKOUT_VOLUME_PAREN.includes(`낱말놀이\u00A0${APPENDIX_PAGE_COUNT}장`),
    "낱말놀이 수 = APPENDIX_PAGE_COUNT (본문 페이지 수를 복제하지 말 것)");
  assert.ok(CHECKOUT_VOLUME_PAREN.includes(`본문\u00A0${STORYBOOK_PAGE_COUNT}장`),
    "본문 수 = STORYBOOK_PAGE_COUNT");
});

/**
 * [2026-08-05 편집장 결정] 게이트는 `CHECKOUT_VOLUME_PAREN`으로 "낱말놀이 N장"을 **약속**한다.
 * 그런데 무엇을 사는지 항목으로 세어 주는 결제 시트 스택엔 부록이 빠져 있었다 —
 * 판 것과 명세한 것이 달랐다. 다시 빠지면 여기서 잡는다.
 */
test("가치 스택: 게이트가 약속한 낱말놀이 부록이 결제 시트 명세에도 있다", () => {
  const stack = CHECKOUT_VALUE_STACK.join(" / ");
  // 라벨까지 붙은 완전 문구로 잰다 — "5장"만 재면 "15장"에 걸려 무음 통과한다(위 테스트와 같은 이유).
  assert.ok(stack.includes(`낱말놀이 ${APPENDIX_PAGE_COUNT}장`),
    "결제 시트 가치 스택에 '낱말놀이 N장'이 없다 — 게이트가 약속한 것을 시트가 명세하지 않는다");
  // 🔴 F3 교훈: 부록 낱말은 본문에서 **추출**하는 게 아니라 테마·배경으로 고른다
  //    (selectAppendixWords). "책에 나온 낱말"류는 허위 표시다.
  // ⚠️ 목록을 여기 다시 쓰지 말 것 — 종전엔 이 파일 안에만 있어서 결제 시트 밖에서는
  //    아무도 못 봤고, 랜딩이 같은 문구를 다시 심었다(2026-08-06). 이제 원본은 모듈에 있다.
  for (const banned of APPENDIX_WORD_BANNED_PHRASES) {
    assert.ok(!stack.includes(banned),
      `부록 문구 "${banned}"는 허위 — 낱말은 본문 추출이 아니라 테마·배경 기반 선택이다`);
  }
});

/**
 * [편집장 결정 2-A · 2026-09-17 → **확정 2026-10-07**] 랜딩 「완성돼요」 섹션이
 * «한 권에 담기는 것»을 센다. 2026-10-07에 챗 페이월과 같은 「안 B — 명사만」으로 정리됐다:
 * **네 줄 · 대시 0 · 링크줄 없음 · 설명절 없음**(근거·경위 = `LANDING_VALUE_STACK` 머리 주석).
 *
 * 🔴 이 파일은 `node --test`라 **플래그가 언제나 OFF**다(`import.meta.env`가 undefined).
 *    그래서 여기서 재는 것은 **모양의 불변식**이고, 부록 줄이 ON에서 「낱말놀이 2쪽, 속마음
 *    질문 2쪽」이 되는 것과 랜딩·챗 페이월이 ON에서 **문자열까지 같아지는 것**은
 *    `landingValueStack.test.tsx`(vitest)가 잰다. 두 자를 한 파일에 둘 수 없는 제약이다.
 * ⚠️ 항목을 여기 다시 타이핑하지 않는다 — 숫자·부록 줄은 소스와 **같은 함수·상수**로 조립해
 *    대조한다. 리터럴로 적으면 분량이 바뀌는 날 이 테스트만 옛 수를 지킨다.
 */
test("랜딩 가치 스택: 네 줄 · 대시 0 · 링크줄 없음 · 결제 접미 없음 · 가격 없음", () => {
  assert.equal(LANDING_VALUE_STACK.length, 4,
    "네 줄이 아니다 — 다섯째 줄이 늘었으면 그게 회귀다(2026-10-07 확정)");

  const joined = LANDING_VALUE_STACK.join(" / ");

  // ⑴ 대시 — 한 줄이 「무엇 — 왜 좋은지」 두 가지를 말하지 않는다.
  assert.ok(!joined.includes("—"), "대시가 남아 있다 — 한 줄은 한 가지만 말한다");
  // ⑵ 공유는 **기능으로는 살아 있다**(F9). 값 목록에서만 뺀다.
  assert.ok(!joined.includes("링크"), "「링크 하나로 가족에게 보내기」가 되살아났다 — 물건이 아니라 행동이다");
  // ⑶ 설명절 — 챗 페이월과 같은 판정(2026-10-06 「안 B」).
  for (const clause of ["교육 부록", "이 책 전용", "아이가 들려주는 이야기"]) {
    assert.ok(!joined.includes(clause), `설명절 "${clause}"가 남아 있다 — 명사만 센다`);
  }
  // ⑷ 단위 — 「페이지」·「삽화」는 결제 시트와 다른 낱말이었다.
  for (const old of ["페이지", "삽화"]) {
    assert.ok(!joined.includes(old), `옛 단위 "${old}"가 남아 있다 — 「쪽」·「그림」으로 통일했다`);
  }

  /* 줄별 재료 — 숫자는 상수에서, 부록 줄은 **소스와 같은 함수**에서 온다.
     안쪽 공백은 NBSP라 `\s*`로 잰다(`backMatterNounItem` 주석). */
  assert.match(LANDING_VALUE_STACK[0],
    new RegExp(`^동화책\\s*${STORYBOOK_PAGE_COUNT}쪽, 그림\\s*${STORYBOOK_PAGE_COUNT}장$`),
    "첫 줄이 수량 상수로 조립되지 않았다");
  assert.equal(LANDING_VALUE_STACK[1], backMatterNounItem(false),
    "부록 줄이 `backMatterNounItem`에서 오지 않는다 — 숫자가 갈라질 길이 생겼다");
  assert.match(LANDING_VALUE_STACK[2], new RegExp(`^${PERSONA_UI.length}가지\\s*목소리\\s*낭독$`),
    "목소리 줄이 `PERSONA_UI` 수에서 오지 않는다");

  // 결제 시점 접미·가격은 랜딩에 뜻이 없다(결정 1-A는 가격 노출을 별도 실험으로 둔다).
  for (const suffix of ["전체 공개", "이야기를 마치면"]) {
    assert.ok(!joined.includes(suffix), `결제 시점 접미 "${suffix}"는 랜딩에 뜻이 없다`);
  }
  assert.ok(!joined.includes("₩") && !joined.includes(DIGITAL_PRICE_LABEL), "가격은 랜딩 가치 스택에 없다 (1-A 실험 축)");
  for (const banned of APPENDIX_WORD_BANNED_PHRASES) {
    assert.ok(!joined.includes(banned), `부록 문구 "${banned}"는 허위 — 랜딩에서도 같은 금칙`);
  }

  /* 🔴 **레거시 결제 시트는 이 정리의 대상이 아니다** — 플래그 OFF 롤백 경로가 byte-identical
     이어야 한다(`checkoutCopySplit.test.ts` 머리 주석). 랜딩만 바뀌고 그쪽은 그대로여야
     하므로, 둘이 다시 같아지면(= 레거시도 함께 정리됐으면) 그건 의도치 않은 동반 변경이다. */
  assert.ok(CHECKOUT_VALUE_STACK.join(" / ").includes("링크 하나로"),
    "레거시 시트에서 공유 줄이 함께 사라졌다 — 롤백 경로가 조용히 바뀌었다");
});

/**
 * [2026-08-05 편집장 결정 ②] 분량은 **혜택이 아니다**. 한 줄에서 분량이 목소리·공유·소장과
 * 같은 층위로 나열되면 "그 책이 무엇인가"와 "무엇이 딸려 오는가"가 섞인다. 되돌아오면
 * (혜택 줄에 분량을 다시 넣으면) 이 테스트가 잡는다.
 */
test("가치 한 줄: 분량은 혜택 나열에 없다 — 이름 뒤 괄호가 진다", () => {
  for (const banned of ["본문", "낱말놀이", "페이지"]) {
    assert.ok(!CHECKOUT_VALUE_LINE.includes(banned),
      `혜택 줄에 분량 표현 "${banned}"가 있다 — 분량은 CHECKOUT_VOLUME_PAREN 몫이다`);
  }
  assert.ok(CHECKOUT_VOLUME_PAREN.startsWith("(") && CHECKOUT_VOLUME_PAREN.endsWith(")"),
    "괄호가 아니면 이름 뒤에 붙었을 때 혜택 항목과 다시 구분이 안 된다");
});

/**
 * 왜 테스트인가: 이 줄은 390px 게이트 안에서 접힌다. 항목 안쪽 공백을 일반 공백으로 두면
 * 한국어 `break-keep`이 그 자리에서 줄을 끊어 마지막 줄에 "소장" 한 단어만 남는다
 * (2026-08-05 브라우저 실측). 줄바꿈은 항목과 항목 사이에서만 일어나야 한다.
 *
 * 분량 괄호도 같은 문단에 렌더되므로 같은 규칙을 받는다 — 통째로 NBSP라 **한 항목**이다
 * ("(본문 15장 +" / "낱말놀이 4장)"으로 갈라지면 안 된다).
 */
test("가치 한 줄: 줄바꿈 지점은 항목 사이뿐 — 항목 안쪽은 NBSP로 묶는다", () => {
  const SEP = "\u0020·\u0020";
  const segments = [CHECKOUT_VOLUME_PAREN, ...CHECKOUT_VALUE_LINE.split(SEP)];
  assert.ok(segments.length >= 4, "항목 구분자가 사라졌다 — 한 덩어리로 붙으면 줄바꿈이 아예 못 일어난다");
  for (const seg of segments) {
    assert.ok(!seg.includes("\u0020"),
      `항목 "${seg}"에 일반 공백이 있다 — 그 자리에서 줄이 끊겨 단어 고아가 생긴다(NBSP로 묶을 것)`);
  }
});

/** 순번 금칙의 단일 원본 — 아래 두 테스트(손목록·파일 전수)가 같은 것을 본다. */
/* 🔴 [2026-10-15 검수 [심각]] 목록을 **`sequenceClaimGuard.ts` 로 옮겼다.**
   낱말 목록은 띄어쓰기 한 칸에 샌다 — 검수가 미끼로 **일곱 형태**를 통과시켰다
   (`첫${NB}권` · NBSP 리터럴 · `첫번째 책` · `처음 한 권` · `첫 한 권` · `1권 무료` ·
   `First book free`). 특히 이 파일은 항목 안 공백을 **NBSP** 로 쓰므로 순번도 그렇게
   들어올 가능성이 가장 높은데, 종전 검사는 소스의 `${NB}` 도 값의 U+00A0 도 못 봤다.

   ⚠️ **랜딩은 다르다** — 편집장이 2026-10-15 에 순번을 **처음 온 부모에게만** 허용했다
   (근거 = `questCopy.ts` 의 `priceTitle` 주석). 여기(결제)는 `FREE_BOOK_LOGIN_CTA` 처럼
   **서버 판정 전** 낙관적으로 뜨는 자리가 섞여 있어 그대로 막는다. */

test("순번 주장 금지 — '첫 책/첫 동화책'은 두 번째 책에서 거짓이 된다 (2026-07-31 편집장 결정)", () => {
  const all = [
    DIGITAL_STORY_PRODUCT.name,
    checkoutDisplayName("루비와 숲속 친구들", "지우"),
    checkoutDisplayName("루비와 숲속 친구들", undefined),
    checkoutDisplayName("", "지우"),
    checkoutOrderName("루비와 숲속 친구들"),
    checkoutOrderName(undefined),
    ...CHECKOUT_VALUE_STACK,
    CHECKOUT_VOLUME_PAREN,
    CHECKOUT_VALUE_LINE,
    /* ⚠️ `FREE_BOOK_OFFER_LINE`·`CHAT_PAYWALL_FREE_PRICE_LINE` 은 **뺀다** — 2026-10-15
       편집장이 **그 둘에만** 순번을 허용했다(무료 칸은 자격이 있을 때만 뜬다). 대신 아래
       전용 테스트가 **범위 의무**를 건다. 상품명·주문명은 두 번째 책의 영수증에도 붙으므로
       여기 남는다. */
    FREE_BOOK_UNAVAILABLE_LINE,
    FREE_BOOK_OPENED_TITLE,
    FREE_BOOK_OPENED_DESC,
    FREE_BOOK_CTA,
    FREE_BOOK_LOGIN_CTA,
  ].join(" / ");
  const hit = findSequenceClaim(all);
  assert.equal(hit, null, `결제 카피에 순번 주장("${hit}")이 있다 — 재구매 유저에게 거짓`);
});

/**
 * 🔴 **[2026-10-15 편집장] 무료 칸의 두 줄만 순번을 쓴다.** 나머지(상품명·주문명·가치 스택)는
 * 그대로 막는다 — 거기는 **두 번째·세 번째 책의 영수증에도** 붙는 문자열이라 순번이 거짓이 된다.
 * 그 구분이 금칙의 원래 뜻(「재구매 유저에게 거짓이 되지 않는다」)을 지키는 선이다.
 *
 * ⚠️ **두 줄의 성격이 다르다**(2026-10-15 검수가 코드로 정정):
 *   · `FREE_BOOK_OFFER_LINE` — `CheckoutSheet` 의 `freePanel` 일 때만 뜬다. 그 조건은
 *     **서버가 `eligible: true` 라고 명시**한 경우뿐이다(`loading`·`unavailable` 은 전부 false).
 *     즉 여기서 「첫 권」은 **참으로 보장된다**.
 *   · `CHAT_PAYWALL_FREE_PRICE_LINE` — 비로그인 분기에서 **서버 판정 전** 낙관적으로 뜬다.
 *     이미 쓴 계정에는 거짓이 될 수 있다. 종전 문구(「한 권 끝까지 무료」)도 그 사람에게
 *     똑같이 거짓이었으므로 **새 거짓은 아니고**, 편집장이 알고 정했다. 다만 「첫 권」은
 *     부모 자신의 경험과 바로 대조되는 말이라 **반증이 더 쉽다**(검수 지적).
 *
 * ⚠️ 순번을 허용하는 대신 **범위를 의무로** 건다 — 「첫 권 무료」만 남으면 「앞부분만 무료」로
 *    읽힌다(랜딩 캡션에서 편집장이 같은 이유로 「끝까지」를 넣으라고 했다).
 */
test("무료 칸 두 줄 — 순번은 쓰되 **범위**를 반드시 말한다", () => {
  for (const [name, line] of [
    ["FREE_BOOK_OFFER_LINE", FREE_BOOK_OFFER_LINE],
    ["CHAT_PAYWALL_FREE_PRICE_LINE", CHAT_PAYWALL_FREE_PRICE_LINE],
  ] as const) {
    const flat = normalizeClaim(line);
    assert.match(flat, /첫 권/, `${name} 이 순번을 안 말한다 — 랜딩과 어휘가 갈린다`);
    assert.match(flat, /끝까지/, `${name} 이 범위를 안 말한다 — 「앞부분만 무료」로 읽힌다`);
    assert.match(flat, /다음 책부터/, `${name} 이 다음 권의 값을 안 말한다 — 「또 돈 나가나?」가 남는다`);
  }
});

/**
 * 🔴 위 테스트의 **구멍을 막는 자[尺]**. 위는 상수를 손으로 나열한다 — 새 문구 상수를 더하면서
 * 그 목록에 안 넣으면 금칙이 조용히 통과한다. 이 리포가 「한 곳만 안 고쳤다」로 같은 부류
 * 사고를 세 번 겪은 축이다(DEV-LESSONS C27 · ADR-0068 ②가 같은 이유로 상한을 스키마에 맡겼다).
 *
 * 그래서 목록이 아니라 **파일의 문자열 리터럴 전수**를 본다. 주석은 걷어낸다 — 이 파일의
 * 머리 주석이 금칙어를 **금지한다고 적으면서** 포함하고 있어서, 안 걷어내면 자기 자신에
 * 걸린다(`shareButtonLabel.test.ts` 의 `codeOnly` 와 같은 선례).
 */
test("순번 주장 금지 — 상수 목록이 아니라 파일 전수로 막는다 (목록 누락 구멍 차단)", () => {
  const src = readFileSync(new URL("./checkoutProduct.ts", import.meta.url), "utf8");
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
  /* 🔴 **무료 칸 두 줄만 예외**(2026-10-15 편집장). 예외는 **소스 조각 정확 일치**로 연다 —
     부분 일치로 열면 그 근처에 무엇을 더 써도 통과한다. 문구가 바뀌면 여기가 빨개지고,
     그건 「바뀐 문자열을 다시 승인하라」는 뜻이다(랜딩 쪽 허용 목록과 같은 규율). */
  /* 🔴 **선언 전체를 앵커로 쓰고, 출현이 정확히 1회인지 센다**(2026-10-15 검수 [심각]).
     초판은 **문자열 조각만** 지웠다. `split().join()` 은 **모든 출현**을 지우므로, 그 조각을
     **손목록에 없는 새 상수에 복사**해 넣으면 그대로 초록이었다 — 하필 이 전수 스캔이
     존재하는 이유가 「손목록에 안 넣은 새 상수」를 잡는 것이다. 검수 미끼 셋이 그렇게 샜다
     (`PRODUCT_TAG = <조각>` · `<조각> + ' 선물'` · 주문명 비슷한 함수에서 사용). */
  const ORDINAL_ALLOWED_SOURCE = [
    "export const FREE_BOOK_OFFER_LINE = `첫${NB}권은 끝까지 무료예요. 다음${NB}책부터${NB}${DIGITAL_PRICE_LABEL}.`;",
    "export const CHAT_PAYWALL_FREE_PRICE_LINE =\n  `첫${NB}권${NB}끝까지${NB}무료 · 다음${NB}책부터${NB}${DIGITAL_PRICE_LABEL}`;",
  ];
  let scanned = code;
  for (const allowed of ORDINAL_ALLOWED_SOURCE) {
    const seen = scanned.split(allowed).length - 1;
    assert.equal(seen, 1,
      `허용한 선언이 파일에 ${seen}번 있다(1번이어야 한다) — 0 이면 문구가 바뀐 것이니 목록도 고치고, ` +
      `2 이상이면 **다른 상수에 복사**된 것이라 그쪽은 아무도 안 본다: ${allowed.slice(0, 48)}…`);
    scanned = scanned.split(allowed).join(" ");
  }
  const hit = findSequenceClaim(scanned);
  assert.equal(
    hit,
    null,
    `checkoutProduct.ts 의 **무료 칸 밖** 코드에 순번 주장("${hit}")이 있다 — 상품명·주문명은 두 번째 책의 영수증에도 붙는다`,
  );
});

/**
 * [2026-08-05 편집장 결정 E1] "평생 소장"·"영구 저장"은 **회사 존속을 약속하는 말**이라
 * 우리 통제 밖이고, 서버 밖에 남는 사본도 없다(PDF 저장은 2026-08-04 제거, 되살리지 않기로 확정).
 * 지킬 수 있는 말로 바꿨다 — 되돌아오면 여기서 잡는다.
 * 🔒 이 금지를 풀려면 **다운로드 제공이 먼저**다. 그때는 "소장"이 사실이 되므로 이 테스트를 지운다.
 */
test("결제 카피가 존속을 약속하지 않는다 — '평생/영구'는 지킬 수 없는 말", () => {
  const all = [
    ...CHECKOUT_VALUE_STACK,
    CHECKOUT_VOLUME_PAREN,
    CHECKOUT_VALUE_LINE,
    FREE_BOOK_OFFER_LINE,
    FREE_BOOK_UNAVAILABLE_LINE,
    FREE_BOOK_OPENED_TITLE,
    FREE_BOOK_OPENED_DESC,
    FREE_BOOK_CTA,
    FREE_BOOK_LOGIN_CTA,
  ].join(" / ");
  for (const banned of ["평생", "영구", "영원"]) {
    assert.ok(
      !all.includes(banned),
      `결제 카피에 "${banned}"가 있다 — 회사 존속을 약속하는 말이다. 다운로드를 제공하기 전엔 금지`,
    );
  }
  // 대체 축이 살아 있는지도 함께 잠근다 — 그냥 빼기만 하면 가치 주장이 사라진다.
  assert.ok(all.includes("한 번 결제로 끝"), "구독 아님(일회성) 축이 사라졌다");
  assert.ok(all.includes("다시 읽기 무제한"), "열람 무제한 축이 사라졌다");
});

test("가치 스택: 미제공 항목 미포함 — 언어는 책 생성 시 1개 선택이라 '5개 언어'는 허위(F3 교훈)", () => {
  const joined = [...CHECKOUT_VALUE_STACK, CHECKOUT_VOLUME_PAREN, CHECKOUT_VALUE_LINE].join(" / ");
  assert.ok(!joined.includes("언어"), "결제 가치 스택에 언어 항목 없음");
  assert.ok(!joined.includes("이메일"), "이메일 발송 문구 없음(F3 재발 방지)");
});

/**
 * 가격 라벨 자체의 형식 계약.
 *
 * 왜 필요한가(reviewer 지적, PR #652): `PaywallGate.test.tsx`는 "버튼 문구가
 * `DIGITAL_PRICE_LABEL`과 같은가"를 재는데, 컴포넌트와 테스트가 **같은 상수를 import**한다.
 * 그래서 라벨 **계산 자체**가 깨지면(예: ICU 없는 환경에서 `toLocaleString`이 구분자를
 * 빼고 "9900"을 돌려주면) 양쪽이 같은 잘못된 값을 공유해 통과한다. 그 층을 여기서 막는다.
 *
 * ⚠️ 가격 숫자를 리터럴로 박지 않는다 — 가격은 바뀔 수 있고, 박으면 값을 바꿀 때마다
 * 테스트가 "틀렸다"고 말한다. 대신 **형식과 파생 관계**를 잠근다: 표기에서 구분자를 떼면
 * 반드시 `DIGITAL_STORY_PRODUCT.price`가 나와야 한다.
 */
test("가격 라벨: ₩ + 천단위 구분 표기이고, 숫자는 price에서 파생된다", () => {
  assert.match(
    DIGITAL_PRICE_LABEL,
    /^₩[0-9][0-9,]*$/,
    "₩ 접두 + 숫자·쉼표만이어야 한다(소수점·공백·다른 통화기호가 끼면 표기가 깨진 것)",
  );
  const digits = DIGITAL_PRICE_LABEL.slice(1).replace(/,/g, "");
  assert.equal(
    digits,
    String(DIGITAL_STORY_PRODUCT.price),
    "라벨의 숫자가 price와 다르다 — 표기가 단일 소스에서 파생되지 않았다",
  );
});

test("가격 라벨: 1000원 이상이면 천단위 구분자가 실제로 들어간다 (ICU 누락 감지)", () => {
  if (DIGITAL_STORY_PRODUCT.price < 1000) return; // 경계 방어: 세 자리 이하면 구분자가 없는 게 맞다
  assert.ok(
    DIGITAL_PRICE_LABEL.includes(","),
    "구분자가 없다 — toLocaleString('ko-KR')이 실환경에서 동작하지 않는다(ICU 미탑재 등). " +
      "이 경우 페이월에 '₩9900'처럼 표시돼도 아무 테스트가 못 잡는다",
  );
});

/* ── 계정 주소 고지 (ADR-0031 §이메일 검증 오타 방어) ────────────────────────────── */

test("계정 주소 고지: 주소가 없으면 아예 걸지 않는다 (빈 줄·undefined 노출 0)", () => {
  assert.equal(checkoutAccountAddress(undefined), null);
  assert.equal(checkoutAccountAddress(null), null);
  assert.equal(checkoutAccountAddress("   "), null, "공백뿐인 주소로 고지가 뜨면 빈 강조가 남는다");
  assert.equal(checkoutAccountAddress(" parent@example.com "), "parent@example.com");
});

test("🔒 계정 주소 고지가 '다른 계정으로 로그인'을 지시하지 않는다 (작업 소실 경로)", () => {
  // 여기서 재로그인을 시키면 지금 만든 이야기가 그 계정에 없어 사라진다(승계는 별도 경로).
  assert.ok(
    !/로그인/.test(CHECKOUT_ACCOUNT_NOTICE_TAIL),
    "재로그인 지시가 들어왔다 — 결제 직전 계정 전환은 진행 중인 이야기를 잃게 만든다",
  );
  assert.match(
    CHECKOUT_ACCOUNT_NOTICE_TAIL,
    /재설정 링크/,
    "주소를 복구와 묶지 않으면 부모가 그 줄을 읽을 이유가 없다",
  );
});

test("🔒 결제 시트가 계정 주소를 실제로 렌더한다", async () => {
  // [2026-08-30 Task 8] 결제 시트가 `PreviewStory` 인라인에서 `components/CheckoutSheet.tsx`로 옮겨졌다(2026-08-30 Task 8 — 챗 페이월이 같은 시트를 써야 해서. 근거는 그 파일 상단 주석).
  const src = readFileSync(new URL("../components/CheckoutSheet.tsx", import.meta.url), "utf8");
  assert.match(src, /checkoutAccountAddress\(user\?\.email\)/, "계정 주소 고지 배선이 사라졌다");
  assert.match(src, /CHECKOUT_ACCOUNT_NOTICE_TAIL/, "문구 단일 소스를 우회했다");
});

/**
 * 🔒 [Q3 페이월 Fix round 1 · Finding 2] OFF 동결 — 이 테스트는 `VITE_CHAT_PAYWALL_Q3`를
 * 켜는 커밋이 나가기 전까지 값이 그대로여야 함을 잠근다.
 *
 * 왜 필요한가: 지금 결제대행사 가맹 심사가 라이브 사이트를 대상으로 진행 중이다. 이전
 * 검증(변형 비교)은 이 세션이 실행하고 지운 임시 파일이라 `npm test`에 아무 흔적도 안
 * 남았다 — 그 뒤 개발자가 문구를 살짝 고쳐도 아무 테스트도 못 잡는다. 리터럴을 여기 얼려
 * 심사 기간 동안의 회귀를 CI가 잡게 한다.
 *
 * 이 파일은 `node --test`(Vite 밖)로 실행되므로 `import.meta.env`가 `undefined`다 —
 * `isChatPaywallCopyEnabled()`가 항상 OFF로 평가되어, 아래 값은 자연히 "플래그 미설정"
 * 경로를 검증한다(`chatPaywallFlag.ts`의 옵셔널 체이닝이 그래서 필요하다).
 *
 * 🔴 [Task 5, 2026-09-04 — 점화 리허설 F1 반영, 위 "해제 조건" 정정] 위 문단은 **틀렸다**,
 * 그것도 이 파일 자신이 254~256번째 줄에서 이미 적어 둔 사실과 모순된 채로 틀렸다.
 * 점화는 커밋 없이 env 전환만으로 일어나므로 "켜는 커밋"은 안 생긴다 — 게다가 설령 그런
 * 커밋이 있다 해도 **이 테스트는 그 순간에도 실패로 알려주지 않는다**: `node --test`는
 * Vite의 `import.meta.env` 치환을 거치지 않아 이 프로세스 안에서는 어떤 `.env`·Vercel
 * 값을 넣어도 `isChatPaywallCopyEnabled()`가 구조적으로 항상 OFF다. 즉 이 assert는
 * `TermsConsent.test.tsx`·`chatPaywallFlow.test.tsx`(F1의 원래 두 사례)처럼 "점화 후
 * 조용히 옛 모델을 계속 확인하다 로컬에서만 터지는" 정도가 아니라, **점화 후에도 절대
 * 터지지 않는다** — 더 조용한 버전의 같은 병이다.
 *
 * → 그래서 해제 조건 문단을 지운다. 이 assert가 실제로 하는 일은 정직하게 "OFF 분기의
 * `SERVICE_DELIVERY_PERIOD_LABEL`·`DETAIL` 리터럴이 이 node 프로세스 안에서 그대로인가"
 * 뿐이고, 그 역할은 점화 이후에도 계속 유효하다(레거시 문장이 실수로 바뀌는 회귀는
 * 여전히 잡는다) — 다만 이름의 "가맹 심사 기간 동안"은 이제 오해를 부르므로 뗀다.
 * ⚠️ **알려진 구멍**: `SERVICE_DELIVERY_PERIOD_DETAIL`의 ON 분기(`ProductInfo.tsx`·
 * `HomePage.tsx`가 실제로 렌더하는 값)를 vitest로 직접 렌더 검증하는 테스트는 이 스윕
 * 시점 기준 **이 리포에 없다**(`checkoutCopySplit.test.ts`류가 위임하는 "vitest 쪽"에
 * 이 두 페이지는 포함돼 있지 않다 — 그쪽은 `CheckoutSheet` variant 분기만 다룬다).
 * `/product`·홈은 토스 심사가 보는 화면이라 공백이 싼 자리는 아니지만, 새 렌더 테스트
 * 추가는 이 태스크의 범위(기존 가짜 해제조건 정정)를 넘어서 손대지 않았다 — 리포트에
 * 별도 항목으로 남긴다.
 */
test("🔒 [OFF 동결] SERVICE_DELIVERY_PERIOD_LABEL·DETAIL이 이 node 프로세스에서 고정된다", () => {
  assert.equal(SERVICE_DELIVERY_PERIOD_LABEL, "결제 즉시");
  assert.equal(
    SERVICE_DELIVERY_PERIOD_DETAIL,
    "결제와 동시에 전체 동화책이 열려요. 삽화 생성까지 통상 5분 이내에 완료됩니다.",
  );
});

test("무료 열림 문구 — 「그림이 뒤따른다」는 말을 비울 수 없다", () => {
  /* (조립식 단정은 **지웠다** — `FREE_BOOK_OPENED_LINE` 이 두 토막에서 **파생**돼 항진식에
     가까웠고, 그 상수 자체가 비테스트 소비처 0건이라 삭제했다. 검수 지적 · 커널 P1.) */
  assert.ok(FREE_BOOK_OPENED_TITLE.trim().length > 0, "열렸다는 말이 비었다");
  /* 🔴 둘째 토막을 비우지 못하게 한다. 그림은 병렬로 뒤따라 도착하므로, 그 말이 없으면
     빈 그림 자리를 「덜 열렸다」로 읽는다(ADR-0068 — 「끝까지」가 그 결정의 전부다). */
  assert.ok(FREE_BOOK_OPENED_DESC.trim().length > 0, "그림이 뒤따른다는 말이 비었다");
});
