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
export const TALK_LABEL = "대화 카드";

/**
 * 자리가 모자랄 때만 쓰는 **짧은 형**(랜딩 여정 레일의 알약).
 *
 * 🔴 이름을 둘로 늘리는 것이 아니다 — 제품의 이름은 `TALK_LABEL` 하나이고, 이것은 그 이름이
 *    **물리적으로 안 들어가는 칸**에서 쓰는 표기다. 폰(390px)에서 알약 넷이 폭을 나눠 가지면
 *    「속마음 질문」이 `truncate`에 걸려 **「속마음 …」**으로 잘렸다 — 말줄임표는 고장처럼 읽힌다.
 *    잘린 글자보다 **일부러 줄인 글자**가 낫다는 판단(편집장 확인 2026-10-05).
 *
 * ⚠️ 쓸 수 있는 자리는 **글자 수가 칸을 넘는 곳뿐**이다. 결제·제품 안내·책 안 쪽 표시처럼
 *    자리가 있는 곳에서 이걸 쓰면 그 순간 이름이 두 개가 된다(R13 위반).
 * ⚠️ 읽어 주는 쪽(스크린 리더)에는 **긴 이름이 간다** — 레일 옆 `sr-only` 목록이 `title`을
 *    그대로 읽는다(`AppendixDemo`의 sr 블록). 눈으로만 줄이고 귀로는 안 줄인다.
 */
export const TALK_LABEL_SHORT = "대화 카드";

/**
 * **영어 책**에서 이 장을 부르는 이름 — 제품이 실제로 종이 위에 찍는 글자다
 * (`TalkPage.tsx`의 `T.mark`, 영어 분기. 라이브 영어 샘플북 쪽 꼬리가 「Heart talk 1 / 4」).
 *
 * ## 왜 여기 있나 (2026-10-07)
 * 영어 저작이 48/48이 되면서 **랜딩 시연의 영어 바퀴도** 속마음 질문 두 장을 보여 주게 됐고
 * (`AppendixDemo`의 `PACK_EN_MIXED`), 그 레일 알약이 장 이름을 적어야 한다. 그 자리에
 * `"Heart talk"`를 리터럴로 적으면 제품에 **영어 이름이 둘** 생긴다 — `TALK_LABEL`을
 * 한곳에 모은 것과 같은 이유로 여기 둔다.
 *
 * 🔴 **`TALK_LABEL`의 번역이 아니다.** 한국어 이름은 「속마음 질문」이고 영어 이름은
 *    「Heart talk」다 — 둘 다 **그 언어의 제품 문자열**이지, 한쪽이 다른 쪽에서 파생되지 않는다.
 *    (그래서 `TALK_LABEL_SHORT` 같은 「자리가 모자랄 때의 표기」와도 성격이 다르다.)
 * ⚠️ `TalkPage.tsx`는 **리팩터하지 않았다** — 이미 검수를 통과한 파일이라 불필요한 변경을
 *    보태지 않는다. 대신 `backMatterCopy.test.ts`가 그 파일을 읽어 드리프트를 잠근다
 *    (`TALK_LABEL`↔`PageStrip.tsx` 가드와 같은 수법).
 */
export const TALK_LABEL_EN = "Talk card";

/**
 * 뒤 4장의 구성 — 플래그를 숫자로 바꾸는 **유일한 자리**. 책 길이는 안 바뀐다
 * (`APPENDIX_PAGE_COUNT`는 4 그대로, `TOTAL_BOOK_PAGES` 불변 — ADR·Task 6 결정).
 *
 * ⚠️ ON 쪽 숫자를 여기 박지 않는다 — `storyConstants.ts`의 `WORDPLAY_SLOTS_WITH_TALK`/`TALK_SLOTS`
 *    한 쌍이 리프·진행 바·랜딩 시연과 **같은 숫자**를 보증한다(그 상수 머리 주석).
 */
/* 🔴 [2026-10-09 편집장 «실제 책에서도 낱말 부록 2장은 없앤다»] ON 뒤장 = **속마음 질문 2장뿐**(PreviewStory `talkOnlyBack`).
   그래서 ON의 낱말놀이 수는 0이고, 아래 문장 틀은 0일 때 낱말놀이 절을 **통째로 뺀다**(«낱말놀이 0장»을 말하지 않는다).
   OFF(롤백 경로)는 종전 낱말놀이 4장 — byte-identical. 옛 책(속마음 질문이 안 서는 책)이 받는 낱말놀이 4장은
   «파는 문구»가 아니라 이미 산 책의 보존이라 여기서 세지 않는다. */
function backMatterCounts(flagOn: boolean): { wordplay: number; talk: number } {
  return flagOn
    ? { wordplay: 0, talk: TALK_SLOTS }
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
  const head = wordplay > 0
    ? `(본문${NB}${STORYBOOK_PAGE_COUNT}장${NB}+${NB}낱말놀이${NB}${wordplay}장`
    : `(본문${NB}${STORYBOOK_PAGE_COUNT}장`;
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
    ...(wordplay > 0 ? [`교육 부록 낱말놀이 ${wordplay}장 — 이 책 전용`] : []),
    `${TALK_LABEL} ${talk}장 — 아이가 들려주는 이야기`,
  ];
}

/**
 * 챗 페이월 값 목록 전용 — 같은 숫자를 **명사 한 줄**로 센다
 * (편집장 확정 2026-10-06 「안 B — 명사만」, 목업 셋 비교 후).
 *
 * ## 왜 `backMatterItems`와 따로 있나
 *
 * 둘은 **같은 숫자를 다른 문장 틀에 꽂는다** — 이 파일 머리 주석이 말하는 그 구조다.
 * 숫자가 갈라질 길은 여전히 없다(둘 다 `backMatterCounts` 하나를 통과한다).
 * 달라지는 건 틀뿐이다:
 *
 *   `backMatterItems`     → 두 줄, 각 줄에 「교육 부록」·「이 책 전용」 같은 **설명절**
 *   `backMatterNounItem`  → 한 줄, 설명절 없이 **무엇을 받는지만**
 *
 * ## 「교육 부록」·「이 책 전용」이 여기엔 없는 이유
 *
 * 🔴 fix round 1에서 편집장이 **빼지 말라고 지적**했던 바로 그 낱말들이다.
 *    그 지적의 조건은 「편집장 판정 없이 사라질 수 없다」였고 — **2026-10-06에 그 판정이 났다.**
 *    목업 셋(설명절 2단 / 명사만 / 이모지 묶음)을 렌더해 보여 드렸고 편집장이 「안 B — 명사만」을
 *    골랐다. 즉 이건 누락이 아니라 **대체된 결정**이다.
 *    ⚠️ [2026-10-07 갱신] 처음 적용 범위는 **챗 페이월 값 목록 하나**였다. 그 뒤 편집장이
 *       **랜딩도 같은 네 줄로** 정리하라고 판정해(`LANDING_VALUE_STACK` 머리 주석) 이 함수의
 *       소비처가 둘이 됐다 — 챗 페이월 + 랜딩. **레거시 시트(`PreviewStory` →
 *       `CHECKOUT_VALUE_STACK`)만** 여전히 `backMatterItems` 두 줄이고 그 낱말들을 달고 있다
 *       (플래그 OFF 롤백 경로라 byte-identical이 계약 — `checkoutCopySplit.test.ts`).
 *
 * ## 단위가 「장」이 아니라 「쪽」인 이유
 *
 * 같은 판정에서 본문도 「페이지」→「쪽」으로 통일했다(책을 세는 우리말이고 더 짧다).
 * 한 목록 안에서 본문만 「쪽」이고 부록만 「장」이면 두 가지를 세는 것처럼 읽힌다.
 * ⚠️ 페이월 **게이트**(`backMatterParen` → `CHECKOUT_VOLUME_PAREN`)는 「장」 그대로다 —
 *    다른 컴포넌트(`PaywallGate`)이고 같은 화면에 함께 뜨지 않는다. 섞어 쓰지 말 것.
 *
 * ## 공백이 NBSP인 이유
 *
 * 소비처(`CheckoutValueStack`)가 `break-keep`으로 렌더한다 — 한국어에서 이건 **공백에서만**
 * 줄을 끊는다는 뜻이다. 항목 **안쪽**이 일반 공백이면 「속마음 질문 / 2쪽」처럼 낱말 하나가
 * 혼자 다음 줄로 떨어진다. 그래서 안쪽은 NBSP고, **쉼표 뒤 하나만 일반 공백**이다 —
 * 끊길 자리를 우리가 고른다. (같은 사고 2026-08-05 · `paywallCopy.ts` 주석)
 *
 * OFF: `낱말놀이 4쪽`
 * ON:  `낱말놀이 2쪽, 속마음 질문 2쪽`
 */
export function backMatterNounItem(flagOn: boolean): string {
  const { wordplay, talk } = backMatterCounts(flagOn);
  const head = `낱말놀이${NB}${wordplay}쪽`;
  if (talk === 0) return head;
  const talkPart = `${TALK_LABEL.split(" ").join(NB)}${NB}${talk}쪽`;
  return wordplay > 0 ? `${head}, ${talkPart}` : talkPart;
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
  return wordplay > 0 ? `낱말놀이 부록 ${wordplay}장 + ${TALK_LABEL} ${talk}장` : `${TALK_LABEL} ${talk}장`;
}

/**
 * 랜딩 섹션 제목(`HomePage.tsx`) — **두 절을 통째로** 돌려준다.
 *
 * ## 왜 있나 (Task 10 · 2026-10-01)
 * 계획서는 이 파일을 HomePage.tsx까지 쓰기로 적어 뒀지만(Task 9 파일 목록), 실제 커밋은
 * 거기 닿지 못했다(`git log -- src/pages/HomePage.tsx` 확인 — backMatterCopy를 만든
 * 3e591678 이후로 그 파일이 한 번도 안 바뀌었다) — 바로 아래 `AppendixDemo`가 속마음 질문을
 * 보여주는데 그 제목이 여전히 "낱말놀이가 남아요"라고만 말하는 간극이 남아 있었다. 이 함수가
 * 그 빠진 자리를 채운다.
 *
 * ## 왜 **둘째 절만**이 아니라 두 절인가 (Task 17 · 2026-10-01 편집장 확정 문구)
 * 종전에는 첫 절(「책을 덮어도,」)이 HomePage에 리터럴로 서 있고 이 함수가 뒷절만 갈아
 * 끼웠다. ON 제목이 **문장째** 바뀌면서(아래) 그 분담이 깨진다 — 첫 절도 플래그를 타야 하는데,
 * 그걸 HomePage에서 삼항으로 또 가르면 한 문장이 두 파일에 반씩 살게 된다. 그래서 문장 전체를
 * 여기로 들인다. 반환이 **2-튜플**인 것은 화면이 절 경계에서 줄을 끊기 때문이다(HomePage의
 * `block↔inline` 토글 — 폰에서 어절 아무 데서나 감기는 것을 막는 그 파일의 오랜 관례).
 *
 * OFF: `["책을 덮어도,", "낱말놀이가 남아요."]` — 렌더 결과가 오늘과 byte-identical.
 * ON:  `["책이 끝나도,", "아이의 이야기는 계속돼요."]`
 *
 * 🔴 ON 제목은 **장 이름을 더는 세지 않는다**(편집장 2026-10-01). 종전 ON 문구
 *    (「낱말놀이와 속마음 질문이 남아요.」)는 §12의 "뒤 4장이 둘 다 남는다"를 제목이 직접
 *    말하게 한 것이었는데, 그건 **목차를 제목 자리에서 읽어 주는 꼴**이라 바로 아래 시연이
 *    이미 하는 일과 겹쳤다. 지금 제목이 파는 것은 장의 수가 아니라 **아이의 이야기가 책
 *    다음에도 이어진다**는 약속이고, 구성(낱말놀이 2 + 속마음 질문 2)은 시연·결제 문구
 *    (`backMatterParen`·`backMatterItems`·`backMatterTail`)가 계속 정확히 센다.
 *    그래서 이 함수만 `TALK_LABEL`을 안 쓴다 — 이름이 갈린 것이 아니라 **세는 자리가
 *    아닌 것**이다.
 */
export function backMatterHeadline(flagOn: boolean): readonly [string, string] {
  return flagOn ? ["책이 끝나도,", "아이의 이야기는 계속돼요."] : ["책을 덮어도,", "낱말놀이가 남아요."];
}
