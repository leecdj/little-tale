/**
 * backMatterCopy.ts — 책 뒤 4장을 말하는 **소비자 문구의 단일 소스.**
 *
 * ## 왜 있나 (Task 9 · 2026-10-01)
 *
 * 「낱말놀이 2 + 속마음 질문 2」(`VITE_BOOK_TALK`)가 켜지면 책 뒤 4장의 정체가 낱말놀이 4장에서
 * 낱말놀이 2장 + 속마음 질문 2장으로 바뀐다. 그런데 **그 사실을 파는 화면**(페이월 게이트·
 * 결제 시트·랜딩·상품 안내 페이지)은 전부 따로 "낱말놀이 N장"을 말해 왔다 — 페이월 게이트는
 * `CHECKOUT_VOLUME_PAREN`, 결제 시트·랜딩은 `CHECKOUT_VALUE_STACK_REST`, 상품 안내는
 * `ProductInfo.tsx`에 직접 박힌 문장. 세 곳이 각자 문구를 들고 있으면 플래그 전환 때 한 곳만
 * 고치고 나머지가 "4장"으로 남는 사고가 난다 — 이 파일이 그 세 곳이 공유하는 **숫자**의 원본이다.
 *
 * ## 설계
 *
 * `backMatterCounts`가 유일하게 플래그를 숫자로 바꾼다. 나머지 세 함수(`backMatterParen`·
 * `backMatterItems`·`backMatterTail`)는 그 숫자를 **각자의 문장 틀**에 꽂기만 한다 — 세 화면의
 * 문장 구조(괄호·목록 항목·전자상거래 고지 문장)가 서로 달라 한 문자열을 그대로 재사용할 수
 * 없지만, 숫자가 갈라지는 사고는 `backMatterCounts` 하나로 막는다.
 *
 * ⚠️ **플래그를 직접 읽지 않는다.** `isBookTalkEnabled()`는 호출부가 넘긴다 — 이 파일은
 *    `node --test`로도 돌아서(`backMatterCopy.test.ts`) ON 상태를 **인자로 넣어** 검증해야
 *    한다(`node --test`는 `import.meta.env`가 항상 undefined라 플래그를 자체적으로 못 켠다,
 *    `chatPaywallFlag` 테스트와 같은 제약 — `checkoutProduct.test.ts` 머리 주석 참조).
 *
 * ⚠️ `allImportingTsExtensions`: 이 파일은 node 테스트 대상이라 `@/` 별칭을 못 쓴다
 *    (`docs/superpowers/sdd/.../global-constraints.md` Ruling R1) — 상대 경로 + `.ts`만.
 */
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK, TALK_SLOTS } from "./storyConstants.ts";

/**
 * 항목 안쪽 공백 — `checkoutProduct.ts`의 `CHECKOUT_VOLUME_PAREN`과 같은 이유로 NBSP다.
 * 괄호 전체가 " · " 나열 속 **한 항목**이라 안쪽에서 줄바꿈이 일어나면 "(본문 10장 +" /
 * "낱말놀이 2장 +" / "속마음 질문 2장)"처럼 단어가 세 줄로 쪼개진다(390px 실측 2026-08-05,
 * 그 사고가 이 상수를 만들었다). 한 이름(「속마음 질문」) 안쪽도 같은 괄호 문맥에 사는 동안은
 * 같은 규칙을 받는다 — 밖(목록 항목 `backMatterItems`)에서는 줄바꿈이 항목 경계에서만 일어나면
 * 되므로 일반 공백을 쓴다.
 */
const NB = " ";

/**
 * 책 뒤 두 장의 이름 — 제품에 이름은 **하나**다(Task 6 Ruling R13 · 스펙 §12로 갱신,
 * 편집장 2026-10-01 「교육부록에서 3,4장 이름은 속마음 질문 속마음 질문 이렇게 두자」).
 * §11이 쓰던 옛 이름은 그 절과 함께 **폐기**됐고(`backMatterCopy.test.ts`의 래칫이 소스에서
 * 되살아나는 것을 막는다), 「토론」은 내부 용어로만 남는다.
 * `PageStrip.tsx`의 `talkLabel` 기본값과 **글자 하나까지 같아야 한다** — 두 번째 이름을
 * 만들지 않는다. `backMatterCopy.test.ts`가 그 파일을 읽어 드리프트를 잠근다(리팩터 대신
 * 가드 — PageStrip은 이미 검수를 통과한 파일이라 불필요한 변경을 보태지 않는다).
 */
export const TALK_LABEL = "속마음 질문";

/**
 * 뒤 4장의 구성 — 플래그를 숫자로 바꾸는 **유일한 자리**. 책 길이는 안 바뀐다
 * (`APPENDIX_PAGE_COUNT`는 4 그대로, `TOTAL_BOOK_PAGES` 불변 — ADR·Task 6 결정).
 *
 * ⚠️ ON 쪽 숫자를 여기 박지 않는다 — `storyConstants.ts`의 `WORDPLAY_SLOTS_WITH_TALK`/`TALK_SLOTS`
 *    한 쌍이 리프·진행 바·랜딩 시연과 **같은 숫자**를 보증한다(그 상수 머리 주석).
 */
function backMatterCounts(flagOn: boolean): { wordplay: number; talk: number } {
  return flagOn
    ? { wordplay: WORDPLAY_SLOTS_WITH_TALK, talk: TALK_SLOTS }
    : { wordplay: APPENDIX_PAGE_COUNT, talk: 0 };
}

/**
 * 페이월 게이트(`PaywallGate`)·결제 시트(`CheckoutSheet` → `CHECKOUT_VOLUME_PAREN`)가
 * "{이름}의 책" 뒤에 붙이는 분량 괄호.
 *
 * OFF: `(본문 10장 + 낱말놀이 4장)` — 오늘과 byte-identical(`backMatterCopy.test.ts`가 잠근다).
 * ON:  `(본문 10장 + 낱말놀이 2장 + 속마음 질문 2장)`
 */
export function backMatterParen(flagOn: boolean): string {
  const { wordplay, talk } = backMatterCounts(flagOn);
  const head = `(본문${NB}${STORYBOOK_PAGE_COUNT}장${NB}+${NB}낱말놀이${NB}${wordplay}장`;
  if (talk === 0) return `${head})`;
  /* 이름을 다시 타이핑하지 않는다 — `TALK_LABEL` 안쪽 공백만 NBSP로 바꿔 쓴다(위 `NB` 주석:
     이 괄호 안에서는 이름 **안쪽**도 줄바꿈이 일어나면 안 된다). 리터럴로 적으면 편집장이
     이름을 바꾸는 날 이 한 줄만 옛 이름으로 남는다. */
  return `${head}${NB}+${NB}${TALK_LABEL.split(" ").join(NB)}${NB}${talk}장)`;
}

/**
 * 결제 시트·랜딩 가치 스택(`CHECKOUT_VALUE_STACK_REST`)이 세어 주는 부록 줄(들).
 * ON이면 **두 줄**이 된다 — 호출부가 `...backMatterItems(flagOn)`으로 스택에 펼쳐 넣는다.
 *
 * OFF: `["교육 부록 낱말놀이 4장 — 이 책 전용"]` — 오늘과 byte-identical.
 * ON:  `["교육 부록 낱말놀이 2장 — 이 책 전용", "속마음 질문 2장 — 아이가 들려주는 이야기"]`
 *
 * 🔴 **「교육 부록」을 빼지 말 것**(fix round 1 — 편집장 지적). 장수만 2로 줄 뿐 그 낱말은
 *    OFF 줄과 **같은 자리에 같은 말**로 선다. 유료 화면의 가치 낱말이라 편집장 판정 없이
 *    사라질 수 없고, 두 줄의 문법이 어긋나면 한 줄만 등급이 내려간 것처럼 읽힌다.
 * 🔒 "이 책 전용" 표현 규칙(출처를 "책에 나온"으로 말하지 않는다)은 `checkoutProduct.ts`의
 *    `APPENDIX_WORD_BANNED_PHRASES` 머리 주석 그대로 — 여기서도 지킨다.
 */
export function backMatterItems(flagOn: boolean): string[] {
  const { wordplay, talk } = backMatterCounts(flagOn);
  if (talk === 0) return [`교육 부록 낱말놀이 ${wordplay}장 — 이 책 전용`];
  return [
    `교육 부록 낱말놀이 ${wordplay}장 — 이 책 전용`,
    `${TALK_LABEL} ${talk}장 — 아이가 들려주는 이야기`,
  ];
}

/**
 * `ProductInfo.tsx`(전자상거래법 제13조 상품 안내)의 「본문 N장 + 삽화 N장 + 」 뒤에 붙는 꼬리절.
 * 괄호·목록과 문장 구조가 달라(그 페이지는 "삽화" 항목이 따로 있다) 재사용하지 않고 숫자만 공유.
 *
 * OFF: `낱말놀이 부록 4장` — 오늘과 byte-identical.
 * ON:  `낱말놀이 부록 2장 + 속마음 질문 2장`
 */
export function backMatterTail(flagOn: boolean): string {
  const { wordplay, talk } = backMatterCounts(flagOn);
  if (talk === 0) return `낱말놀이 부록 ${wordplay}장`;
  return `낱말놀이 부록 ${wordplay}장 + ${TALK_LABEL} ${talk}장`;
}

/**
 * 랜딩 섹션 제목(`HomePage.tsx`, 「책을 덮어도, ___」 뒤) — 숫자는 없지만 **이름**은 말한다.
 *
 * ## 왜 있나 (Task 10 · 2026-10-01)
 * 계획서는 이 파일을 HomePage.tsx까지 쓰기로 적어 뒀지만(Task 9 파일 목록), 실제 커밋은
 * 거기 닿지 못했다(`git log -- src/pages/HomePage.tsx` 확인 — backMatterCopy를 만든
 * 3e591678 이후로 그 파일이 한 번도 안 바뀌었다) — 바로 아래 `AppendixDemo`가 속마음 질문을
 * 보여주는데 그 제목이 여전히 "낱말놀이가 남아요"라고만 말하는 간극이 남아 있었다. 이 함수가
 * 그 빠진 자리를 채운다.
 *
 * OFF: `낱말놀이가 남아요.` — 오늘과 byte-identical.
 * ON:  `낱말놀이와 속마음 질문이 남아요.` — §12로 뒤 4장이 **둘 다** 남으므로 둘을 다 말한다
 *      (R13 — 제품 전체에서 이름 하나, `TALK_LABEL`과 같은 말).
 */
export function backMatterHeadline(flagOn: boolean): string {
  return flagOn ? `낱말놀이와 ${TALK_LABEL}이 남아요.` : "낱말놀이가 남아요.";
}
