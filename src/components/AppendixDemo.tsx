import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ChevronDown, Play, Volume2 } from 'lucide-react';
import { DemoLangSwitch, type DemoLang } from '@/components/ui/DemoLangSwitch';
import {
  DEMO_BEATS,
  DEMO_CHOICES,
  DEMO_CHOICES_MIXED,
  DEMO_QUOTE,
  DEMO_STAGE_WORDS,
  DEMO_STAGE_WORDS_MIXED,
  DEMO_TALK,
  DEMO_TALK_MORE,
  DEMO_WORD,
  DEMO_WORD_MIXED,
  appendixArtSrc,
  type DemoWord,
} from '@/lib/appendixDemoBeats';
import { bookQuoteFor, clozeFor } from '@/lib/appendix/bookQuote';
import {
  DEMO_BEATS_EN,
  DEMO_CHILD_REPLY_EN,
  DEMO_CHOICES_EN,
  DEMO_QUOTE_CAPTION_EN,
  DEMO_MORE_LABEL_EN,
  DEMO_QUOTE_EN,
  DEMO_RHYME_CUE_EN,
  DEMO_RHYME_EN,
  DEMO_STAGE_WORDS_EN,
  DEMO_TALK_EN,
  DEMO_TALK_MORE_EN,
  DEMO_WORD_EN,
  DEMO_WORD_MIXED_EN,
  DEMO_CHOICES_MIXED_EN,
  DEMO_STAGE_WORDS_MIXED_EN,
  DEMO_QUOTE_MIXED_EN,
  DEMO_QUOTE_CAPTION_MIXED_EN,
} from '@/lib/appendixDemoBeats.en';
import { pieceColor } from '@/lib/rewardPieces';
import { journeyArtSrc } from '@/lib/appendix/wordArt';
import {
  PAGE_SHELL_DEMO,
  PAGE_SHELL_DEMO_LEFT,
  PAGE_SHELL_DEMO_RIGHT,
} from '@/components/book/pageShell';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { BrandFace } from '@/components/ui/BrandFace';
import { Lines, talkPageCopy } from '@/components/talk/TalkPage';
import type { TalkItem } from '@/lib/talk/talkTypes';
import { lineToText } from '@/lib/talk/fillHero';
import { resolveTalkBook } from '@/lib/talk/resolveTalkBook';
import { TALK_BOOKS_EN } from '@/content/talk/en';
import { sampleBookById } from '@/lib/sampleBooks';
import { isBookTalkEnabled } from '@/lib/bookTalkFlag';
import { TALK_SLOTS, WORDPLAY_SLOTS_WITH_TALK } from '@/lib/storyConstants';
import { TALK_LABEL, TALK_LABEL_SHORT, TALK_LABEL_EN } from '@/lib/backMatterCopy';

/**
 * 랜딩 "낱말놀이 시연" — 책 뒤에 붙는 부록이 무엇을 하는 물건인지 **재생해서 보여준다.**
 *
 * 네 비트 = 듣고 찾기 → 뜻 알기 → 글자 쌓기 → 질문하기 (= 부록 **네 장 전부**, 2026-08-06).
 *
 * 🔴 **`VITE_BOOK_TALK` ON이면 한국어 바퀴가 「속마음 질문 2 + 낱말놀이 2」가 된다**
 *    (Task 10 · 스펙 §12 → **§13.1로 순서 역전**, Task 18). 네 비트의 **앞 둘이 속마음 질문**
 *    (소원 · 내 마음)이고 뒤 둘이 종전 낱말놀이 "듣고 찾기 → 뜻 알기"다 — 책 뒤 4장의 실제
 *    순서와 같아야 한다(시연이 제품과 다른 순서를 보여주면 그게 광고다).
 *    ON 경로에서 사라지는 것은 낱말놀이 3·4장("글자 쌓기 · 질문하기")이고 그 둘은 OFF와
 *    **영어 바퀴**만의 이야기가 된다. 토론 콘텐츠는 **랜딩이 여는 샘플북**(`magic-s0B`)의
 *    저작 문항을 그대로 참조하고
 *    (복제 0), 영어 바퀴(`PACK_EN`)는 플래그와 무관하게 손대지 않는다 — 영어 책은 런칭 때
 *    토론이 숨고 낱말놀이 그대로이기 때문이다(스펙 §9, `PACK_KO_MIXED` 머리 주석에 근거를
 *    다시 적어 뒀다). OFF는 이 문서가 설명하는 종전 동작 그대로 byte-identical이다
 *    (`AppendixDemo.test.tsx`가 안 바뀐 채로 계속 통과하는 것이 그 증거).
 *
 * 🔴 **형식 = 실제 제품의 펼침**(편집장 지시 2026-08-06 — "실제 UI 그대로, 양쪽 페이지로").
 *    데스크탑 부록은 한 펼침이 **왼쪽 종이 = 무대(여정 레일·삽화·낱말) / 오른쪽 종이 = 활동 장**
 *    이다(`appendixPages.tsx`의 `buildAppendixLeaves` — "왼쪽 = 무대, 오른쪽 = 그 슬롯").
 *    이 시연이 그 펼침을 그대로 세운다. 종이는 같은 셸에 **색만 다르다** — 본문·부록은 크림,
 *    여기는 흰 종이(`pageShell.ts`의 `PAGE_SHELL_DEMO`, 편집장 지시 2026-09-04).
 *    종전의 단일 카드(낱말 칩 + 무대 교체)는 "교육이 된다"가 구조로 안 읽혀 반려됐다.
 *
 * 🔴 **표면은 제품보다 앞서간다**(편집장 지시 2026-08-06 2차 — "실제 부록과 같을 필요는 없어,
 *    부록도 디자인 개선할 거라"). 구조(펼침·레일·무대·활동)는 제품을 따르되, 마감은 랜딩이
 *    개선 방향을 먼저 세운다: **두꺼운 색 테두리 + 옅은 채움 조합 금지**(편집장 "촌스러움" 판정),
 *    베벨(inset) 그림자 금지. 상태는 테두리가 아니라 **채움 강도**로 말하고, 무지개 정체성은
 *    작은 점·배지에만 남긴다. 색은 여전히 조각 토큰만(`pieceColor` — 새 hex 0).
 *
 * 🔴 **채팅 시연(`ChoiceDemo`)과 축이 달라야 한다**(편집장 결정 1-B, 2026-08-06 유지).
 *    채팅은 **세로로 자란다**(버블 → 카드 → 결과가 아래로 쌓인다). 여기는 **책이 제자리에서
 *    장을 넘긴다** — 펼침 틀은 고정이고 종이 위 내용만 갈아 끼워진다. 그래서 지면 높이가
 *    고정이다(넓은 화면은 `h-[400px]`, 좁은 화면은 활동의 `min-h`). 내용마다 키가 출렁이면
 *    "종이"가 깨진다. ⚠️ 종전에는 네 장을 `absolute`로 겹쳐 두고 불투명도만 바꿨는데,
 *    그 겹침이 전환 순간의 유령 글자를 만들어 폐기했다(`ActivityPane` 주석).
 *
 * 🔴 **무엇이 제품 자산이고 무엇이 랜딩 카피인지** — 이 경계를 흐리면 시연이 광고가 된다.
 *    - 제품 자산(원본 대조 테스트가 잡는다): 낱말·뜻·음절·보기 3장·책 문장·쪽수·부모 질문·
 *      비트 안내문·장 이름. 값은 `appendixDemoBeats.ts`, 그림은 `public/assets/appendix/`.
 *    - 제품 구조(코드가 원본): 쪽 머리글(쪽수 + 장 이름 — `AppendixSlotPage`), 여정 레일·무대
 *      칩의 무지개 테두리(`AppendixStage` — 색은 `pieceColor` 같은 함수), 여정 삽화(`journeyArtSrc`).
 *      번호는 보여주는 네 장 기준 연속 위치다 — 근거는 `PageHeader` 주석.
 *    - 랜딩 카피(제품이 만드는 문장이 아닌 것, 여기서 쓴 것): 질문하기 장의 **아이 대답
 *      버블 한 줄**("찾았다! …" — 편집장 지시의 경험 연출, 경계 상세는 `TalkBeat` 주석)과
 *      "다른 낱말은 이런 질문이 돼요" 안내 한 줄. 금지어 가드는 `appendixDemoBeats.test.ts`가
 *      이 파일의 렌더 리터럴을 훑는다.
 *
 * 🔴 부록 낱말의 출처를 "책에 나온"으로 말하지 말 것 — 허위 표시다. 금지어 원본은
 *    `checkoutProduct.ts`의 `APPENDIX_WORD_BANNED_PHRASES`, 가드는 `appendixDemoBeats.test.ts`.
 *
 * ⚠️ 여정 서사(`appendixJourney.ts`의 narration)는 **일부러 안 가져온다** — 서사는 아이 이름
 *    자리를 전제로 저작되는데 랜딩엔 이름이 없다. 실제로 옛 슬롯 5 서사는 이름 없이 렌더하면
 *    비문이 됐다("다섯 낱말이 것이 되었어요"). 쪽 머리글(쪽수 + 장 이름)이 제품 오른쪽 종이의
 *    머리글이고, 그것만으로 위치는 선다.
 *
 * ⚠️ 자동 재생인 이유는 `ChoiceDemo`와 같다 — 클릭을 요구하면 대부분 누르지 않아
 *    시연이 없는 것과 같아진다. (a) 뷰포트에 들어와야 시작하고 (b) **끊기지 않고 계속
 *    돈다**(편집장 지시 2026-08-30 — "시연은 끊기면 안 돼, 계속 쭉 이어져야 해". 네 번째
 *    장 다음은 첫 장이다) (c) reduced-motion이면 네 장을 정지 상태로 편다.
 *    🔴 종전엔 **한 바퀴 돌고 멈췄다** — WCAG 2.2.2(5초 넘게 자동 갱신되는 콘텐츠엔 멈출
 *       수단이 있어야 한다)를 "정지 버튼 대신 스스로 멈춘다"로 풀었던 설계다. 무한 반복이
 *       되면서 그 수단은 **reduced-motion 하나만 남았다**(위 (c) — 그 분기가 정지 화면이다).
 *       정지 버튼은 편집장이 반려한 자리이므로 되살리지 않는다. 되돌릴 일이 생기면 이 셋의
 *       관계부터 읽을 것: 무한 반복 · 정지 버튼 없음 · reduced-motion 정지 화면.
 *
 * ⚠️ **펼침은 888px부터**다(편집장 결정 D1-A, 2026-08-06). 지면 한 장의 폭은
 *    `(min(840, 화면폭 − 48)) ÷ 2`라 설계 기준 420px가 되려면 화면이 888은 돼야 한다.
 *    종전 전환점 `sm`(640)에서는 640~888 구간의 지면이 296~420px였고, 그 폭에서 낱말 칩이
 *    두 줄로 깨지고 예시 질문 끝이 잘렸다(700px 실촬영). 그 아래는 **한 장짜리 지면**이
 *    레일·삽화·낱말·활동을 세로로 쌓는다 — 종전처럼 왼쪽 종이를 통째로 감추면 이 섹션의
 *    그림이 폰에서 0장이 된다. 제품 부록(`MobileAppendixLeaf`)이 폰에서 삽화를 접는 것과
 *    갈리는 이유는 그쪽 페이지가 정사각 고정이라 넘치기 때문이고, 랜딩은 세로로 자랄 수 있다.
 */

/**
 * 한 비트(장 하나)에 주는 시간.
 * 종전 2.0초에서 늘렸다 — 쪽 머리글(쪽수·장 이름)이 생겨 비트마다 읽을 것이 한 줄 늘었다.
 */
const BEAT_MS = 2400;

/**
 * 🔴 **마지막 장(질문하기)만 더 오래 머문다** — 편집장 신고 2026-08-30:
 * "마지막 «이런 질문이 있어요»가 읽히기도 전에 바로 첫 번째로 넘어간다, 너무 빠르게."
 *
 * 이 장에만 블록이 하나 더 있고, 그 블록은 **일부러 늦게 온다**(`transitionDelay: 550ms` —
 * 아이 버블과 한 덩어리로 읽히지 않게 편집장이 지시한 시간차). 그래서 다 뜨는 시각이 다르다:
 *   · 보통 장 — step 2가 1,350ms → 비트 끝(2,400)까지 **1,050ms** 읽을 시간
 *   · 마지막 장 — 1,350 + 지연 550 + 전환 300 = **2,200ms**에 다 뜬다 → 남는 시간 **200ms**
 *
 * 🔴 이건 무한 반복으로 바뀌면서 **생긴** 결함이다. 종전엔 마지막 장에서 시연이 **스스로
 *    멈췄으므로**(한 바퀴 설계) 읽을 시간이 무한이었고, 그래서 지연을 넣어도 아무 대가가
 *    없었다 — 그 전제를 적어 둔 주석이 아직 이 파일 아래쪽에 남아 있다("마지막 비트는 step 2
 *    이후로 타이머가 없어"). 반복이 되면서 그 문장이 거짓이 됐고 200ms만 남았다.
 *    **전제를 뒤집는 변경은 그 전제에 기대던 값을 같이 고쳐야 한다.**
 *
 * 값의 근거 = 2,200(다 뜨는 시각) + 1,050(보통 장과 같은 읽을 시간) + 1,550(늘어난 세 줄:
 * 머리말 + 질문 둘) ≈ **4,800ms**. 한 바퀴는 2.4×3 + 4.8 = 12.0초가 된다.
 * ⚠️ 저 550ms 지연을 건드리면 이 값도 같이 다시 잰다 — 둘은 한 쌍이다.
 *
 * ⚠️ **이 값은 «자리»에 걸린다, «장»이 아니다**(`LAST.beat` = 배열 마지막). 그래서 플래그 ON
 *    바퀴에서는 §13.1 순서 역전 뒤로 **「뜻 알기」**가 4.8초를 받는다(종전 ON 바퀴에서는 속마음
 *    질문 ②가 받았다 — 거기엔 늦게 오는 블록이 없어 그냥 긴 체류였다). 지연 블록을 가진 장
 *    (`TalkBeat` = 낱말놀이 4장 「질문하기」)은 **ON 바퀴에 아예 없으므로** 이 값의 원래 근거는
 *    OFF·영어 바퀴에서만 성립한다. ON 바퀴의 체류 시간을 다시 고르는 것은 랜딩 리듬 판정이라
 *    (편집장이 실제 렌더를 보고 고른다) Task 18은 숫자를 건드리지 않고 사실만 적어 둔다.
 */
const LAST_BEAT_MS = 4800;
/**
 * 비트 안에서의 단계 시각(ms). 0=머리글·안내문 · 1=판이 깔린다 · 2=결과.
 * 마지막 단계가 ~1초 남는 이유: 결과(고른 카드·채워진 빈칸·완성된 낱말)를 읽을 시간이다.
 */
const STEP_AT = [0, 500, 1350] as const;
/**
 * 🔴 **`DEMO_BEATS.length`로 고정한다 — `pack.beats.length`로 바꾸지 않는다**(Task 10).
 *    이유는 "항상 4"라서가 아니라 **스키마가 4를 강제하기 때문**이다: 섞인(ON) 묶음은
 *    `WORDPLAY_SLOTS_WITH_TALK` + `TalkBook.items`(`talkTypes.ts`의 **2-튜플** · 스펙 §12) = 4이고,
 *    낱말놀이 묶음은 이 파일 자신의 `DEMO_BEATS`가 4개 고정이다. 두 분기가 우연히 같은 수가
 *    아니라 **둘 다 4를 못 벗어나는 자료형**이라 이 상수 하나로 안전하다. (만약 언젠가 문항
 *    수가 바뀌면 `talkTypes.ts`의 튜플 타입부터 깨지므로 그 변경이 여기까지 조용히 새지 않는다.)
 */
const LAST = { beat: DEMO_BEATS.length - 1, step: STEP_AT.length - 1 };

/**
 * 비트 자리 → 여정 삽화 번호. **자리(슬롯 번호)가 아니라 그 장의 정체를 따른다** —
 * 질문하기(슬롯 4)의 그림은 부모와 아이가 같이 책을 보는 **journey-5**다
 * (`appendixJourney.ts`의 `art` 필드와 같은 값·같은 이유 — 슬롯 번호로 유도하면
 * 폐기된 낱말 쓰기용 그림 journey-4가 붙는다). 그래서 여기 못박는다.
 */
const BEAT_ART = [1, 2, 3, 5] as const;

/** 시연 언어 타입은 스위치와 함께 `ui/DemoLangSwitch`로 옮겼다(챗 시연과 공유). 여기서 다시 내보낸다. */
export type { DemoLang };

/**
 * 한 언어분의 시연 자산 묶음.
 *
 * 🔴 **왜 컴포넌트마다 상수를 직접 읽지 않고 이걸 내려 주나**: 언어가 둘이 되는 순간
 *    "어느 장은 한국어, 어느 장은 영어"가 섞일 자리가 생긴다. 묶음 하나를 위에서 정하고
 *    아래로 흘리면 **한 화면 안에서 언어가 갈릴 수가 없다** — 낱말·뜻·문장·질문·장 이름이
 *    전부 같은 객체에서 나온다.
 *
 * 🔴 **`kind`로 갈리는 판별 유니언이다**(Task 10 — `VITE_BOOK_TALK`). ON일 때 한국어 묶음은
 *    **섞인 묶음**(`MixedPack`)이다: 앞 두 비트는 여전히 낱말놀이고 뒤 두 비트가 속마음 질문이다
 *    (스펙 §12 — 책 뒤 4장이 그 비율이다). 그래서 낱말놀이 자산(낱말·보기·음절·책 문장)은
 *    **두 묶음이 공유**하고(`WordplayAssets`), 토론 전용 필드만 `MixedPack`에 더 붙는다 —
 *    `MixedPack` 전용 필드(`talkItems`·`heroName`)를 낱말놀이 경로에서 읽는 사고는 `kind`
 *    판별이 막고, 반대로 섞인 묶음이 낱말 다섯을 못 세우는 사고는 공유 덕에 생기지 않는다.
 */
interface WordplayAssets {
  lang: DemoLang;
  word: { id: string; word: string; gloss: string };
  /** 한국어만 있다 — 영어 사전의 `syllables`는 비어 있고 3장이 다른 놀이다. */
  syllables?: readonly string[];
  choices: readonly DemoWord[];
  stageWords: readonly DemoWord[];
  quote: { before: string; word: string; after: string; page: number };
  quoteCaption: string;
  talk: { label: string; question: string };
  talkMore: readonly { word: string; question: string }[];
  /** `shortTitle`은 좁은 레일에서만 쓰는 표기다 — 자리 문제이지 이름이 둘인 게 아니다. */
  beats: readonly { slot: number; title: string; cue?: string; shortTitle?: string }[];
  /** 마지막 장의 아이 대답 — 랜딩 카피(제품 문장이 아니다). */
  childReply: string;
  /**
   * "이런 질문도 있어요" 머리말 — 이것도 랜딩 카피다.
   * 🔴 **책 안에 있으므로 그 책의 언어를 따른다.** 부록의 선은 «아이가 노는 면은 그 책의
   *    언어, 부모가 조작·결제하는 면은 한국어»인데(`ListenAndFind`의 `lang` 주석), 이 줄은
   *    종이 위 · 영어 문장들 한가운데에 있다. 한국어로 남기면 그 자리에서 고장으로 읽힌다.
   *    (반대로 스크린리더 요약과 언어 스위치는 부모의 면이라 한국어로 남는다.)
   */
  moreLabel: string;
  /** 영어만 — 3장 운 판. 있으면 `RhymeBeat`가 서고, 없으면 `StackBeat`가 선다. */
  rhyme?: { anchor: string; rime: string; answer: readonly string[]; board: readonly string[] };
  rhymeCue?: string;
  /** 스크린리더 요약의 뼈대 문장 — 언어를 타므로 여기서 함께 고른다. */
  sr: { heading: string; wordsLabel: string; meansLabel: string; quoteLabel: string; talkLabel: string };
}

/** 낱말놀이만 도는 묶음 — OFF 한국어 바퀴와 영어 바퀴. */
interface WordplayPack extends WordplayAssets {
  kind: 'wordplay';
}

/**
 * 섞인(ON) 묶음 — **앞 `talkBeats`개가 속마음 질문**, 나머지가 낱말놀이다(스펙 §13.1 순서 역전).
 * **토론 콘텐츠는 그 샘플북의 저작 문항을 그대로 참조한다**(복제 0 — `TALK_DEMO_BOOK` 주석).
 * 한국어 전용이다(스펙 §9 — 영어 책은 런칭 때 토론 숨김, 영어 시연은 그래서 그대로
 * `WordplayPack`으로 남는다 — 아래 `PACK_KO_MIXED`·`pack` 선택 로직 주석 참조).
 */
interface MixedPack extends WordplayAssets {
  kind: 'mixed';
  /**
   * 🔴 [2026-10-07] **`'ko'`가 아니라 `DemoLang`이다.** 영어 책도 속마음 질문 2장을 받게 되면서
   *    (영어 저작 48/48 — `content/talk/en/index.ts`) 섞인 묶음이 두 언어로 선다.
   *    타입을 `'ko'`로 좁혀 두면 영어 묶음이 **타입 단계에서** 못 만들어진다.
   */
  lang: DemoLang;
  /**
   * 토론 비트의 쪽 그림을 꺼낼 **그 책의 쪽들**.
   * 🔴 종전엔 `talkSceneArtSrc`가 `TALK_DEMO_SAMPLE`(한국어 책)을 **모듈 전역에서 직접** 읽었다.
   *    영어 묶음이 생기는 순간 그 배선은 「영어 바퀴에 한국어 책 그림」을 뜻한다 — 그래서
   *    출처를 묶음 안으로 들였다. 묶음 하나가 한 책을 전부 책임진다는 이 파일의 규율 그대로다.
   */
  scenePages: readonly { number: number; imageUrl?: string }[];
  heroName: string;
  /** 그 책의 `items` 그 자체 — 저작이 바뀌면 시연도 같이 바뀐다(드리프트 불가능). */
  talkItems: readonly TalkItem[];
  /**
   * 앞 몇 비트가 속마음 질문인가 — 그 뒤부터가 낱말놀이다(`isTalkBeat`의 경계).
   * 🔴 §13.1 이전에는 이 자리가 `wordplayBeats`(앞에 선 낱말놀이 수)였다. 순서가 뒤집히면서
   *    **경계의 뜻이 반대가 됐으므로 이름도 바꿨다** — 값만 바꾸고 이름을 남기면 다음 사람이
   *    `index >= wordplayBeats`를 그대로 믿는다.
   */
  talkBeats: number;
}

type DemoPack = WordplayPack | MixedPack;

/**
 * 지금 비트가 속마음 질문인가 — 묶음의 종류와 자리 하나로 정해진다(§13.1: **앞** `talkBeats`개).
 * ⚠️ 판별을 이 함수에 **숨기지 않는다**(호출부가 `pack.kind === 'mixed' && …`를 그대로 쓴다):
 *    boolean을 돌려주는 헬퍼로는 TS가 `pack`을 `MixedPack`으로 좁히지 못해, 좁힘이 필요한
 *    자리에서는 조건을 다시 적게 된다. 여기 두는 것은 **경계의 정의**이고, 좁힘이 필요 없는
 *    자리(왼쪽 종이의 낱말 다섯 유무)만 이 함수를 쓴다.
 */
const isTalkBeat = (pack: DemoPack, index: number) => pack.kind === 'mixed' && index < pack.talkBeats;

const PACK_KO: WordplayPack = {
  kind: 'wordplay',
  lang: 'ko',
  word: DEMO_WORD,
  syllables: DEMO_WORD.syllables,
  choices: DEMO_CHOICES,
  stageWords: DEMO_STAGE_WORDS,
  quote: DEMO_QUOTE,
  quoteCaption: `내 책 ${DEMO_QUOTE.page}쪽`,
  talk: DEMO_TALK,
  talkMore: DEMO_TALK_MORE,
  beats: DEMO_BEATS,
  childReply: '찾았다! 폭신폭신 내 베개!',
  moreLabel: '이런 질문도 있어요',
  sr: {
    heading: `책 뒤에 붙는 낱말놀이 ${DEMO_BEATS.length}장`,
    wordsLabel: '이 책 전용 낱말',
    meansLabel: '의 뜻은',
    quoteLabel: '쪽 문장은',
    talkLabel: '마지막 장에서 부모가 건네는 질문은',
  },
};

const PACK_EN: WordplayPack = {
  kind: 'wordplay',
  lang: 'en',
  word: DEMO_WORD_EN,
  choices: DEMO_CHOICES_EN,
  stageWords: DEMO_STAGE_WORDS_EN,
  quote: DEMO_QUOTE_EN,
  quoteCaption: DEMO_QUOTE_CAPTION_EN,
  talk: DEMO_TALK_EN,
  talkMore: DEMO_TALK_MORE_EN,
  beats: DEMO_BEATS_EN,
  childReply: DEMO_CHILD_REPLY_EN,
  moreLabel: DEMO_MORE_LABEL_EN,
  rhyme: { ...DEMO_RHYME_EN, answer: [...DEMO_RHYME_EN.answer], board: [...DEMO_RHYME_EN.board] },
  rhymeCue: DEMO_RHYME_CUE_EN,
  /* 🔴 요약은 **한국어로 읽는다.** 이 시연을 조작하고 결제하는 사람은 한국어 랜딩을 보는
     부모이고, 갈리는 것은 «아이가 노는 면»뿐이라는 선이 부록 전체에 이미 있다
     (`ListenAndFind`의 `lang` 주석 — "아이가 노는 면은 그 책의 언어, 부모가 조작·결제하는
     면은 한국어"). 낱말·문장 값 자체는 영어 그대로 실린다. */
  sr: {
    heading: `책 뒤에 붙는 영어 낱말놀이 ${DEMO_BEATS_EN.length}장`,
    wordsLabel: '이 책 전용 영어 낱말',
    meansLabel: '의 뜻은',
    quoteLabel: '쪽 문장은',
    talkLabel: '마지막 장에서 부모가 건네는 질문은',
  },
};

/**
 * 토론 시연이 세우는 책 — **방문자가 실제로 열 수 있는 샘플북**(Task 17 · 편집장 2026-10-01).
 *
 * 🔴 종전에는 기준형(magic s0A, 목업 v3.3 원본)을 썼는데 그 책은 랜딩 표지 셋에 **없다** —
 *    시연이 보여주는 쪽 그림과 바로 위 섹션이 열어 주는 책이 서로 다른 책이었다. 증거로
 *    신뢰를 만들려는 섹션이 «본 적 없는 책»을 증거로 내미는 상태라, **랜딩 표지 셋 중 한 권**
 *    으로 맞춘다 — 쪽 그림·주인공 이름·저작 문항이 전부 그 책이다.
 * 🔴 **[2026-10-07 편집장] 그 한 권이 `magic-s3B` → `magic-s0B`로 바뀌었다** — 「부록 데모
 *    단어들 다른 편으로 보여주자. 단어가 뿌잉뿌잉 이런 거 이상한 단어가 있어서」. 바꾼 축은
 *    **낱말이 아니라 책**이다(낱말은 선택기 출력이라 손으로 못 고친다 — 근거·실측·고른 책이
 *    하나뿐인 이유는 전부 `appendixDemoBeats.ts`의 `DEMO_WORD_MIXED` 머리 주석).
 *    ⚠️ 그래서 **주인공이 `다인` → `햇살`로, 쪽 그림이 하늘 사탕성 → 마법 숲으로 같이
 *       바뀐다.** 한 바퀴는 한 권이어야 하므로 그게 정상이다.
 * 🔴 **배열 자리로 고르지 않는다**(검수 지적 — `MAGIC_TALK[0]`은 저작 순서가 바뀌면 조용히
 *    다른 책이 된다). `resolveTalkBook`이 그 샘플북의 **산문과 인용문을 대조**해 고른다 —
 *    테마·배경이 같은 후보 중 인용문이 전부 그 책 본문에 있는 하나다(그 함수 주석).
 */
const TALK_DEMO_SAMPLE = sampleBookById('magic-s0B');
const TALK_DEMO_BOOK = TALK_DEMO_SAMPLE ? resolveTalkBook(TALK_DEMO_SAMPLE) : null;

/**
 * 섞인(ON) 바퀴의 낱말놀이 두 비트가 보여줄 책 문장 — **`DEMO_QUOTE`를 베끼지 않는다.**
 *
 * 🔴 **한 책으로 맞춘다**(검수 지적 2026-10-05 — "두 권이 섞여 나간다"). 종전엔 이 바퀴의
 *    낱말놀이 두 비트가 `PACK_KO`(숲속 산책길 「폭신한」)를 그대로 물려받아, 「성 꼭대기의
 *    아기 별」 쪽 그림 옆에 다른 책 문장이 "내 책 1쪽"으로 걸렸다. `DEMO_WORD_MIXED`
 *    (이 바퀴가 실제로 여는 책의 낱말 — `appendixDemoBeats.ts` 주석)로 고쳤으면 문장도 **그
 *    낱말이 든 그 책 문장**이어야 짝이 맞는다.
 * 🔴 **옮겨 적지 않고 그 책 산문에서 직접 뽑는다**(`bookQuoteFor`+`clozeFor` —
 *    `ListenAndFind.tsx`가 실제로 쓰는 그 두 함수, `appendix/bookQuote.ts`). `TALK_DEMO_SAMPLE`은
 *    토론 비트를 위해 이미 들여와 있어 번들 무게가 추가로 들지 않는다 — 문장을 손으로 옮겨
 *    적을 이유가 없다(옮겨 적은 문장은 산문이 바뀌면 조용히 낡는다. 여기는 그 책 자체가 원본
 *    이라 낡을 수가 없다).
 * ⚠️ 못 찾으면 `null`이다 — 아래 `PACK_KO_MIXED`가 그 경우도 fail-closed로 `PACK_KO`에 남는다
 *    (바로 아래 `PACK_KO_MIXED` 주석과 같은 안전망).
 */
const MIXED_QUOTE = TALK_DEMO_SAMPLE
  ? (() => {
      const quote = bookQuoteFor(TALK_DEMO_SAMPLE.pages, DEMO_WORD_MIXED.word);
      return quote ? clozeFor(quote, DEMO_WORD_MIXED.word) : null;
    })()
  : null;

/**
 * 한국어 섞인(ON) 묶음 — **속마음 질문 2비트 + 낱말놀이 2비트**(스펙 §13.1 순서 역전).
 *
 * 🔴 **저작이 아직 없으면 `null`이다.** 그러면 ON에서도 한국어 바퀴가 `PACK_KO`(낱말놀이)로
 *    남는다 — 시연이 죽는 대신 종전 화면이 선다(fail-closed). 그 사고가 조용히 지나가지
 *    않도록 `AppendixDemo.talk.test.tsx`가 «이 묶음이 null이 아니고 그 책이 magic-s0B다»를
 *    잠근다. `MIXED_QUOTE`가 못 찾아도 같은 안전망을 탄다.
 * 🔴 **낱말놀이 자산은 더는 `PACK_KO`에서 오지 않는다**(아래 `word`·`choices`·`stageWords`·
 *    `quote`·`quoteCaption` 재정의). `PACK_KO`는 숲속 산책길 책이고 이 바퀴가 여는 책은
 *    「성 꼭대기의 아기 별」이라 — 낱말놀이 두 비트가 자리만 뒤로 간 "같은 비트"라도 **보여주는
 *    책은 바퀴 전체가 하나여야 한다**(이 파일의 defect 수정 근거, `appendixDemoBeats.ts`의
 *    `DEMO_WORD_MIXED` 주석). `...PACK_KO`는 여전히 깔아 둔다 — `syllables`·`talk`·`talkMore`·
 *    `moreLabel`은 이 바퀴의 낱말놀이 비트(3·4번째 = 듣고 찾기·뜻 알기)가 화면에 못 올린다
 *    (`BeatBody`가 `slot 3`·`slot 4` 분기를 안 타므로 `StackBeat`·`TalkBeat`가 안 선다 — 아래
 *    `beats` 주석). 안 쓰는 자리를 새로 채우면 그게 오히려 "안 쓰인다"는 사실을 가린다.
 * 🔴 **비트 제목은 두 쪽 모두 `TALK_LABEL`**이다(스펙 §12 — 종류별 「우리 책 / 속마음 / 함께」
 *    배지는 UI에서 은퇴했다). 책 안 쪽 배지와 같은 글자이고, 제품에 이름은 하나다(R13).
 * ⚠️ **[2026-10-07 — 이 자리에 있던 「영어는 그대로 둔다」는 끝났다]** 종전 문단은 스펙 §9
 *    (「영어 책: 런칭 때 토론 장 숨김」)을 근거로 **「비대칭은 버그가 아니라 제품의 실제
 *    범위다」**라고 못 박고 있었다. 영어 저작이 48/48이 되면서 그 전제가 사라졌고, 지금은
 *    영어도 섞인 묶음을 세운다 — 근거 전문은 아래 `PACK_EN_MIXED` 머리 주석.
 *    🔴 그래도 **두 묶음을 하나로 합치지는 말 것.** 여는 책이 다르고(한국어 `magic-s0B` /
 *       영어 `adventure-s3B`), 낱말놀이 자산·장 이름·틀 문구가 전부 그 책·그 언어를 따른다.
 */
const PACK_KO_MIXED: MixedPack | null = TALK_DEMO_SAMPLE && TALK_DEMO_BOOK && MIXED_QUOTE
  ? {
      ...PACK_KO,
      kind: 'mixed',
      lang: 'ko',
      /* 주인공은 자리표가 아니라 **그 책의 주인공**이다 — 시연이 여는 책과 같은 이름이어야
         왼쪽 쪽 그림 속 아이와 오른쪽 말풍선의 이름이 한 사람으로 읽힌다. */
      heroName: TALK_DEMO_SAMPLE.heroName,
      /* 쪽 그림의 출처 = **이 묶음이 여는 바로 그 책**(위 `scenePages` 주석). */
      scenePages: TALK_DEMO_SAMPLE.pages,
      talkItems: TALK_DEMO_BOOK.items,
      talkBeats: TALK_SLOTS,
      /* 낱말놀이 두 비트(듣고 찾기·뜻 알기)가 보여줄 자산 — 이 바퀴가 여는 책(`magic-s0B`)의
         것으로 바꾼다. 위 defect 설명 참조. */
      word: DEMO_WORD_MIXED,
      choices: DEMO_CHOICES_MIXED,
      stageWords: DEMO_STAGE_WORDS_MIXED,
      quote: MIXED_QUOTE,
      quoteCaption: `내 책 ${MIXED_QUOTE.page}쪽`,
      /**
       * 🔴 **순서가 책과 같아야 한다**(§13.1): 속마음 질문 2 → 낱말놀이 2.
       *
       * ⚠️ `slot`은 이 묶음에서 **화면에 안 나온다** — 쓰이는 곳은 ①`key` ②`BeatBody`의 활동
       *    분기뿐이다. 화면의 번호(레일 배지 `i + 1` · 꼬리 `index + 1 / 길이` · sr 목록)는
       *    전부 **자리**에서 온다(`RunningHead` 주석의 「연속 위치」 규칙). 그래서 낱말놀이
       *    비트는 `DEMO_BEATS`의 **원래 슬롯 번호(1·2)를 그대로 지고** 뒤로 간다 — 자리를 따라
       *    3·4로 바꿔 쓰면 `BeatBody`의 `slot === 3` 분기가 「듣고 찾기」를 글자 쌓기로 그린다
       *    (실제로 걸릴 함정이라 여기 적어 둔다). 토론 비트의 3·4는 키 충돌만 피하는 값이다.
       */
      beats: [
        ...TALK_DEMO_BOOK.items.map((_, i) => ({
          slot: WORDPLAY_SLOTS_WITH_TALK + i + 1,
          title: TALK_LABEL,
          /* 폰에서 알약 넷이 폭을 나누면 긴 이름이 「속마음 …」으로 잘린다 — 잘린 글자보다
             일부러 줄인 글자가 낫다(근거·제약 = `TALK_LABEL_SHORT` 주석). 넓으면 긴 이름이 선다. */
          shortTitle: TALK_LABEL_SHORT,
        })),
        ...DEMO_BEATS.slice(0, WORDPLAY_SLOTS_WITH_TALK),
      ],
      sr: {
        ...PACK_KO.sr,
        /* 세는 순서도 책과 같다 — 속마음 질문이 먼저다(§13.1). */
        heading: `책 뒤에 붙는 ${TALK_LABEL} ${TALK_DEMO_BOOK.items.length}장 + 낱말놀이 ${WORDPLAY_SLOTS_WITH_TALK}장`,
      },
    }
  : null;

/**
 * 영어 토론 시연이 세우는 책 — **방문자가 실제로 열 수 있는 영어 샘플북**
 * 「The Baby Rabbit's Shiny Stone」(`adventure-s3B`). 한국어가 `magic-s0B` 하나로 맞춘 것과
 * 같은 규율이다(`TALK_DEMO_SAMPLE` 주석) — 시연이 보여 주는 쪽 그림과 바로 위 섹션이
 * 열어 주는 책이 같은 책이어야 한다.
 *
 * 🔴 **코퍼스는 `TALK_BOOKS_EN`이다.** `resolveTalkBook`의 기본 코퍼스는 한국어라, 두 번째
 *    인자를 안 넘기면 영어 책의 인용문이 한국어 코퍼스에서 안 잡혀 조용히 `null`이 된다
 *    (= 영어 바퀴가 종전 낱말놀이 4장으로 남는다. 바로 그게 2026-10-07까지의 상태였다).
 *    소비처 둘(`PreviewStory`·`SampleBookViewer`)이 같은 한 줄을 쓴다 — 거기 주석 참조.
 */
const TALK_DEMO_SAMPLE_EN = sampleBookById('adventure-s3B');
const TALK_DEMO_BOOK_EN = TALK_DEMO_SAMPLE_EN ? resolveTalkBook(TALK_DEMO_SAMPLE_EN, TALK_BOOKS_EN) : null;

/**
 * 영어 섞인(ON) 묶음 — **속마음 질문 2비트 + 낱말놀이 2비트.**
 *
 * ## 🔴 왜 생겼나 (2026-10-07) — 종전 주석이 뒤집혔다
 *
 * 바로 위 `PACK_KO_MIXED` 주석에 **「영어 묶음은 이 변경과 무관하다 — 그대로 둔다 …
 * 비대칭은 버그가 아니라 제품의 실제 범위다」**라고 적혀 있었다. 그 근거는 스펙 §9
 * (「영어 책: 런칭 때 토론 장 숨김」)였고, **그 전제가 끝났다**:
 *   · 영어 속마음 질문 저작이 **48/48권**이다(`npm run talk-content-en` — 위반 0).
 *   · 그래서 `PreviewStory`·`SampleBookViewer` 둘 다 영어 코퍼스를 연다
 *     (`bookLang === "en" ? TALK_BOOKS_EN : undefined`).
 *   · 라이브 실측(2026-10-07): 영어 샘플북 팝업의 쪽 레일이 **「속마음 질문 1·2번째 ·
 *     낱말놀이 3·4번째」**를 그린다. 영어 책은 **이미** 속마음 질문 2장을 받고 있다.
 *
 * 즉 비대칭은 더는 제품의 범위가 아니라 **시연만 낡은 상태**였다 — 그리고 결제 문구는
 * 언어를 안 보고 「속마음 질문 2쪽」을 약속하므로, 시연이 영어에서 그걸 안 보여 주면
 * **파는 것과 보여 주는 것이 어긋난다.** 그래서 영어도 섞인 묶음을 세운다.
 *
 * ## 한국어 묶음과 **다른 점은 둘뿐**
 *
 *   ⑴ **3장이 없다.** 한국어·영어 모두 ON이면 낱말놀이가 앞 두 종류(1·2장)만 남으므로
 *      (`appendixSlotsFor(lang, WORDPLAY_SLOTS_WITH_TALK)` — 「앞에서 자른다」) 영어 전용
 *      3장 «Same sound»(운 모으기)는 **ON 바퀴에 없다.** 아쉽지만 **제품이 그렇다** —
 *      시연이 제품에 없는 장을 보여 주면 그게 광고다. OFF·플래그 전 상태에서는 그대로 산다.
 *      ⚠️ `...PACK_EN`이 `rhyme`·`rhymeCue`를 그대로 물려받는데 **안 쓰인다**(위 이유로
 *         slot 3이 이 묶음의 `beats`에 없다). 한국어 묶음이 `syllables`·`talk`를 안 쓰면서
 *         그대로 둔 것과 같은 판단이다 — 안 쓰는 자리를 새로 채우면 그게 오히려 「안 쓰인다」는
 *         사실을 가린다.
 *   ⑵ **장 이름이 영어다**(`TALK_LABEL_EN` = 「Heart talk」). 제품의 영어 책이 종이에
 *      찍는 바로 그 글자이고(`TalkPage.tsx`의 영어 `mark`), `backMatterCopy.test.ts`가
 *      두 자의 드리프트를 잠근다. 🔴 `TALK_LABEL`(한국어)을 여기 쓰지 말 것 — 영어 종이
 *      한가운데 한국어 이름이 서면 그 자리에서 고장으로 읽힌다(`moreLabel` 주석의 같은 선).
 *      `shortTitle`도 안 준다: 「Heart talk」는 10자라 알약에서 안 잘린다(한국어 「속마음
 *      질문」이 잘려서 짧은 형이 필요했던 것과 사정이 다르다).
 *
 * 🔴 **낱말놀이 두 비트의 자산도 이 책 것이다**(`DEMO_*_MIXED_EN`). `PACK_EN`은 숲 책
 *    (adventure s0A · 「path」)이라 그대로 물려받으면 **두 권이 한 바퀴에 섞인다** —
 *    한국어에서 2026-10-05에 실제로 났던 사고이고, 그 수정 근거가 `DEMO_WORD_MIXED` 주석이다.
 * 🔴 **저작이 없으면 `null`이다** → 영어 바퀴가 `PACK_EN`(낱말놀이 4장)으로 남는다(fail-closed).
 *    `AppendixDemo.talk.test.tsx`가 「null이 아니고 그 책이 adventure-s3B다」를 잠근다.
 * ⚠️ `MIXED_QUOTE`(한국어)처럼 런타임에 `clozeFor`로 만들지 않는다 — 그 함수는 영어에서 늘
 *    `null`이다(가드가 `/[가-힣]/`). 경위·드리프트 방어는 `DEMO_QUOTE_MIXED_EN` 주석.
 */
const PACK_EN_MIXED: MixedPack | null = TALK_DEMO_SAMPLE_EN && TALK_DEMO_BOOK_EN
  ? {
      ...PACK_EN,
      kind: 'mixed',
      lang: 'en',
      /* 주인공은 **그 책의 주인공**이다 — 시연이 여는 책과 같은 이름이어야 왼쪽 쪽 그림 속
         아이와 오른쪽 말풍선의 이름이 한 사람으로 읽힌다.
         💡 이 책의 `heroName`은 「코니」인데 **영어 산문은 그 아이를 「Koni」로 쓴다** — 그래서
            말풍선이 "Then 코니 shouted"가 된다. 시연이 만든 것이 아니라 **라이브 영어 샘플북이
            지금 그렇게 렌더하고 있고**(2026-10-07 실측), 고치는 자리는 여기가 아니라
            `docs/content/sample-books/adventure-s3B.json`(→ `sampleBooks.ts` 생성)이다.
            편집장 판정 대기 — 여기서 「Koni」를 따로 적으면 이름의 원본이 둘이 된다. */
      heroName: TALK_DEMO_SAMPLE_EN.heroName,
      scenePages: TALK_DEMO_SAMPLE_EN.pages,
      talkItems: TALK_DEMO_BOOK_EN.items,
      talkBeats: TALK_SLOTS,
      word: DEMO_WORD_MIXED_EN,
      choices: DEMO_CHOICES_MIXED_EN,
      stageWords: DEMO_STAGE_WORDS_MIXED_EN,
      quote: DEMO_QUOTE_MIXED_EN,
      quoteCaption: DEMO_QUOTE_CAPTION_MIXED_EN,
      /**
       * 순서는 책과 같다(§13.1): 속마음 질문 2 → 낱말놀이 2.
       * ⚠️ 낱말놀이 비트는 `DEMO_BEATS_EN`의 **원래 슬롯 번호(1·2)를 지고** 뒤로 간다 —
       *    자리를 따라 3·4로 바꿔 쓰면 `BeatBody`의 `slot === 3` 분기가 「Listen and find」를
       *    운 모으기로 그린다(한국어 쪽 `beats` 주석과 같은 함정).
       */
      beats: [
        ...TALK_DEMO_BOOK_EN.items.map((_, i) => ({
          slot: WORDPLAY_SLOTS_WITH_TALK + i + 1,
          title: TALK_LABEL_EN,
        })),
        ...DEMO_BEATS_EN.slice(0, WORDPLAY_SLOTS_WITH_TALK),
      ],
      sr: {
        ...PACK_EN.sr,
        /* 🔴 **요약은 한국어다** — 듣는 사람이 한국어 랜딩의 부모라는 이 묶음의 기존 선
           (`PACK_EN`의 `sr` 주석). 장 이름만 영어로 둔다: 화면에 영어로 찍힌 글자를
           한국어로 바꿔 읽어 주면 눈과 귀가 다른 것을 가리킨다. */
        heading: `책 뒤에 붙는 영어 ${TALK_LABEL_EN}(속마음 질문) ${TALK_DEMO_BOOK_EN.items.length}장 + 낱말놀이 ${WORDPLAY_SLOTS_WITH_TALK}장`,
      },
    }
  : null;

/**
 * `talkOnly` — [2026-10-08 랜딩 개편] 책 뒤 질문(속마음 질문)만 보여 준다. 섞인 묶음(플래그 ON)에서
 * 낱말놀이 장(듣고 찾기·뜻 알기)을 빼고, 장 번호 탭(레일)을 감춘다. 두 장 사이를 넘기는 움직임은 그대로.
 * 섞인 묶음이 없는 언어(플래그 OFF·저작 공백)는 종전 바퀴 그대로다.
 */
export const AppendixDemo = ({ talkOnly = false }: { talkOnly?: boolean } = {}) => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [beat, setBeat] = useState(0);
  /** 0=머리글 1=판 2=결과 */
  const [step, setStep] = useState(0);
  /**
   * 시연 언어. **첫 바퀴는 한국어**다 — 랜딩의 주 독자가 한국어 부모다.
   *
   * 🔴 그 다음은 시연이 알아서 갈아 끼운다(2026-09-05 — 위 재생 effect의 «한 바퀴가 끝나면»).
   *    종전엔 이 값이 스위치를 눌러야만 바뀌었고, 그래서 «영어도 된다»는 **두 칸이 서 있는
   *    것만으로** 전달되기를 기대했다. 지면에서 확인해 보니 그 기대가 약하다 — 스위치가
   *    오른쪽 위에 홀로 서 있어 시선이 책으로만 간다. 이제는 안 눌러도 영어판이 지나간다.
   * ⚠️ 그래서 스위치는 조작 대상이면서 **지금 무슨 언어가 도는지 말하는 표시등**이기도 하다.
   *    둘 다 하므로 눈에 들어와야 한다 — `DemoLangSwitch`의 마감이 그 이유로 세졌다.
   */
  const [lang, setLang] = useState<DemoLang>('ko');
  /**
   * 🔴 **ON(`VITE_BOOK_TALK`)이면 두 바퀴가 다 섞인 묶음이 된다.**
   *
   * ⚠️ [2026-10-07 정정] 종전 주석은 **「영어 바퀴는 플래그와 무관하게 항상 `PACK_EN`이다 —
   *    영어 책은 런칭 때 토론이 숨고 낱말놀이 그대로이므로 시연도 같은 비대칭을 보여줘야
   *    정직하다」**였다. 그 전제(스펙 §9)가 끝났다 — 영어 저작 48/48 · 영어 책이 실제로
   *    속마음 질문 2장을 받는다(근거 전문 = `PACK_EN_MIXED` 머리 주석). 지금은 **시연이
   *    낡은 쪽이었고**, 그래서 영어도 같은 분기를 탄다.
   *
   * 🔴 **언어마다 따로 fail-closed다.** 한쪽 저작이 비어 묶음이 `null`이면 **그 언어만**
   *    종전 낱말놀이 바퀴로 남는다 — 한국어가 비었다고 영어까지 되돌리지 않는다.
   *    OFF면 둘 다 종전 묶음 그대로라 **이 줄이 OFF의 모든 문자열을 byte-identical로 지킨다.**
   */
  const talkOn = isBookTalkEnabled();
  const mixedKo = talkOn ? PACK_KO_MIXED : null;
  const mixedEn = talkOn ? PACK_EN_MIXED : null;
  const fullPack: DemoPack = lang === 'en' ? (mixedEn ?? PACK_EN) : (mixedKo ?? PACK_KO);
  const pack: DemoPack =
    talkOnly && fullPack.kind === 'mixed'
      ? {
          ...fullPack,
          beats: fullPack.beats.slice(0, fullPack.talkItems.length),
          /* [2026-10-08 편집장] 랜딩은 한국어 속마음 질문 두 장의 순서를 뒤집는다 — 「너도 친구가 속상해 보인 적
             있어?」(요정을 달래는 장면)가 먼저 와야 Step 1 시연(우는 요정)에서 바로 이어진다. 영어는 그대로. */
          talkItems: lang === 'ko' ? [...fullPack.talkItems].reverse() : fullPack.talkItems,
          sr: { ...fullPack.sr, heading: fullPack.sr.heading.split(' + ')[0] },
        }
      : fullPack;
  /** 바퀴의 마지막 자리 — `talkOnly`면 속마음 질문 ②, 아니면 종전 `LAST.beat`(4장 고정). */
  const lastBeat = talkOnly ? pack.beats.length - 1 : LAST.beat;
  /** 지금 서 있는 바퀴가 섞인 묶음인가 — 라벨·안내가 이 값을 따른다(플래그가 아니라 **실물**). */
  const mixedOn = pack.kind === 'mixed';
  /**
   * 언어 스위치의 접근성 라벨 — ON이면 한국어 반이 더는 낱말놀이가 아니므로 섹션을 가리키는
   * 중립 말로 바꾼다(Task 10). OFF는 오늘 문구 그대로(byte-identical).
   * ⚠️ 플래그가 아니라 **실제로 선 묶음**을 따른다 — 저작이 비어 섞인 묶음이 안 서면
   *    화면은 낱말놀이인데 라벨만 중립어로 남는 거짓이 된다.
   */
  const demoLangAriaLabel = mixedOn ? '책 뒤 시연 언어' : '낱말놀이 시연 언어';
  /**
   * 같은 장을 다시 눌렀을 때도 그 장이 **처음부터** 서게 하는 표식.
   * `beat`만 의존성으로 두면 값이 안 바뀌어 아래 effect가 다시 돌지 않는다.
   */
  const [restart, setRestart] = useState(0);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /**
   * **한 비트만 재생하고, 끝나면 다음 비트를 세운다** — 마지막 장 다음은 첫 장이다.
   *
   * 🔴 종전에는 네 장 × 세 단계를 **마운트 때 통째로** 깔았다(한 바퀴에서 멈추는 설계라
   *    예약 수가 유한했다). 무한 반복에는 그 방식을 못 쓴다 — 예약을 무한히 깔 수는 없다.
   *    대신 **effect가 비트마다 다시 돈다**(`beat`가 의존성). 한 번의 실행이 자기 타이머만
   *    들고, React가 다음 실행 전과 언마운트 때 그 배열을 반드시 정리한다.
   * ⚠️ 옛 주석이 걱정하던 "언마운트 뒤에 예약이 더 생겨 정리 배열을 빠져나간다"는 예약을
   *    타이머 **콜백 안에서** ref 배열에 밀어 넣을 때 생기는 일이다. 여기서는 콜백이
   *    state만 건드리고 예약은 언제나 effect 본문에서만 생기므로 그 자리가 없다.
   */
  useEffect(() => {
    if (!inView || reduced) return;
    const timers = [
      // 비트 안의 단계. 첫 단계(STEP_AT[0] = 0)는 예약이 아니라 이미 서 있다.
      ...STEP_AT.slice(1).map((at, i) => window.setTimeout(() => setStep(i + 1), at)),
      // 비트가 끝나면 다음 장으로. `%`가 네 번째 다음을 첫 장으로 감는다.
      // 마지막 장은 더 머문다 — 늦게 오는 블록을 읽을 시간이다(위 `LAST_BEAT_MS`).
      window.setTimeout(() => {
        /**
         * 🔴 **한 바퀴가 끝나면 언어를 갈아 끼운다**(편집장 지시 2026-09-05 —
         *    "한국어 시연 끝나면 영어로 바로 넘어가도록"). 한국어 네 장 → English 네 장 →
         *    한국어 … 무한 교대다.
         *
         * 이 자리는 원래 «스위치를 안 누르면 영어판을 아무도 못 본다»를 대비해 아래
         * `onSwitchLang` 주석이 미리 적어 둔 대안이다("자동 교대 — 한 바퀴씩 갈아 끼우기").
         * 계측을 기다리지 않고 켠 이유는 그 전제가 **랜딩에서 눈으로 확인됐기 때문**이다:
         * 스위치가 지면 오른쪽 위에 홀로 서 있어 시선이 책으로만 간다.
         *
         * ⚠️ 언어가 바뀌어도 이 effect는 `lang`을 의존성으로 두지 않는다 — 둘 필요가 없다.
         *    같은 순간 `beat`가 마지막 장에서 0으로 떨어지므로 그것만으로 다시 돈다.
         *    (`setLang`은 함수형 갱신이라 낡은 값을 읽지 않는다.)
         */
        if (beat === lastBeat) setLang((l) => (l === 'ko' ? 'en' : 'ko'));
        setBeat((b) => (b + 1) % (lastBeat + 1));
        setStep(0);
      }, beat === lastBeat ? LAST_BEAT_MS : BEAT_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [inView, reduced, beat, restart, lastBeat]);

  /**
   * 레일을 누르면 **그 장으로 건너뛰고, 거기서부터 계속 흐른다**(편집장 지시 2026-08-30 —
   * "2번째 클릭하면 3번째로 계속 이어져야 하고, 4번째 끝나면 첫 번째로"). 누른 장에서
   * 멈추지 않는다 — 클릭은 재생을 가져가는 것이 아니라 **재생 위치를 옮기는 것**이다.
   *
   * 예약을 여기서 직접 걷지 않아도 된다: `beat`가 바뀌면 위 effect가 다시 돌면서 제 정리가
   * 먼저 실행돼 남은 예약이 사라진다. 같은 장을 다시 눌렀을 때는 `beat`가 그대로라 그
   * 재실행이 안 일어나므로 `restart`를 함께 올린다.
   */
  const pick = (index: number) => {
    setBeat(index);
    setStep(0);
    setRestart((n) => n + 1);
  };

  /**
   * 언어를 바꾼다 — **첫 장부터 다시 편다.**
   *
   * 중간 장에서 갈아타면 «못 본 앞장이 다른 언어로 지나갔다»가 되고, 무엇보다 두 언어가
   * 갈리는 자리(3장)를 못 보고 지나칠 수 있다. 그 장이 이 스위치의 존재 이유다.
   * `restart`를 올려 같은 장을 눌렀을 때와 같은 경로로 재생을 다시 세운다.
   *
   * ⚠️ **누른 뒤에도 자동 교대는 계속 돈다.** 누른 언어로 한 바퀴를 돌고 나면 반대쪽으로
   *    넘어간다 — 레일을 눌렀을 때와 같은 규율이다("클릭은 재생을 가져가는 것이 아니라
   *    재생 위치를 옮기는 것", 위 `pick` 주석). 누른 자리에 재생을 묶어 두면 시연이
   *    거기서 죽고, 그건 이 섹션이 파는 «계속 도는 부록»과 어긋난다.
   */
  const onSwitchLang = (next: DemoLang) => {
    if (next === lang) return;
    setLang(next);
    setBeat(0);
    setStep(0);
    setRestart((n) => n + 1);
  };

  if (reduced) {
    /* 모션을 끄면서 콘텐츠까지 감추면 안 된다 — 그건 정보 손실이다.
       네 장을 세로로 펴서 전부 완성 상태로 보여준다(각 장이 제 종이를 두른다).
       왼쪽 종이(무대)는 뺀다 — 삽화는 장식이고 레일·낱말은 머리글·활동이 다시 말한다.
       🔴 스위치는 여기서도 선다 — 모션을 끈 사람에게 영어판을 감출 이유가 없다. */
    return (
      <div ref={ref} className="w-full max-w-[560px] mx-auto flex flex-col gap-4">
        <DemoLangSwitch ariaLabel={demoLangAriaLabel} lang={lang} onSwitch={onSwitchLang} className="self-center" />
        {pack.beats.map((b, i) => (
          <div key={`${pack.lang}-${b.slot}`} className={cn(PAGE_SHELL_DEMO, 'p-5 sm:p-6')}>
            <RunningHead pack={pack} index={i} />
            <div className="mt-3">
              <BeatBody pack={pack} index={i} step={LAST.step} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /** 주인공 낱말 칩은 첫 장에서 **골라진 순간** 색이 차고 그 뒤로 계속 남는다 — "낱말이 남는다"의 실체. */
  const heroLit = beat > 0 || step >= LAST.step;

  return (
    /* [2026-08-16] 펼침 폭 **840 → 960**(편집장 결정 1-A — "책 모양 자체가 height는 좋은데
       width가 책 안 같게 좀 짧다"). 960 ÷ 2 = 480이라 **한 장이 정확히 정사각**이 된다 —
       제품 부록 페이지가 정사각 고정이므로(`MobileAppendixLeaf` 주석) 랜딩이 제품 판형을
       그대로 세우는 값이다. 실측 840×480 = 1.75:1(한 장 0.875, 세로가 긴 판) → 960×480 = 2:1.
       ⚠️ 정확히 정사각이 되는 것은 **뷰포트 1008px부터**다(섹션 여백 48px). 888~1008 구간은
          폭이 모자라 지금과 같은 모양이고, 그 구간을 위해 키를 줄이지는 않는다(편집장 "height는 좋다").
       ⚠️ 이 `max-w`는 아래 한 장짜리 지면(<888px)도 함께 쓰지만 **폰에서는 아무것도 안 바뀐다** —
          거기서는 언제나 화면 폭이 840보다 좁아 상한에 닿지 않는다. */
    <div ref={ref} className="w-full max-w-[960px] mx-auto">
      {/* ── 언어 스위치 ──────────────────────────────────────────────────────
          🔴 **`aria-hidden` 바깥에 산다.** 아래 두 레이아웃은 전부 `aria-hidden`이고
             그 안엔 초점 가능한 요소를 두지 않는 것이 이 파일의 규율이다(레일 버튼이
             `tabIndex={-1}`인 이유 · WCAG 4.1.2). 이건 **진짜 조작 대상**이라 그 밖에
             서야 하고, 그래서 키보드로도 닿고 낭독도 된다.
          🔴 책 **위에** 놓는다(안이 아니라). 종이 안에 컨트롤이 들어가면 «책의 일부»로
             읽혀 시연이 조작 UI가 된다 — 이 섹션이 파는 것은 인쇄된 부록이다.
          🔴 **가운데 세운다**(편집장 결정 D, 2026-09-05). 종전엔 `ml-auto`로 오른쪽 끝에
             붙어 있었는데, 제목도 책도 가운데라 시선 경로 밖이었다 — 스위치가 있다는 것을
             알아채지 못한다는 지적의 절반이 자리 문제였다. 이제 제목 → 스위치 → 책 순으로
             읽힌다. (나머지 절반은 마감 — `DemoLangSwitch` 주석.) */}
      <DemoLangSwitch ariaLabel={demoLangAriaLabel} lang={lang} onSwitch={onSwitchLang} className="mb-3 spread:mb-4 mx-auto" />
      {/* ── 넓은 화면(≥888px): 펼침 두 장 ────────────────────────────────────
          🔴 전환점이 `sm`(640)이 아니라 **888**이다(편집장 결정 D1-A, 2026-08-06).
             지면 한 장의 폭은 `(min(840, 화면폭 − 48)) ÷ 2`라 420px가 되려면 화면이 888은
             돼야 한다. 640에서 펴던 동안 640~888 구간은 지면이 296~420px였고, 그 폭에서는
             낱말 칩이 두 줄로 깨지고 예시 질문 끝이 `text-ellipsis`로 잘렸다(700px 실측). */}
      {/* [2026-08-14] 펼침 키 **400 → 480px**(편집장 "책 모형이 너무 compact, height 20% 확장").
          400px에서는 펼침이 폭 840 × 키 400 = **2.1:1**이라 책이라기보다 띠에 가까웠고,
          그 키를 나눠 가진 왼쪽 삽화가 380×270(가로로 납작)이 되어 정사각 원본을 좌우로
          잘라 먹고 있었다. 480px에서 삽화는 372×346 ≈ 정사각이라 잘리는 폭이 거의 없다.
          늘어난 80px은 그냥 흘리지 않고 지면 마감에 나눠 준다(아래 p-6·px-7 py-6·gap-4).
          🔴 폰(<888px)은 건드리지 않는다 — 이 블록은 `spread:`(≥888) 전용이고, 아래 한 장짜리
             지면은 세로로 자라므로 같은 문제가 없다. */}
      {/* [2026-10-01 · Task 17] 펼침 키 **480 → 540px**(편집장 「왼쪽 그림 … 좀 크기를 키우고」).
          왜 키를 건드려야 했나: 왼쪽 지면의 세로 예산은 `지면(480) − 패딩(48) − 레일(28) − 간격
          둘(32)`이고, 거기서 **낱말 띠(34)를 빼고 남는 것**이 그림이다. 480에서는 그 셈이
          334px(띠 있는 장) / 386px(없는 장)였고, 네 장을 **같은 크기로 맞추면서 386보다 크게**
          하려면 480 안에서는 산술적으로 불가능하다 — 띠 자리를 늘 비워 두는 순간(위 `WordBand`)
          네 장 전부가 334 쪽으로 내려가기 때문이다. 540이면 네 장 모두 **398px**이 된다.
          🔴 **대가를 적어 둔다**: 960 ÷ 2 = 480이라 한 장이 «정확히 정사각»이던 것이 480×540
             (0.89 — 세로가 긴 판)으로 바뀐다. 그 정사각은 제품 부록 쪽이 정사각 고정인 데서
             온 값이었다(2026-08-16 결정 1-A). 편집장이 가리킨 자는 **그림 크기**였고, 판형과
             그림이 충돌할 때 이번엔 그림을 택했다. 되돌릴 일이 생기면 폭을 1080으로 함께
             키워야 정사각과 그림을 둘 다 얻는다(섹션 안쪽 폭 1052가 상한이라 그 이상은 못 간다).
          ⚠️ 오른쪽 활동 칸도 60px 넉넉해진다 — 3단(머리글/판/꼬리) 구조라 늘어난 키는 판의
             위아래 여백으로 균등히 간다(`ActivityPane`). */}
      <div className="hidden spread:flex items-stretch h-[540px]" aria-hidden>
        {/* 왼쪽 종이 = 무대. 안쪽(책등) 모서리는 **직각** — 두 장이 각자 네 모서리를 둥글리면
            맞닿는 자리에 모래시계 이음매가 생긴다. 실제 책은 책등이 붙는다. */}
        <div className={cn(PAGE_SHELL_DEMO_LEFT, 'w-1/2 rounded-r-none flex flex-col gap-4 p-6')}>
          {!talkOnly && <Rail pack={pack} beat={beat} step={step} onPick={pick} />}
          {/* [2026-08-16] 폭이 960으로 벌어지면서 **삽화 틀에 정사각 상한**을 건다(결정 1-A의 짝).
              종전엔 틀이 지면 폭을 다 써서 370×334(1.11:1)였고 정사각 원본(1024²)을 좌우로 10%
              잘라 먹고 있었다. 960에서는 432×334(1.29:1) = 23% 잘림이 된다 — 폭을 벌린 대가를
              그림이 치르는 구조다.
              `self-center`가 세로 flex의 가로 늘림(stretch)을 끊고, 키는 `flex-1`이 정하며,
              `aspect-square`가 그 키를 폭으로 되돌린다 → 어느 폭에서도 **잘림 0**이고 남는 폭은
              좌우 여백이 된다. 편집장이 "왼쪽 종이는 그대로"라 한 것의 실제 뜻이 이것이다 —
              삽화는 지금 크기 그대로 가운데 서고, 넓어진 것은 여백뿐이다. */}
          <ArtFrame pack={pack} beat={beat} className="min-h-0 flex-1 self-center aspect-square" />
          {/* 속마음 질문 비트에는 낱말 다섯 줄이 없다 — 그 쪽에는 그 개념 자체가 없다(Task 10).
              §12로 ON 바퀴가 섞이면서 판정이 «묶음»이 아니라 **«지금 비트»**가 됐다.
              🔴 [Task 17] 그래도 **자리는 늘 선다**(`WordBand`) — 띠가 통째로 빠지면 위
                 삽화의 `flex-1`이 그 키를 먹어 그 두 장만 그림이 커진다(편집장 지적의 원인). */}
          <WordBand pack={pack} heroLit={heroLit} show={!isTalkBeat(pack, beat)} />
        </div>

        {/* 오른쪽 종이 = 활동 장. 높이는 펼침 틀(h-[480px])이 고정한다 — 장마다 종이 키가
            출렁이면 "책"이 깨진다. */}
        <div className={cn(PAGE_SHELL_DEMO_RIGHT, 'w-1/2 rounded-l-none flex flex-col px-7 py-6')}>
          <ActivityPane pack={pack} beat={beat} step={step} />
        </div>
      </div>

      {/* ── 좁은 화면(<888px): 한 장 ──────────────────────────────────────────
          종전에는 왼쪽 종이를 통째로 감춰 **그림이 한 장도 없었다**. 한 장짜리 지면에 레일·
          삽화·낱말·활동을 세로로 쌓으면 어느 폭에서도 그림이 산다(편집장 결정 D1-A).
          활동에 `min-h`를 주는 이유: 장마다 키가 다르면 카드 전체가 위아래로 출렁인다.

          [2026-08-14] **폰만 10% 압축**(편집장). 실측 629 → 567px(−9.9%). 뺀 자리는 셋:
          지면 패딩 20→16 · 칸 사이 14→12 · 삽화 240→192. `sm:`로 종전 값을 되돌려 두므로
          640px 이상(태블릿 세로 = 같은 한 장짜리 지면)은 **한 픽셀도 안 바뀐다.**
          🔴 활동칸 `min-h-[248px]`은 **손대지 않는다** — 여기가 압축의 유혹이 가장 크지만,
             320px 폭에서 질문하기 장의 내용이 이미 244px다(실측). 248을 내리는 순간 그 폭에서
             장이 넘어갈 때마다 카드가 위아래로 출렁인다. min-h가 막고 있는 게 정확히 그거다. */}
      <div className={cn(PAGE_SHELL_DEMO, 'spread:hidden flex flex-col gap-3 sm:gap-3.5 p-4 sm:p-5')} aria-hidden>
        {!talkOnly && <Rail pack={pack} beat={beat} step={step} onPick={pick} />}
        {/* ⚠️ 삽화 원본은 **정사각(1024×1024)**이다. 좁은 화면에서 가로 띠(610×200 = 3:1)로
            깔았더니 `object-cover`가 위아래를 잘라 인물이 통째로 잘렸다(700px 실촬영).
            지면 폭을 다 쓰지 말고 **정사각 판으로 띄운다** — 카드뉴스 기준의 "카드로 띄운 그림"과
            같은 처리이고, 어느 폭에서도 인물이 온전하다. */}
        <ArtFrame pack={pack} beat={beat} className="mx-auto aspect-square w-full max-w-[192px] sm:max-w-[300px]" />
        {/* [2026-08-14] `max-w-[236px]`(3+2 접기)를 걷어냈다 — 이제 폰에서도 **한 줄**이다.
            이력: 4+1로 접혀 마지막 하나가 홀로 남던 것을 폭으로 묶어 3+2로 만들었었다. */}
        {/* 속마음 질문 비트에는 낱말 다섯 줄이 없다 — 위 데스크탑과 같은 이유(Task 10·§12).
            ⚠️ 여기는 **자리를 안 비워 둔다**(펼침과 다르다) — 폰 삽화는 `max-w`가 정하는
               정사각이라 형제가 하나 줄어도 크기가 안 변한다. 빈 칸만 남을 뿐이라 안 세운다. */}
        {!isTalkBeat(pack, beat) && <StageWords pack={pack} heroLit={heroLit} />}
        {/* [2026-08-14] `flex flex-col` 추가 — **폰에서만 활동이 위에 붙어 있던 버그**(편집장 지적).
            `ActivityPane`은 "판의 세로 가운데"에 앉도록 `flex-1 justify-center`로 짜여
            있는데(그 판정 근거는 ActivityPane 주석), 이 칸이 flex 컨테이너가 아니라 **일반
            블록**이라 `flex-1`이 풀리지 않았다.
            [2026-08-16] `min-h-[248px]`을 **판으로 내렸다**(결정 3-A) — 폰에도 장 이름이 서면서
            이 칸의 키 = 이름 + 판 + 0이 됐다. 바닥값을 바깥에 두면 이름 높이만큼 판이 줄어
            글자 쌓기가 더 눌린다. 바닥값은 판이 들고, 이름은 그 위에 얹힌다. */}
        {/* [2026-08-16 2차] 낱말 줄 ↔ 장 이름 사이만 벌린다(편집장 "5개 낱말과 헤드라인 공백이
            너무 작아 너무 가깝다"). 지면의 `gap-3`(12px)은 그대로 두고 **이 칸에만** margin을
            얹는 이유: gap을 키우면 레일↔삽화·삽화↔낱말까지 같이 벌어지는데, 그 위쪽은
            "낱말 5개까지는 그대로"라 손대면 안 되는 구간이다. 12 → **28px**(폰).
            여기가 무대(위)와 활동(아래)이 갈리는 자리라, 이 한 칸만 벌어지는 것이 오히려
            섹션 경계를 만든다 — 아래 헤어라인과 같은 일을 세로 여백으로 한 번 더 한다. */}
        <div className="mx-auto mt-4 sm:mt-5 flex w-full max-w-[560px] flex-col">
          <ActivityPane pack={pack} beat={beat} step={step} />
        </div>
      </div>

      {/* ── 스크린리더용 정지 요약 ────────────────────────────────────────────
          🔴 위 두 레이아웃은 **전부 `aria-hidden`이다.** 종전에는 네 장을 겹쳐 두고
             보이지 않는 것까지 DOM에 남겨 순차 낭독을 노렸는데, 그 겹침이 곧 전환 순간의
             유령 글자였다(제목 두 개가 포개져 판독 불가 — 실촬영 2026-08-06). 겹침을 없애면
             화면에는 한 장만 남으므로, 낭독은 이 정지 목록이 대신한다.
             `aria-live`는 쓰지 않는다 — 2.4초마다 전체를 다시 읽으면 방해다(WCAG 2.2.2). */}
      <div className="sr-only">
        <h4>{pack.sr.heading}</h4>
        <ol>
          {pack.beats.map((b, i) => (
            <li key={b.slot}>
              {i + 1} / {pack.beats.length} {b.title}.{b.cue ? ` ${b.cue}.` : ''}
            </li>
          ))}
        </ol>
        {/* 🔴 섞인(ON) 바퀴는 **두 절**을 읽어 준다(Task 10 · §12): 앞 두 비트에서 **밀리가 묻는
            질문**, 그리고 뒤 두 비트가 보여주는 낱말·뜻·책 문장. 질문 문구는 `item.ask`를
            그대로 읽는다(복제 0) — `TalkPage`의 `readText` 조립과 같은 방식(`lineToText`).
            ⚠️ **읽는 순서가 바퀴의 순서와 같아야 한다**(§13.1 — 속마음 질문이 먼저다). 눈으로
               보는 순서와 귀로 듣는 순서가 어긋나면 낭독 사용자만 다른 책을 읽는다.
            ⚠️ 낱말놀이 절에서 「마지막 장에서 부모가 건네는 질문」(`sr.talkLabel` + `talk.question`)은
               **빼야 한다** — 그 문장은 낱말놀이 4장("질문하기")을 설명하는 것이고, ON 바퀴엔
               그 장이 없다. 아래 else 갈래(OFF·영어)는 한 글자도 바꾸지 않는다(byte-identical). */}
        {pack.kind === 'mixed' ? (
          <>
            <p>
              {pack.talkItems.map((item, i) => (
                <span key={item.n}>
                  {i + 1}/{pack.talkItems.length} {TALK_LABEL} —{' '}
                  {item.ask.map((ln) => lineToText(ln, pack.heroName)).join(' ')}
                  {i < pack.talkItems.length - 1 ? '. ' : '.'}
                </span>
              ))}
            </p>
            {!talkOnly && (
              <>
                <p>
                  {pack.sr.wordsLabel} {pack.stageWords.length}개: {pack.stageWords.map((w) => w.word).join(', ')}.
                </p>
                <p>
                  보기 낱말 {pack.word.word}
                  {pack.sr.meansLabel} {pack.word.gloss} 책 {pack.quote.page}
                  {pack.sr.quoteLabel} “{pack.quote.before}{pack.quote.word}{pack.quote.after}”.
                </p>
              </>
            )}
          </>
        ) : (
          <>
            <p>
              {pack.sr.wordsLabel} {pack.stageWords.length}개: {pack.stageWords.map((w) => w.word).join(', ')}.
            </p>
            <p>
              보기 낱말 {pack.word.word}
              {pack.sr.meansLabel} {pack.word.gloss} 책 {pack.quote.page}
              {pack.sr.quoteLabel} “{pack.quote.before}{pack.quote.word}{pack.quote.after}”. {pack.sr.talkLabel}{' '}
              “{pack.talk.question}”.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

/**
 * 속마음 질문 비트의 왼쪽 삽화 — 그 책의 **실제 쪽 그림**. journey-N(여정 장식 삽화)이 아니라
 * **진짜 책 그림**이다 — 스펙 §1 "토론 왼쪽 = 그 책의 실제 쪽 삽화, 쪽수는 읽은 순서".
 *
 * 🔴 **경로를 조립하지 않는다**(Task 17). 종전에는 `/assets/sample-books/magic-s0A/pNN.webp`를
 *    문자열로 지어 냈는데, 그 책 id가 문구·주인공과 **따로 적힌 두 번째 진실**이라 책을 바꾸는
 *    순간 한쪽만 바뀐다(실제로 시연이 여는 책과 그림이 갈려 있었다). 지금은 샘플북이 들고 있는
 *    `imageUrl`을 그대로 쓴다 — 팝업이 그 쪽에 거는 **바로 그 파일**이라 갈릴 자리가 없다.
 * ⚠️ 쪽 번호는 하드코딩이 아니라 `item.scene.page`에서 온다 — 저작이 쪽을 옮기면 그림도 따라간다.
 */
/** 그 **묶음의 책**에서 그 쪽의 그림. 없으면 빈 문자열 → `<img onError>`가 조용히 숨긴다. */
const talkSceneArtSrc = (pack: MixedPack, page: number) =>
  pack.scenePages.find((p) => p.number === page)?.imageUrl ?? '';

/**
 * 지금 장의 삽화 — 넷을 겹쳐 두고 크로스페이드한다.
 *
 * ⚠️ 활동 장(`ActivityPane`)은 겹침을 없앴는데 여기는 남긴 이유: **겹치는 것이 글자가 아니라
 *    그림**이라 디졸브로 읽힌다(영화 전환의 관례). 글자가 포개지면 판독 불가가 되지만
 *    그림이 포개지면 장면이 바뀌는 것으로 읽힌다.
 * 없는 그림은 조용히 빠지고 레일·무대는 그대로 선다(깨진 이미지 아이콘 금지).
 * 틀은 중립 헤어라인 — 색 테두리를 두르지 않는다(진행은 레일이 말하고, 그림은 그림이 말한다).
 * 반경은 종이(`rounded-lg` = 16px)를 넘지 않는다 — 자식이 부모보다 둥글면 안쪽이 헐거워 보인다.
 *
 * 🔴 **섞인(ON) 바퀴는 프레임 배열이 반쪽씩이다**(Task 10 · §12 → §13.1 순서 역전) — **앞 두
 *    칸이 그 책의 실제 쪽**(`talkSceneArtSrc`)이고 뒤 두 칸이 종전 journey 장식 삽화(`BEAT_ART`)다.
 *    ⚠️ `BEAT_ART` 색인은 **그 슬라이스 안의 자리**(`i`)로 센다 — 낱말놀이 두 비트가 바퀴에서
 *       3·4번째로 밀렸어도 그림은 여전히 journey-1·2(「듣고 찾기」·「뜻 알기」의 그림)여야 한다.
 *    낱말놀이(OFF·영어)는 `DEMO_BEATS`/`BEAT_ART` 그대로라 이 분기가 없으면 OFF 경로가
 *    달라질 일도 없다.
 */
const ArtFrame = ({ pack, beat, className }: { pack: DemoPack; beat: number; className?: string }) => (
  <div className={cn('relative overflow-hidden rounded-lg border border-black/[0.06] bg-card shadow-sm', className)}>
    {(pack.kind === 'mixed'
      ? [
          ...pack.talkItems.map((item) => talkSceneArtSrc(pack, item.scene.page)),
          ...DEMO_BEATS.slice(0, WORDPLAY_SLOTS_WITH_TALK).map((_, i) => journeyArtSrc(BEAT_ART[i])),
        ]
      : DEMO_BEATS.map((_, i) => journeyArtSrc(BEAT_ART[i]))
    ).map((src, i) => (
      <img
        key={i}
        src={src}
        alt=""
        loading="lazy"
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out',
          i === beat ? 'opacity-100' : 'opacity-0',
        )}
      />
    ))}
  </div>
);

/**
 * 낱말 띠가 앉는 **자리**. 네 장 내내 같은 키를 차지한다 — 속마음 질문 비트에는 낱말 다섯이라는
 * 개념이 없어 띠가 비는데(아래 `StageWords` 주석), 그 비트만 이 칸이 사라지면 **왼쪽 그림이
 * 장마다 다른 크기로 선다**(실측 2026-10-01: 낱말놀이 334px / 속마음 질문 386px — 편집장 지적
 * 「왼쪽 그림 크기가 3,4번째 그림이랑 달라서」). 삽화 틀의 키를 정하는 것이 `flex-1`이라
 * 형제가 하나 사라지면 그만큼 그림이 커지기 때문이다. 자리를 늘 비워 두면 네 장의 그림이
 * **한 픽셀도 안 움직인다.**
 *
 * ⚠️ 폰(한 장짜리 지면)에는 이 자리가 필요 없다 — 거기서는 삽화가 `max-w`로 **폭이 정한 정사각**
 *    이라 형제 수와 무관하게 크기가 같다. 그래서 폰은 종전처럼 띠를 조건부로만 세운다.
 */
const WordBand = ({ pack, heroLit, show }: { pack: WordplayAssets; heroLit: boolean; show: boolean }) => (
  <div className="flex h-[34px] shrink-0 items-center justify-center">
    {show && <StageWords pack={pack} heroLit={heroLit} />}
  </div>
);

/**
 * 무대 — 이 책의 낱말 **다섯**(실제 세트 크기), **가운데** 선다(편집장 2026-08-06).
 * 설명 라벨은 없다(같은 날 삭제 지시 — 위 섹션 부제가 이미 말한다).
 *
 * 🔴 **알약 다섯 개가 아니라 띠 하나다**(Task 17 · 편집장 2026-10-01 「낱말 자체를 다른 형태로
 *    보이게 해야 할 것 같은데 이쁘게 깔끔하게」). 종전에는 낱말마다 제 알약이 떠 있었고,
 *    주인공만 채움·그림을 달고 나머지 넷은 회색 알약이라 **다섯이 한 세트로 안 읽히고**
 *    「태그 다섯 개」로 보였다(그림 바로 밑이라 더 흩어져 보인다). 지금은 다섯이 **한 물건**
 *    안에 칸으로 들어가고, 칸 사이는 1px 중립선이 가른다 — 띠는 그림의 캡션판처럼 서고,
 *    주인공은 그 안에서 **채움 한 칸**으로 말한다(세그먼트 컨트롤의 현재 칸과 같은 문법).
 * 🔴 마감 규율은 그대로다 — 테두리를 두르지 않고(파일 머리 「두꺼운 색 테두리 + 옅은 채움 금지」)
 *    상태는 **채움 강도**로만 말한다. 색은 조각 토큰(`pieceColor`)뿐이고 새 hex는 0이다.
 * 🔴 주인공만 제 그림(`WordArt`)을 단다(편집장 2026-08-06 3차 — "선택되지 않은 4개 단어에는
 *    동그라미 있는데 없애고 글자만"). 폰에서는 그 그림도 뺀다(2026-08-14 「폭신한 앞에 그림
 *    없애도 돼」) — 한 줄에 다섯을 세우기 위한 폭 예산이고, 주인공 표시는 채움이 계속 맡는다.
 *
 * 속마음 질문 비트에서는 호출되지 않는다 — 낱말 다섯이라는 개념이 없다(호출부의 `isTalkBeat`
 * 가드). 섞인 묶음도 낱말놀이 비트에서는 **이것을 그대로 세우므로**(§12) 인자는 공유 자산
 * 타입(`WordplayAssets`)이다 — `kind`를 요구하면 섞인 묶음이 못 들어온다.
 */
const StageWords = ({ pack, heroLit }: { pack: WordplayAssets; heroLit: boolean }) => (
  /* 키를 못박는다 — 띠가 자기 키를 들고 있어야 위 `WordBand`의 자리와 한 치도 안 어긋나고,
     주인공 그림(20px)이 붙고 빠져도 줄이 출렁이지 않는다.
     [2026-08-14 유지] **폰에서도 다섯이 한 줄**이다. 한 줄에 넣는 폭 예산 = 주인공 그림 제거 +
     칸 축소(11px·px-2). `sm` 이상은 폭이 남으므로 한 단 넉넉하게 둔다. */
  <ul
    className={cn(
      'mx-auto flex h-[30px] sm:h-[34px] w-fit max-w-full items-stretch overflow-hidden rounded-full bg-muted/40',
      '[&>li+li]:border-l [&>li+li]:border-black/[0.06]',
    )}
  >
    {pack.stageWords.map((c, i) => {
      const hero = c.id === pack.word.id;
      const lit = hero && heroLit;
      return (
        <li
          key={c.id}
          className={cn(
            'flex items-center whitespace-nowrap font-bold leading-none',
            'transition-colors duration-300 ease-out',
            'gap-1 px-2 text-[11px] sm:gap-1.5 sm:px-2.5 sm:text-xs',
            /* 12px 글자는 `text-muted-foreground`로는 옅은 채움 위에서 4.5:1을 못 넘었다
               (실측 4.27). 같은 인상을 유지하면서 통과하는 값이 `foreground/70`이다. */
            lit ? 'text-foreground' : 'text-foreground/70',
          )}
          style={{
            backgroundColor: lit ? `color-mix(in srgb, ${pieceColor(i)} 18%, hsl(var(--card)))` : undefined,
          }}
        >
          {hero && <WordArt id={c.id} className="hidden sm:block h-5 w-5 shrink-0 rounded-full" />}
          {c.word}
        </li>
      );
    })}
  </ul>
);

/**
 * 활동 장 한 장 — 쪽 머리글 + 활동.
 *
 * 🔴 **한 번에 한 장만 마운트한다**(2026-08-06). 종전에는 네 장을 `absolute`로 겹쳐 두고
 *    불투명도만 바꿨는데, 전환 300ms 동안 정렬이 다른 두 장의 글자가 같은 줄에 포개져
 *    제목이 판독 불가가 됐다(실촬영: 불투명도 .62/.38에서 "듣고 찾기"+"뜻 알기"가 한 덩어리,
 *    쪽수는 "1 // 4"). 같은 문제를 챗 시연은 `key` 리마운트로 이미 풀어 뒀다(`ChoiceDemo`).
 *    나가는 장은 즉시 사라지고 들어오는 장만 떠오르므로 겹칠 두 장이 존재하지 않는다.
 *    낭독은 부모의 `sr-only` 요약이 맡는다.
 */
const ActivityPane = ({ pack, beat, step }: { pack: DemoPack; beat: number; step: number }) => (
  /* [2026-08-16] **3단 고정**(편집장 결정 2-A). 종전엔 고정된 것이 머리글 하나뿐이라
     활동이 "남는 칸의 세로 가운데"에 떠 있었고, 장마다 내용 키가 달라 바닥 여백이
     49 ↔ 111px로 62px 출렁였다(실측 채움 74/76/84/86%). 네 장이 같은 판을 안 쓰고 있다는
     뜻이고, 그래서 펼침이 "한 권의 네 장"이 아니라 매번 다른 카드로 읽혔다.
     지금은 **머리글 / 판 / 꼬리**가 전부 고정이고 장마다 달라지는 것은 판 **안쪽**뿐이다 —
     시작선과 끝선이 네 장 내내 한 픽셀도 안 움직인다.
     🔴 `key`를 이 루트가 아니라 **판 안쪽에** 건다. 루트에 걸면 머리글·꼬리까지 매 장
        새로 마운트돼 `animate-fade-in`으로 같이 깜빡인다 — "고정"이라 해 놓고 고정이 아니게 된다. */
  <div className="flex min-h-0 flex-1 flex-col">
    <RunningHead pack={pack} index={beat} />
    {/* 🔴 활동은 **판의 세로 가운데**에 앉는다(편집장 지시 2026-08-06 3차 — "중앙정렬보단
       middle에 위치하되 왼쪽 정렬은 맞아"). 가로 정렬은 각 장이 원래 쓰던 대로 둔다 —
       놀이판(듣고 찾기·글자 쌓기)은 가운데, 읽는 장(뜻 알기·질문하기)은 왼쪽.
       🔴 `min-h-[248px]`은 **폰 전용 바닥값**이다(2026-08-14 근거 유지 — 320px 폭에서
          질문하기 내용이 244px이라 그 아래로 내리면 장이 넘어갈 때 카드가 출렁인다).
          펼침에서는 `spread:min-h-0`으로 풀어 `flex-1`이 지면의 남는 키를 그대로 판으로 준다. */}
    <div className="min-h-[248px] spread:min-h-0 flex-1 flex flex-col justify-center py-3">
      {/* 🔴 **한 번에 한 장만 마운트한다** — 근거는 이 컴포넌트 머리 주석(겹침이 만든 유령 글자). */}
      <div key={beat} className="animate-fade-in">
        <BeatBody pack={pack} index={beat} step={step} />
      </div>
    </div>
    <PageFolio pack={pack} index={beat} />
  </div>
);

/**
 * 쪽 머리글 — 실제 오른쪽 종이의 머리글(`AppendixSlotPage`: 쪽수 + 장 이름)과 같은 구성.
 *
 * 🔴 번호는 슬롯 원번호가 아니라 **보여주는 네 장 기준의 연속 위치**(1/4~4/4)다.
 *    부록이 다섯 장이던 동안 시연은 슬롯 4를 빼고 넷을 보여줬는데, 그때 `slot` 값을 그대로
 *    찍으면 화면에 **1·2·3·5**가 서서 결번이 버그로 읽혔다 — 증거로 신뢰를 만들려는 섹션이
 *    신뢰를 깎는다(검수 지적 2026-08-06). 지금은 부록이 네 장이라(슬롯 4 폐지·질문하기=4번)
 *    위치와 슬롯 번호가 같지만, 표기는 위치 기반으로 남긴다 — 장 구성이 또 바뀌어도
 *    결번이 화면에 서지 않는 쪽이 안전하다.
 */
const RunningHead = ({ pack, index, className }: { pack: DemoPack; index: number; className?: string }) => (
  /* 머리글은 **왼쪽에 고정**이다(편집장 지시 2026-08-06 3차). 가운데로 옮겼다가 되돌렸다 —
     책의 쪽 머리글은 판면 왼쪽 위에서 시작한다.
     [2026-08-16] 쪽수(`1 / 4`)를 여기서 **빼서 꼬리로 내렸다**(결정 2-A). 복제가 아니라 이동이다 —
     실제 책도 running head(장 이름)는 위, folio(쪽수)는 아래다. 덕분에 머리글은 장 이름 하나만
     지고 3단의 위 경계가 또렷해진다.
     헤어라인 한 줄을 깐다 — "두꺼운 색 테두리 + 옅은 채움 금지"(파일 머리 규율)에 걸리지 않는
     1px 중립선이고, 이것이 있어야 머리글이 **띠**로 읽혀 고정된 것으로 보인다.
     ⚠️ 장 이름만 제 key로 페이드한다. 띠 자체가 깜빡이면 3단 고정이 무너진다. */
  <header className={cn('shrink-0 border-b border-black/[0.06] pb-2', className)}>
    <h3 key={index} className="animate-fade-in text-lg font-bold tracking-tight text-foreground">
      {pack.beats[index].title}
    </h3>
  </header>
);

/**
 * 꼬리 — 3단의 **아래 경계**. 왼쪽에 진행 점 넷, 오른쪽에 쪽수.
 *
 * 🔴 새 문장을 한 줄도 안 쓴다(결정 2-A의 조건). 쓰는 것은 이미 있는 두 가지뿐 —
 *    조각색(`pieceColor`)과 위치 번호(`PageHeader` 주석의 연속 위치 규칙, 머리글에서 이동).
 * 🔴 **펼침 전용**이다. 폰에서는 바로 위 여정 레일이 같은 진행을 이름까지 붙여 세우고 있어
 *    점 넷이 그 자리에서 세 번째 복제가 된다. 폰의 아래 경계는 종이 자신의 밑변이 맡는다
 *    (2026-08-14 폰 10% 압축 결정과도 충돌하지 않는다 — 세로가 한 픽셀도 안 는다).
 */
const PageFolio = ({ pack, index }: { pack: DemoPack; index: number }) => (
  <div className="hidden spread:flex shrink-0 items-center justify-between pt-2">
    <ol className="flex items-center gap-1.5" aria-hidden>
      {pack.beats.map((b, i) => (
        <li
          key={b.slot}
          className="h-1.5 w-1.5 rounded-full transition-colors duration-500 ease-out"
          style={{ backgroundColor: i <= index ? pieceColor(i) : 'hsl(var(--muted-foreground) / .25)' }}
        />
      ))}
    </ol>
    <span className="text-[11px] font-semibold tabular-nums tracking-[0.14em] text-foreground/70">
      {index + 1} / {pack.beats.length}
    </span>
  </div>
);

/**
 * 여정 레일 — 네 장의 진행이자 **네 장으로 가는 손잡이**. **테두리 없는 알약**이다
 * (편집장 판정 2026-08-06: 두꺼운 색 테두리 + 옅은 채움 = 촌스러움). 상태는 채움 강도와
 * 배지가 말한다: 끝낸 장 = 옅은 조각색 채움 · 지금 장 = 더 옅은 채움 · 남은 장 = 회색.
 *
 * 🔴 **누르면 그 장으로 건너뛴다**(편집장 지시 2026-08-30). 멈추는 것이 아니라 거기서부터
 *    계속 흐른다 — 2번을 누르면 3번으로 이어지고 4번 다음은 다시 1번이다. 시연은 어느
 *    경우에도 끊기지 않는다(근거는 파일 머리 주석). 배지가 이미 «여기 놀이 넷이 있다»는
 *    메뉴판 신호를 지고 있어(아래 배지 주석) 손잡이가 붙을 자리도 여기다.
 * 🔴 **호버는 같은 색을 한 칸 더 채우는 것**으로 말한다 — 이 파일의 규율이 상태를 테두리가
 *    아니라 채움 강도로 말하므로, "누를 수 있다"도 같은 말이어야 한 판에서 읽힌다.
 *    들어갈 때만 150ms로 앞당긴다(500ms는 손가락보다 느려 «반응이 없다»로 읽힌다).
 * 🔴 **`tabIndex={-1}`을 지우지 말 것.** 이 시연 층 전체가 `aria-hidden`이라 초점 가능한
 *    요소가 그 안에 들어가면 WCAG 4.1.2 위반이다 — 같은 이유로 1장의 스피커도 진짜 `<button>`
 *    (`CueButton`)을 안 쓰고 겉모습만 가져왔다(`ListenBeat` 주석). 잃는 것은 없다: 네 장은
 *    어차피 자동으로 전부 지나가고, 보조기술에는 부모의 `sr-only` 요약이 네 장을 통째로
 *    읽어 준다. 이 버튼은 **다시 보기 편의**지 콘텐츠에 닿는 유일한 길이 아니다.
 *
 * ⚠️ 칸 수를 클래스에 박지 않는다(`grid-cols-4` 금지) — 실제 레일이 같은 이유로 style을
 *    쓴다("장수가 바뀌었을 때 빈 칸 하나가 따라다녔다").
 */
const Rail = ({
  pack,
  beat,
  step,
  onPick,
}: {
  pack: DemoPack;
  beat: number;
  step: number;
  onPick: (index: number) => void;
}) => (
  <ol
    className="grid gap-1.5"
    style={{ gridTemplateColumns: `repeat(${pack.beats.length}, minmax(0, 1fr))` }}
  >
    {pack.beats.map((b, i) => {
      const done = i < beat || (i === beat && step >= LAST.step);
      const now = i === beat && !done;
      /* 채움 두 벌 — 평소와 호버. 호버 값은 «한 칸 더»이지 다른 색이 아니다(위 주석). */
      const fill = done
        ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
        : now
          ? `color-mix(in srgb, ${pieceColor(i)} 9%, hsl(var(--card)))`
          : 'hsl(var(--muted) / .45)';
      const fillHover = done
        ? `color-mix(in srgb, ${pieceColor(i)} 26%, hsl(var(--card)))`
        : now
          ? `color-mix(in srgb, ${pieceColor(i)} 18%, hsl(var(--card)))`
          : 'hsl(var(--muted) / .75)';
      return (
        /* `<li>`는 격자 칸일 뿐이고 알약은 버튼이 된다. `min-w-0`이 여기로 올라와야
           안쪽 제목의 `truncate`가 산다(격자 칸의 기본 최소폭은 auto라 내용이 밀어낸다). */
        <li key={b.slot} className="min-w-0">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => onPick(i)}
            className={cn(
              /* 영어 칸만 안쪽을 한 단 좁힌다 — 영어 장 이름이 한국어보다 길어 `truncate`가
                 실제로 물었다(실측 2026-09-05: "Listen and find" 75px 필요 / 71px 칸,
                 "What it means" 73 / 71). 4px·2px 모자란 것이라 여백만 접으면 들어간다.
                 🔴 줄바꿈으로 풀지 않는다 — 두 줄로 접히는 칸만 키가 자라 레일이 어긋난다
                    (아래 `truncate` 주석과 같은 이유). 글자 크기도 안 줄인다(10.5px가 이미
                    대비 하한 근처다 — 그 근거는 아래 `text-foreground/80` 주석). */
              'flex w-full items-center rounded-full py-1.5',
              pack.lang === 'en' ? 'gap-0.5 px-1' : 'gap-1 px-1.5',
              'cursor-pointer select-none bg-[var(--rail-fill)] hover:bg-[var(--rail-fill-hover)]',
              'transition-colors duration-500 ease-out hover:duration-150',
              /* 10.5px 라벨이라 옅게 두면 대비 기준을 못 넘는다 — 남은 칸도 `foreground/80`까지만
                 (`muted-foreground`는 실측 4.0, `/65`도 4.0으로 4.5 미달이었다). */
              done || now ? 'text-foreground' : 'text-foreground/80',
            )}
            style={{ '--rail-fill': fill, '--rail-fill-hover': fillHover } as CSSProperties}
          >
            {/* 배지 — 무지개 정체성이 남는 유일한 자리. 번호 = 연속 위치(`PageHeader` 주석).
                🔴 **끝낸 칸도 숫자를 유지한다**(편집장 지시 2026-08-06 3차 — "체크표시 필요없고
                   1234 유지"). 종전엔 지나간 칸이 체크로 바뀌어 네 칸의 숫자가 사라졌다.
                   진행은 채움 강도와 배지 색이 이미 말한다.
                🔴 **남은 칸 배지도 처음부터 제 조각색**(결정 1-A · 2026-08-06 — 실물 부록
                   재마감과 동기. "여기 놀이 넷이 있다"는 메뉴판 신호를 배지가 맡는다.
                   흰 숫자는 done 배지가 이미 쓰던 조합이라 대비 조건도 같다). */}
            <span
              className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold tabular-nums text-hero-ink"
              style={{ backgroundColor: pieceColor(i) }}
            >
              {i + 1}
            </span>
            {/* ⚠️ 줄바꿈 금지 — 제목이 두 줄로 접히는 칸만 키가 자라 줄이 어긋난다 */}
            <span className="min-w-0 flex-1 truncate text-center text-[10.5px] font-bold leading-none">
              {/* 짧은 형이 있는 칸만 폭으로 갈린다 — 폰은 짧게, sm(640px) 이상은 긴 이름.
                  🔴 재지 않고 **중단점**으로 가른다: 이 섹션은 폰에서 세로로 쌓여 뷰포트 폭이
                     곧 칸 폭이다. 자바스크립트로 재면 첫 그림에서 한 번 깜빡인다.
                  🔴 `truncate`는 그대로 둔다 — 짧은 형이 없는 칸(영어 장 이름)의 최후 보루다. */}
              {b.shortTitle ? (
                <>
                  <span className="sm:hidden">{b.shortTitle}</span>
                  <span className="hidden sm:inline">{b.title}</span>
                </>
              ) : (
                b.title
              )}
            </span>
          </button>
        </li>
      );
    })}
  </ol>
);

/**
 * 낱말 그림. 없는 그림은 조용한 색 타일로 대체한다 — 이 섹션의 존재 이유가 **증거**라
 * 깨진 이미지 아이콘이 뜨면 아무것도 안 보여주는 것보다 신뢰를 더 깎는다
 * (`ChoiceDemo`와 같은 규율. 정적 번들 자산이라 재시도 machinery까지는 과하다).
 */
const WordArt = ({ id, className }: { id: string; className?: string }) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className={cn('block bg-muted', className)} aria-hidden />;
  return (
    <img
      src={appendixArtSrc(id)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('block object-cover', className)}
    />
  );
};

/*
 * 🔴 **활동 안내문(`cue`)은 화면에 띄우지 않는다**(편집장 지시 2026-08-06 3차 —
 *    "찾아오기·듣고 골라 봐 같은 오른쪽의 쓸데없는 텍스트는 없애고"). 장 이름이 머리글에
 *    이미 있고, 무엇을 하는 판인지는 판 자체가 말한다. 한 지면에 이름표가 둘이면 주인공이
 *    흐려진다(카드뉴스 기준 "한 장에 주인공은 하나").
 *
 * ⚠️ 남은 `cue`(슬롯 4)는 데이터로 살아 있다 — 제품 문자열과의 대조 테스트가 잡는 값이고,
 *    스크린리더용 요약(부모 컴포넌트의 `sr-only`)이 읽어 준다. 화면에서만 뺀다.
 *    슬롯 1·2·3은 **제품에서 안내 줄이 폐지돼**(2026-08-14) cue 자체가 없다 — 시연이 제품에
 *    없는 문장을 읽으면 광고가 된다(`appendixDemoBeats.ts` 주석).
 */

const BeatBody = ({ pack, index, step }: { pack: DemoPack; index: number; step: number }) => {
  /* 🔴 **속마음 질문 비트는 완전히 다른 활동**이다(Task 10) — 낱말놀이 네 종류(듣고 찾기·
     뜻 알기·글자 쌓기/Same sound·질문하기 `TalkBeat`) 어느 것도 "밀리가 말하고 묻는다"에
     맞지 않는다. §12로 ON 바퀴가 섞이면서 판정이 «묶음»에서 **«묶음 + 자리»**로 바뀌었고,
     §13.1로 그 자리가 **앞쪽**이 됐다 — 뒤 비트들은 아래 슬롯 분기로 그냥 흘러간다.
     `index`는 토론 안에서의 자리가 **그대로**다(토론이 0번부터 서므로 보정이 없다).
     ⚠️ 아래 슬롯 분기는 `pack.beats[index].slot`을 읽는다 — 섞인 묶음의 낱말놀이 비트가
        **원래 슬롯 번호(1·2)를 지고** 뒤로 간 이유가 그것이다(`PACK_KO_MIXED`의 `beats` 주석). */
  if (pack.kind === 'mixed' && index < pack.talkBeats) {
    return <TalkDemoBeat pack={pack} index={index} step={step} />;
  }
  const slot = pack.beats[index].slot;
  if (slot === 1) return <ListenBeat pack={pack} index={index} step={step} />;
  if (slot === 2) return <GlossBeat pack={pack} index={index} step={step} />;
  /* 🔴 **3장만 언어에 따라 다른 놀이다.** 한국어 = 글자 쌓기(음절), 영어 = Same sound(운).
     한글은 네모 한 칸이 곧 한 소리라 조각이 눈에 보이는데 영어엔 그 단위가 없어서,
     영어 사전의 `syllables`는 비어 있다(`rimeBank.ts` 머리 주석). 즉 이건 «영어에 없는
     기능»이 아니라 «영어가 대신 하는 놀이»이고, 시연에서 그 갈림이 보이는 유일한 장이다. */
  if (slot === 3) {
    return pack.rhyme
      ? <RhymeBeat pack={pack} step={step} />
      : <StackBeat pack={pack} index={index} step={step} />;
  }
  return <TalkBeat pack={pack} index={index} step={step} />;
};

/**
 * 토론(ON) 활동 칸 — `TalkPage`의 **축소판**(계획서 Task 10 "도움말 접힘 상태만").
 *
 * 🔴 **진짜 `TalkPage`를 통째로 쓰지 않는다.** 이 시연 층 전체(`ActivityPane`의 부모 레이아웃)가
 *    `aria-hidden`인데 `TalkPage`는 진짜 포커스 가능한 버튼 셋(도움말 토글·이어가는 말 칩·
 *    읽어줄게)을 가진 상태 있는 컴포넌트다 — `aria-hidden` 안에 포커스 가능한 요소를 두면
 *    WCAG 4.1.2 위반이다(이 파일의 기존 규율, `Rail`·`ListenBeat`의 `ww-cue-glow`/`CueButton`
 *    주석과 같은 이유 — "효과의 원본 클래스만" 가져오고 실제 상호작용은 넣지 않는다).
 *    그래서 "읽어줄게"는 `tabIndex={-1}` + `pointer-events-none`인 **장식**이고(TTS를 실제로
 *    부르지 않는다 — `ListenBeat` 머리 주석과 같은 이유: 랜딩에서 무인증 Edge 호출 0건),
 *    "부모님을 위한 도움말" 행은 **버튼이 아니라 `<div>`**다 — 과업 지시("도움말은 항상
 *    접혀 있다 — 쇼윈도지 읽는 자리가 아니다")와 맞물려 토글 자체가 필요 없다.
 * 🔴 **문구는 복제본이 아니다.** `item.say`/`item.ask`는 `pack.talkItems`(= 그 샘플북 저작의
 *    `items` 그 자체)를 그대로 읽는다. `Lines`는 `TalkPage.tsx`에서 **내보낸 같은 함수**라 {q} 따옴표·
 *    대사색(`--book-dialogue`) 규칙도 복제가 아니라 재사용이다 — 책이 바뀌면 시연도 따라간다.
 * 🔴 **리듬은 형제들과 같다.** 서술 말풍선은 `step>=1`, 질문 말풍선은 `step>=2`에 떠오른다 —
 *    같은 파일의 `TalkBeat`(낱말놀이 "질문하기" 장)가 부모 버블/아이 버블을 같은 두 단계로
 *    여는 것과 같은 문법이다. 장 전환 자체의 BEAT_MS·LAST_BEAT_MS·reduced-motion은 이 파일의
 *    기존 effect가 그대로 몬다(이 컴포넌트는 손대지 않는다).
 */
const TalkDemoBeat = ({ pack, index, step }: { pack: MixedPack; index: number; step: number }) => {
  const item = pack.talkItems[index];
  /* 🔴 **틀 문구는 그 책의 언어다**(2026-10-07). 종전엔 「밀리」·「읽어줄게」·「부모님을 위한
     도움말」이 여기 한국어 리터럴로 박혀 있었다 — 한국어 전용 칸이었으니 맞았지만, 영어
     바퀴(`PACK_EN_MIXED`)가 서는 순간 **영어 종이 한가운데 한국어 라벨**이 됐다(실측).
     `Lines`와 같이 `TalkPage.tsx`에서 **가져다 쓴다** — 복제하면 한쪽만 바뀐다.
     ⚠️ 바깥(스크린리더 요약·언어 스위치)은 그대로 한국어다. 선은 이 파일의 `moreLabel`
        주석 그대로: 「아이가 노는 면은 그 책의 언어, 부모가 조작·결제하는 면은 한국어」. */
  const T = talkPageCopy(pack.lang);
  return (
    <div className="flex items-start gap-2.5">
      <BrandFace size={40} className="spread:h-12 spread:w-12 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="pl-1 text-xs font-semibold text-muted-foreground">{T.milli}</span>
        <div
          className={cn(
            'rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep px-3.5 py-2.5 spread:px-4 spread:py-3',
            'text-sm spread:text-base leading-relaxed text-foreground/90 transition-all duration-300 ease-out',
            step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
          )}
        >
          <Lines lines={item.say} heroName={pack.heroName} />
        </div>
        <div
          className={cn(
            'rounded-[18px_18px_18px_5px] border border-border bg-card shadow-sm break-keep font-medium px-3.5 py-2.5 spread:px-4 spread:py-3',
            'text-base spread:text-lg leading-relaxed transition-all duration-300 ease-out',
            step >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
          )}
        >
          <Lines lines={item.ask} heroName={pack.heroName} />
        </div>
        {/* 장식 — 클릭해도 아무 일도 안 난다(머리 주석). `pointer-events-none`이 커서까지 지운다. */}
        <Button
          type="button"
          variant="default"
          size="sm"
          tabIndex={-1}
          className="pointer-events-none self-start rounded-full font-extrabold px-3.5"
        >
          <Play aria-hidden /> {T.read}
        </Button>
        <div className="mt-2 flex w-full items-center justify-between border-t border-border/60 pt-2 text-left text-sm font-semibold text-muted-foreground">
          <span>{T.help}</span>
          <ChevronDown aria-hidden className="h-[18px] w-[18px]" />
        </div>
      </div>
    </div>
  );
};

/**
 * 듣고 찾기 — 소리를 듣고 낱말 카드를 고른다.
 *
 * 스피커 버튼이 **중앙의 주인공**이다(편집장 지시 2026-08-06 — "소리듣기 버튼도 중앙에").
 * 윤곽선 원이 아니라 **가득 찬 원 + 색 그림자**(DESIGN.md §5 아이 대상 컬러 CTA 관례).
 * 소리는 내지 않는다 — 랜딩에서 TTS를 부르면 무인증 Edge 호출이고, 자동재생은 어차피
 * 브라우저가 막는다. "소리가 난다"는 사실만 퍼지는 링으로 말한다.
 */
const ListenBeat = ({ pack, index, step }: { pack: WordplayAssets; index: number; step: number }) => (
  /* [2026-08-14] `spread:` 치수는 펼침 키 480px에 맞춘 재배치다 — 근거는 펼침 틀 주석.
     오른쪽 지면의 쓸 수 있는 폭은 420 − 56(px-7) = **364px**이라 이 값을 넘기면 안 된다. */
  <div className="flex flex-col items-center text-center">
    {/* [2026-08-16] 링을 **제품 부록과 같은 효과**로 바꿨다(편집장 지시).
        종전은 `animate-ping`(링이 퍼져 나가며 사라지는 파문)이었는데, 제품은 2026-08-06에
        스피커의 움직이는 효과를 편집장이 직접 걷어냈다 — "그냥 심플하게 버튼만, 아무런 이펙트
        두지 말고"(혼자 반짝거리는 것은 고장으로 읽힌다). 그 자리를 지금 제품이 쓰는 것은
        `CueButton`의 **정지한 링 + 색 후광이 숨쉬기**(`ww-cue-glow` — 투명도만 0.4↔1)다.
        즉 랜딩이 제품에 없는 연출을 하고 있었고, 이번에 제품 쪽으로 맞춘다.
        🔴 `CueButton`을 그대로 부르지 않는 이유: 그것은 진짜 `<button>`인데 이 시연 층 전체가
           `aria-hidden`이라 초점 가능한 요소가 그 안에 들어가면 WCAG 4.1.2 위반이 된다.
           그래서 **효과의 원본인 클래스(`ww-cue-glow`)와 링 규격만** 가져온다 — 애니메이션
           단일소스는 `index.css`고, 감속(reduced-motion)에서 멈추는 것도 거기가 관리한다.
        ⚠️ 후광은 상자 **밖** 8px(ring-8) + 그림자라 위에 여유가 필요하다 — 제품이 같은 사고를
           세 번 냈다(`CUE_GLOW_BLEED_PX` 주석). 여기서는 판이 세로 가운데 정렬이라 위아래로
           자연히 여유가 있고, `mt-1`로 한 번 더 띄운다. */}
    <span className="relative mt-1 grid h-12 w-12 spread:h-14 spread:w-14 place-items-center">
      <span
        aria-hidden
        className={cn(
          'ww-cue-glow pointer-events-none absolute inset-0 rounded-full ring-primary/40',
          /* 펼침(넉넉한 지면)만 컬러 그림자까지 — 폰은 링만으로 신호가 서고 상자 밖 비용이
             28px → 4px로 준다. 갈림의 근거는 `CueButton`의 `roomy` 축과 같다. */
          'ring-4 spread:ring-8 spread:shadow-[0_0_22px_6px_hsl(var(--primary)/0.45)]',
        )}
      />
      <span className="relative grid h-12 w-12 spread:h-14 spread:w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
        <Volume2 className="h-5 w-5 spread:h-6 spread:w-6" strokeWidth={2} aria-hidden />
      </span>
    </span>
    {/* 스피커와 보기 사이 — 소리와 그림은 **다른 일**이라 붙여 두면 한 덩어리로 읽힌다
        (편집장 지시 2026-08-06 "음성이랑 사진 사이 공백이 너무 작고"). */}
    <div
      className={cn(
        'grid grid-cols-3 gap-2.5 mt-8 w-full max-w-[340px] transition-all duration-300 ease-out',
        /* [2026-09-05 · 채움] 펼침 상한 356 → **404px**. 이 파일 여러 주석이 "오른쪽 지면의
           쓸 수 있는 폭 = 420 − 56 = 364px"이라 적고 있는데 **그 값은 낡았다** — 펼침이
           840 → 960으로 넓어지며(2026-08-16) 한 장이 480이 됐고, 활동 칸의 실측 폭은
           **422px**다(브라우저 계측). 낡은 상한 때문에 보기 셋이 지면보다 작게 서 있었다.
           404 = 422 − 좌우 여유 18px. 카드 한 장 111 → **127px**이라 판의 키도 함께 자란다. */
        'spread:gap-3 spread:mt-9 spread:max-w-[404px]',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2.5',
      )}
    >
      {pack.choices.map((c) => {
        const chosen = c.id === pack.word.id;
        return (
          <div
            key={c.id}
            className={cn(
              /* 선택 = 두꺼운 테두리가 아니라 **가는 링 + 들림 + 나머지 흐림**. */
              'overflow-hidden rounded-xl border border-black/[0.06] bg-card shadow-sm',
              'transition-all duration-300 ease-out',
              step >= 2 && chosen && 'ring-2 ring-primary shadow-md -translate-y-1',
              /* 🔴 채도까지 빼지 않는다(편집장 결정 D3-A, 2026-08-06). `saturate-50`을 함께
                 걸었더니 안 고른 두 장이 **회색 얼룩**이 되어, 판이 "보기 셋"이 아니라
                 "하나와 잔해 둘"로 읽혔다. 흐리게만 해도 "안 골랐다"는 충분히 전달된다 —
                 앱 챗의 선택 카드도 투명도·축소만 쓴다(`ChoiceCards`). */
              step >= 2 && !chosen && 'opacity-40',
            )}
          >
            <WordArt id={c.id} className="w-full aspect-square" />
            <span className="block px-2 py-1.5 spread:py-2.5 text-xs spread:text-sm leading-snug text-center text-foreground break-keep">
              {c.word}
            </span>
          </div>
        );
      })}
    </div>
    {/* ⚠️ 쪽수 안내("내 책 N쪽에서 만나요")를 여기 붙였다가 **뺐다**(편집장 지시 2026-08-06 4차).
        같은 정보를 2장이 문장째로 보여주므로 1장에 미리 적으면 같은 말이 두 번이다. */}
  </div>
);

/** 뜻 알기 — 뜻을 먼저 들려주고, 맞히면 책 문장의 빈칸이 채워진다. */
const GlossBeat = ({ pack, index: _index, step }: { pack: WordplayAssets; index: number; step: number }) => (
  /* 왼쪽 정렬 — 문장을 읽는 장이다(편집장 "왼쪽 정렬은 맞아"). */
  <div className="w-full">
    {/* 🔴 **뜻을 눈으로 먼저 보여준다**(편집장 지시 2026-08-06 — "그 뜻이 무엇인지 시각적으로
        더 강조"). 이 장이 파는 것은 "낱말의 뜻을 배운다"인데 종전엔 설명 문장 한 줄이 전부라
        글로만 말하고 있었다. 그 낱말의 그림을 옆에 세우면 뜻이 **보이고** 나서 읽힌다.
        그림은 주인공 낱말의 제 그림이다(`appendixArtSrc` — 보기 카드가 쓰는 그 파일). */}
    <div
      className={cn(
        'flex items-center gap-3.5 spread:gap-4 transition-all duration-300 ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      {/* [2026-09-05 · 채움] 펼침 그림 84 → **104px**, 뜻풀이 15 → 16px. 네 장 중 이 장이
          가장 비어 있었다 — 지면은 422px 폭인데 그림은 84px, 글은 두 줄이었다. */}
      <WordArt id={pack.word.id} className="h-[68px] w-[68px] spread:h-[104px] spread:w-[104px] shrink-0 rounded-xl" />
      <p className="text-sm spread:text-base leading-relaxed text-foreground break-keep">{pack.word.gloss}</p>
    </div>
    <div
      className={cn(
        'mt-4 rounded-xl bg-muted/60 px-4 py-3.5 transition-all duration-[400ms] ease-out',
        'spread:mt-6 spread:px-5 spread:py-5',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <p className="text-sm spread:text-base leading-relaxed text-foreground break-keep">
        {pack.quote.before}
        {/* 빈칸과 낱말이 **한 자리**다 — 낱말은 처음부터 그 자리에 있고 위에 층만 얹힌다.
            채워질 때 문장이 한 글자도 밀리지 않고 밑줄도 베이스라인에 정확히 붙는다.
            🔴 두 요소를 겹치는 방식(inline-grid)은 베이스라인이 어긋나 반려된 전례가 있다.

            ⚠️ **채움이 뚝 끊겨 보이던 것을 고쳤다**(편집장 지시 2026-08-06 "글자 채워지는 게
               이상해, 좀 끊기는 기분"). 종전엔 `bg + 글자색`이 300ms 만에 한꺼번에 바뀌고
               점선 밑줄은 같은 순간 사라져, 세 가지가 동시에 튀었다.
               지금은 **잉크가 왼쪽에서 차오른다**: 채움이 700ms에 걸쳐 가로로 자라고(scale-x),
               밑줄은 그동안 천천히 사라지며, 글자는 마지막에 색을 얻는다. */}
        {/* 🔴 `minWidth`는 **한글 전용**이다(2026-09-05 검수 지적 · 실측).
            `글자수 × 1em`은 한글이 글자 하나 ≈ 1em이라 성립하는 계산이고, 라틴에는 안 맞는다:
              한국어 "폭신한" — 바닥값 3.25em = 52px · 실폭 52.2px → 여유 **8px**(좌우 px-1)
              영어   "path"  — 바닥값 4.25em = 68px · 실폭 36px  → 여유 **32px**
            영어에서는 채움과 점선 밑줄이 낱말의 약 두 배로 서고 뒤따르는 마침표가 떨어져 뜬다.
            이 블록이 못박은 계약("문장이 한 글자도 밀리지 않고 밑줄도 베이스라인에 정확히
            붙는다")이 영어에서만 깨지는 것이다.
            ⚠️ 바닥값을 빼도 빈칸은 그대로 보인다 — 낱말은 채워지기 전에도 `text-transparent`로
               **자리를 차지한 채** 흐름에 있고, 채움·밑줄은 그 폭의 `absolute inset-0`이다.
               즉 자연폭이 이미 정답이라 한글에서만 바닥값이 의미를 갖는다(거기서도 사실상 동률). */}
        <span
          className="relative mx-0.5 inline-block px-1 text-center align-baseline font-bold"
          style={pack.lang === 'ko' ? { minWidth: `${pack.quote.word.length + 0.25}em` } : undefined}
        >
          <span
            aria-hidden
            className={cn(
              'absolute inset-0 origin-left rounded-md bg-primary/20',
              'transition-transform duration-700 ease-out',
              step >= 2 ? 'scale-x-100' : 'scale-x-0',
            )}
          />
          <span
            aria-hidden
            className={cn(
              'absolute inset-x-0 bottom-0 border-b-[3px] border-dashed border-primary/60',
              'transition-opacity duration-500 ease-out',
              step >= 2 ? 'opacity-0' : 'opacity-100',
            )}
          />
          <span
            /* 🔴 잉크는 `--book-caption` — 실제 화면(`ListenAndFind`의 채움 칩)과 **같은 값이어야 한다.**
               실물이 크림 종이(`--book-paper`)로 내려오면서 그 칩 위 대비가 미달이었고(`bg-primary/20`
               위 4.12:1) 그래서 잉크를 옮겼다. 실물과 시연이 갈리면 시연이 거짓이 된다.
               ⚠️ [2026-09-04] **종이만 갈렸다** — 시연은 `PAGE_SHELL_DEMO`(흰 종이)를 쓴다(편집장 지시,
                  근거는 `pageShell.ts`). 흰 종이는 크림보다 밝으므로 이 칩 대비는 5.38 → 5.67:1로
                  **올라간다** — 잉크를 되돌릴 이유가 되지는 않는다(잉크는 실물과 같아야 한다). */
            className={cn(
              'relative transition-colors duration-500 ease-out',
              step >= 2 ? 'text-book-caption' : 'text-transparent',
            )}
          >
            {pack.quote.word}
          </span>
        </span>
        {pack.quote.after}
      </p>
      {/* 쪽수는 문장 **아래** — 실제 화면(`ListenAndFind`의 `book-quote-page`)과 같은 자리.
          ⚠️ 형식도 그 화면이 원본이다: 한국어 "내 책 N쪽" · 영어 "My book, p.N"
             (`ListenAndFind.tsx`의 `lang === "en" ? ... : ...`). 지어내지 않는다. */}
      <span className="mt-1.5 spread:mt-2 block text-[11px] spread:text-xs font-semibold text-book-dialogue">
        {pack.quoteCaption}
      </span>
    </div>
  </div>
);

/**
 * 글자 쌓기 — 흩어진 글자 조각을 앞에서부터 차례로 쌓는다.
 * 중앙 정렬 — 놀이 비트 둘(듣고 찾기·글자 쌓기)은 판이 무대처럼 가운데 선다.
 * 읽기 비트 둘(뜻 알기·질문하기)은 문장이라 왼쪽에서 시작한다.
 */
const StackBeat = ({ pack, index: _index, step }: { pack: WordplayAssets; index: number; step: number }) => (
  <div className="flex flex-col items-center text-center">
    {/* 조각을 키운다 — 이 장은 네 장 중 내용이 가장 짧아 지면 아래가 크게 비었다(실측 196px).
        글자 크기는 그대로 두고 **놀이 조각만** 키워 판을 채운다(카드뉴스 기준 "그림이 크면
        제목을 줄이고, 제목이 크면 그림을 줄인다" — 한 장의 주인공은 하나다). */}
    {/* [2026-08-14] `spread:` 조각을 100px로 키웠다 — 펼침이 480px로 자라 이 장이 넷 중
        가장 비어 보였다(실측 116 / 384px). 상한은 폭이다: 3×100 + 2×14(gap-3.5) = 328 <
        오른쪽 지면의 쓸 수 있는 폭 364px.
        [2026-09-05 · 채움] 조각 100 → **112px**. 폭 상한을 다시 쟀다 —
        3×112 + 2×14(gap-3.5) = **364px** < 활동 칸 실측 폭 **422px**. 위 계산이 기준으로
        삼던 364px는 펼침이 840이던 시절 값이라, 그 낡은 상한이 조각 크기를 묶고 있었다.
        ⚠️ 888~1008 구간은 활동 칸이 362px라 flex가 조각을 1px 줄인다(넘침 0 — 실측). */}
    <div className="flex gap-2.5 sm:gap-3 spread:gap-3.5">
      {(pack.syllables ?? []).map((s, i) => (
        <span key={i} className="relative grid place-items-center w-[64px] h-[64px] sm:w-[76px] sm:h-[76px] spread:w-[112px] spread:h-[112px]">
          {/* 빈칸은 늘 있다 — 조각이 "어디로 가야 하는지"를 말한다. 점선 테두리 대신
              옅은 채움 한 장(테두리 규율은 파일 머리 주석). */}
          <span className="absolute inset-0 rounded-xl bg-muted/60" aria-hidden />
          {/* 조각은 위에서 기울어진 채 떨어져 제자리에 앉는다. 앞 글자부터 순서대로.
              [2026-08-14] 채움색을 `bg-secondary/30`(세이지 초록)에서 **낱말 자신의 색**으로
              바꿨다(편집장 지적 "폭신한 글자만 왜 초록색 배경이야"). 이 섹션에서 주인공 낱말은
              시종 `--primary` 계열이다 — 무대 알약이 `pieceColor(0)`(=`--primary`) 16%로 차고,
              뜻 알기 장의 빈칸도 `bg-primary/20`으로 찬다. 그런데 이 장의 조각만 초록이라
              같은 낱말이 장마다 다른 색을 입었다. 초록은 여기 말고는 레일 4번 배지
              (`pieceColor(3)` = `--mint`, 무지개 정체성)뿐이라 그쪽과도 혼선을 만들었다.
              ⚠️ 제품 부록(`SyllableStack.tsx`)의 조각은 `bg-card`(흰 타일 + 그림자)다 —
                 그쪽으로 맞추는 안도 있었으나, 랜딩 지면이 이미 흰 종이라 조각이 종이에
                 묻어 "채워졌다"가 안 보인다. 되돌릴 일이 생기면 이 문단이 근거다. */}
          <span
            className={cn(
              'relative grid h-full w-full place-items-center rounded-xl bg-primary/20 shadow-sm',
              'text-2xl sm:text-[28px] spread:text-[40px] font-bold text-foreground transition-all duration-500 ease-out',
              step >= 1 ? 'opacity-100 translate-y-0 rotate-0' : 'opacity-0 -translate-y-4 -rotate-6',
            )}
            style={{ transitionDelay: step >= 1 ? `${i * 180}ms` : '0ms' }}
          >
            {s}
          </span>
        </span>
      ))}
    </div>
    <p
      className={cn(
        'mt-4 spread:mt-7 text-base spread:text-xl font-semibold text-foreground/70 transition-opacity duration-300',
        step >= 2 ? 'opacity-100' : 'opacity-0',
      )}
    >
      {pack.word.word}
    </p>
  </div>
);

/**
 * 마지막 장 — 부모가 아이에게 건네는 **심부름**. 여기만 아이가 아니라 부모의 자리다.
 * (2026-08-06: 이 장이 인출 시험에서 "집에서 찾아오기"로 바뀌었다 — `parentTalk.ts`.)
 */
/**
 * 🔴 **말풍선 대화다**(편집장 지시 2026-08-06 3차 — "엄마랑 애가 진짜 말풍선으로 대답하는
 *    것처럼, 경험을 파는 거야"). 질문 카드를 읽히는 게 아니라 **그 질문이 만드는 대화**를
 *    보여준다.
 *    - 부모 버블(왼쪽·중립) = 실제 생성기 질문(제품 자산 — `DEMO_TALK`).
 *    - 아이 버블(오른쪽·primary) = **연출된 대답**(랜딩 카피 — 제품이 만드는 문장이 아니다.
 *      편집장이 명시 지시한 경험 연출이라 경계를 여기 적는다). 자리·색은 앱 챗 관례 그대로 —
 *      아이 = 오른쪽 primary(`DESIGN.md` §7 사용자 버블).
 *    - 꼬리 모양도 앱 관례(`ChatBubble`): 왼쪽 화자 bl 꼬리 · 오른쪽 화자 br 꼬리.
 */
const TalkBeat = ({ pack, index: _index, step }: { pack: WordplayAssets; index: number; step: number }) => (
  /* 갈래 이름 배지("찾아오기")는 뺐다 — 오른쪽 지면의 안내문 정리와 같은 지시다(위 주석). */
  <div className="flex flex-col gap-2 spread:gap-2.5">
    <div
      className={cn(
        'mr-8 w-fit rounded-[16px] rounded-bl-[4px] bg-muted/70 px-3.5 py-2.5 transition-all duration-300 ease-out',
        'spread:px-4 spread:py-3',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      {/* [2026-09-05 · 채움] 펼침 버블 글자 15 → 16px. 이 장의 주인공은 «대화»인데
          422px 지면에서 15px는 아래 예시 줄(13px)과 크기 차이가 거의 없었다. */}
      <p className="text-[13px] sm:text-[14px] spread:text-base leading-relaxed text-foreground break-keep">
        {pack.talk.question}
      </p>
    </div>
    <div
      className={cn(
        'ml-8 w-fit self-end rounded-[16px] rounded-br-[4px] bg-primary px-3.5 py-2.5 shadow-sm transition-all duration-300 ease-out',
        'spread:px-4 spread:py-3',
        step >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <p className="text-[13px] sm:text-[14px] spread:text-base leading-relaxed text-primary-foreground break-keep">
        {pack.childReply}
      </p>
    </div>
    {/* 질문은 낱말마다 갈래째 달라진다 — 다른 낱말 둘의 실제 생성기 출력.
        ⚠️ **둘을 하나로 줄이지 않는다.** 감사(F-10)는 이 장의 주인공이 넷이라 하나로 줄이라
        했지만, 같은 날 편집장이 "갈래가 다른 둘"을 명시 지정했다(`appendixDemoBeats.ts` 주석 —
        의태어·감탄사 각 하나. 같은 품사 둘이면 같은 틀이 두 번 나와 다양함이 안 보인다).
        대신 대화와 이 블록 사이를 벌려 **주인공이 대화 하나로 읽히게** 한다.
        한 줄 강제(편집장 "글들은 한 줄을 넘지 않도록") — 좁은 폰에서는 끝이 줄어든다. */}
    {/* [2026-08-16 2차] **대답보다 늦게 온다**(편집장 "대답 예시와 다른 질문 2개를 너무 동시에
        보여줘서 조금 시간차 있도록"). 종전엔 아이 버블과 이 블록이 둘 다 `step >= 2`라 같은
        프레임에 떴고, 그래서 "대화 하나"와 "다른 낱말들"이 한 덩어리로 읽혔다 — 이 장의
        주인공은 대화이고 이 블록은 그 다음이다.
        🔴 단계(`STEP_AT`)를 늘리지 않고 **transition-delay**로 푼다 — 레이아웃을 한 픽셀도
           안 건드린다.
        ⚠️ [2026-08-30 정정] 여기 "지연은 읽는 시간을 안 뺏는다"고 적혀 있었다. **그때는 참이었고
           지금은 거짓이다** — 시연이 마지막 장에서 스스로 멈추던 시절의 문장이다. 무한 반복이
           되면서 이 지연이 읽을 시간을 200ms까지 깎았고(편집장 신고), 그래서 마지막 장에만
           `LAST_BEAT_MS`를 준다. **이 550ms를 고치면 그 값도 같이 다시 잰다.**
        ⚠️ 550ms = 아이 버블의 등장(300ms)이 **끝난 뒤** 시작되는 값이다. 겹치면 시간차를
           둔 의미가 없다. 형제들과 같은 문법으로 살짝 떠오르며 들어온다(translate-y-2).
        🔴 Tailwind `delay-[550ms]`가 아니라 **inline style**이다. 클래스는 DOM에 붙는데
           유틸리티가 생성되지 않아 `transition-delay`가 0s로 남았다(실측 — 아이 버블과 같은
           8656ms에 같이 떴다). 같은 이유로 이 파일의 글자 쌓기 조각도 이미 inline style로
           지연을 준다(`StackBeat`) — 이 파일 안에서 지연은 inline이 관례다.
           나갈 때는 0ms다 — 지연은 **들어올 때만** 뜻이 있고, 나갈 때 늦으면 잔상이 된다. */}
    <div
      style={{ transitionDelay: step >= 2 ? '550ms' : '0ms' }}
      className={cn(
        'mt-3 flex flex-col gap-1 transition-all duration-300 ease-out',
        'spread:mt-4 spread:gap-1.5',
        step >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <span className="text-[10.5px] spread:text-[11.5px] font-semibold tracking-wide text-foreground/70">
        {pack.moreLabel}
      </span>
      {/* 🔴 한 줄 강제(`text-ellipsis`)를 걷어냈다 — 좁은 폰에서 질문 끝이 잘렸다(700px 실촬영).
          대신 **낱말 칩 + 질문** 두 칸으로 갈라 어느 낱말의 질문인지 눈으로 먼저 잡히게 한다
          (편집장 지시 2026-08-06 "이런 질문도 있어요 식으로, 아래 질문 더 깔끔하게"). */}
      <ul className="flex flex-col gap-1.5 spread:gap-2">
        {pack.talkMore.map((m) => (
          <li key={m.word} className="flex items-start gap-2 rounded-[12px] bg-muted/40 px-3 py-2 spread:px-4 spread:py-3">
            <span className="shrink-0 rounded-full bg-card px-1.5 py-0.5 spread:px-2 spread:py-1 text-[10px] spread:text-xs font-bold text-foreground/80">
              {m.word}
            </span>
            <span className="text-[11px] sm:text-xs spread:text-sm leading-relaxed text-foreground/70 break-keep">
              {m.question}
            </span>
          </li>
        ))}
      </ul>
    </div>
  </div>
);

/**
 * Same sound — 영어 3장. **운(rime)이 같은 낱말을 모은다.**
 *
 * 한국어 3장(글자 쌓기)의 자리에 서는 다른 놀이다. 원본 화면은 `RhymeCollect.tsx`이고
 * 이 시연은 그 구성을 그대로 세운다: 오늘의 소리(운을 색으로 뗀 낱말) → 안내 한 줄 →
 * 낱말 타일 판. 안내문은 그 파일이 실제로 렌더하는 문장이다(지어내지 않는다).
 *
 * 🔴 **원본과 한 곳이 갈린다 — 모은 타일의 처리.** 실제 화면에서 맞힌 타일은 판에서 사라져
 *    선반으로 간다. 2.4초짜리 시연에서 그렇게 하면 «여섯 중 셋이 그냥 없어졌다»로 읽혀
 *    무엇이 일어났는지 안 보인다. 그래서 이 파일이 이미 쓰는 문법을 따른다 —
 *    **고른 것은 링 + 들림, 나머지는 흐림**(`ListenBeat`의 보기 카드와 같다).
 *    구조를 바꾸는 것이 아니라 «같은 사건을 시연의 시간 안에서 보이게» 하는 것이다.
 */
const RhymeBeat = ({ pack, step }: { pack: WordplayAssets; step: number }) => {
  const r = pack.rhyme!;
  /** 오늘의 낱말에서 운을 떼어 보여 준다 — `b` + `ig`. 아이가 볼 것은 뒷조각이다. */
  const head = r.anchor.slice(0, r.anchor.length - r.rime.length);
  const isMatch = (w: string) => r.answer.some((a) => a.toLowerCase() === w.toLowerCase());
  return (
    <div className="flex flex-col items-center text-center">
      {/* ── 오늘의 소리 ── 뜻이 아니라 **끝 글자**가 단서다. */}
      <p className="text-3xl spread:text-[40px] font-bold tracking-tight leading-none text-foreground">
        {head}
        <span className="text-primary-ink">{r.rime}</span>
      </p>
      <p
        className={cn(
          'mt-2 spread:mt-2.5 text-xs spread:text-sm text-muted-foreground transition-opacity duration-300',
          step >= 1 ? 'opacity-100' : 'opacity-0',
        )}
      >
        {pack.rhymeCue}
      </p>
      {/* ── 판 ── 타일은 원본과 같은 규격(≥44px · rounded-xl · 중립 헤어라인 · bg-card). */}
      <div
        className={cn(
          'mt-4 spread:mt-6 flex flex-wrap justify-center gap-2 spread:gap-2.5 transition-all duration-300 ease-out',
          step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2.5',
        )}
      >
        {r.board.map((w) => {
          const got = isMatch(w);
          return (
            <span
              key={w}
              className={cn(
                'grid min-h-[44px] spread:min-h-[52px] place-items-center rounded-xl border border-black/[0.06] bg-card',
                'px-3.5 spread:px-5 text-base spread:text-lg font-bold text-foreground shadow-sm',
                'transition-all duration-300 ease-out',
                step >= 2 && got && 'ring-2 ring-primary shadow-md -translate-y-1',
                /* 흐림만 — 채도는 빼지 않는다(`ListenBeat`의 D3-A 판정과 같은 이유). */
                step >= 2 && !got && 'opacity-40',
              )}
            >
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
};
