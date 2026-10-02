/**
 * characterRevealCopy.ts — 주인공 리빌 편지의 문구 (ADR-0045).
 *
 * ## 왜 고정 한 줄인가
 * 앞선 티저 오퍼 카피는 Q4(조력자) 답을 문장에 실어 개인화했다. 리빌은 Q1~Q2 자리라 실을
 * 답이 아직 없고, 실을 이유도 없다 — 이 문장이 가리키는 것은 아이가 고른 무엇이 아니라
 * **화면에 곧 나타날 얼굴 하나**다. 개인화가 없으면 TTS 캐시 키도 하나라, 이 문장은
 * 세션당 합성이 아니라 **전역 1회 합성**으로 끝난다(원가·지연 둘 다 0에 수렴).
 *
 * ## 왜 아이 이름을 안 부르는가
 * ADR-0043 — 아이 이름은 Q1 인사 한 문장에서만 부른다. 여기서 또 부르면 그 규칙이 깨진다.
 * **"작가님"이 그 자리를 대신한다**(편집장 결정 2026-08-30). 실명이 아니라 호칭이라
 * ADR-0043을 건드리지 않으면서, 이 얼굴이 **누구의 것인지**를 문장이 먼저 말한다 —
 * 종전 "우리"는 아이와 companion을 한 편으로 묶었지만 소유가 흐렸다.
 * 같은 호칭을 쓰는 **라이브 소비처는 책의 작가 편지 하나**다(`authorLetter.ts`).
 * ⚠️ 결제 화면은 반대다 — `PaywallGate`는 "작가님"을 **금지**하고 테스트가 그것을 강제한다
 *    (`PaywallGate.test.tsx`: `queryByText(/작가님/)`이 null). 사유가 이 자리를 뒷받침한다:
 *    "작가님"은 **챗에서 아이를 부르던 in-world 호칭**이라 부모 채널(결제)로 새면 화자가
 *    캐릭터가 된다. 즉 이 호칭의 집은 챗이고, 여기가 그 집이다.
 *    (`paywallCopy.paywallAuthorLabel`은 살아있는 호출부 0건 — 근거로 삼지 말 것.)
 *
 * ## 문장 규율 (companion-copy-review)
 * - 완결형 서술어 · 청유형(P1/P9) — 물음표를 쓰지 않는다. 편지는 **아이의 대답을 기다리지 않고**
 *   스스로 열리므로(ADR-0045 결정 2), 물음이면 아이가 답할 곳을 찾다가 편지가 혼자 열리는 걸 본다
 *   (티저 오퍼가 2026-08-05에 겪고 고친 그대로).
 * - 쉬운 어휘(P6) — '주인공'은 4세에게도 그림책에서 익숙한 낱말이다.
 */

/**
 * 편지 문구 — 편지가 앉기 **전에** 뜨고 낭독된다(`ttsFallbackGate`가 이 블록을 통과시킨다).
 * 시간 순서는 `revealLetterTiming.ts`가 단일 소스다.
 */
export const CHARACTER_REVEAL_TEXT = "작가님의 동화 주인공을 만나봐!";

/**
 * 영어판 — 편집장 지적 2026-09-01(「영어 책 들어가면 "작가님의 동화주인공을 만나봐"…
 * 영어 채팅으로 들어가면 영어로 나와야 해」).
 *
 * ## 「작가님」이 사라진 자리는 `your`가 맡는다
 * 위 주석대로 이 호칭이 하는 일은 **소유를 말하는 것**이다("이 얼굴은 누구의 것인가").
 * 영어에서 아이를 `Author!`라고 부르면 4~8세에게 안 통하고 어른 말투가 된다 —
 * 같은 일을 `your`가 더 쉽게 한다. 호칭이 아니라 **기능**을 옮겼다.
 *
 * ## 문장 규율은 그대로
 * 물음표를 쓰지 않는다(편지는 아이의 대답을 기다리지 않고 스스로 열린다) · 완결형 ·
 * 쉬운 낱말(`hero`는 그림책 낱말) · 짧게(낭독이 카드 도착보다 길면 유령 목소리가 된다).
 *
 * ⚠️ 이 문장은 **낭독된다**. 영어 스크립트라 `chatTurnVoiceFor`가 영어 연기 지시로 읽는다.
 */
export const CHARACTER_REVEAL_TEXT_EN = "Come and meet your story hero!";

/**
 * 그 판의 편지 문구.
 * 🔴 언어는 **서버가 정한 값**(`chatLanguage`)이다 — 아이가 고른 `storyLanguage`가 아니다.
 *    `EN_CHAT` 플래그를 프런트가 모르기 때문(같은 함정을 게임·챗 문구에서 이미 재현했다).
 */
export const characterRevealText = (language?: string): string =>
  language === "en" ? CHARACTER_REVEAL_TEXT_EN : CHARACTER_REVEAL_TEXT;

/* ──────────────────────────────────────────────────────────────────────────
   [받는 사람이 적혀 있다] 편집장 확정 3-다, 2026-10-01

   아래 문구들은 **화면에만** 뜬다 — 낭독되는 것은 위 `CHARACTER_REVEAL_TEXT` 하나 그대로다.
   🔴 그래서 `REVEAL_NARRATION_SPEECH_MS`(2440ms 실측)를 다시 잴 일이 없다. 낭독 문장을
      바꿨다면 재야 했고, 그 경고는 `revealLetterTiming.ts:70`에 있다.

   왜 봉투 «겉면»인가: 편집장이 고른 안의 뜻은 「이 편지에 받는 사람이 적혀 온다」였다.
   위쪽 문장을 갈아 치우면 낭독과 화면이 어긋나므로, 적는 자리는 **봉투 아래 띠**다 —
   삼각 플랩(위 64%)과 밀랍 봉인(64% 지점)이 비워 둔 유일한 면이다.
   ────────────────────────────────────────────────────────────────────────── */

/** 봉투 겉면 — 작은 머리말. 「누가 받는 편지인가」를 먼저 말한다. */
export const REVEAL_ADDRESS_LABEL = "받는 사람";
export const REVEAL_ADDRESS_LABEL_EN = "To";

/**
 * 봉투 겉면 — 받는 사람.
 * 🔴 아이 이름이 아니라 **호칭**이다(ADR-0043 — 실명은 Q1 인사 한 문장에서만).
 *    위 파일 머리 주석의 「작가님」 규율을 그대로 쓴다.
 */
export const REVEAL_ADDRESS_TO = "작가님께";
export const REVEAL_ADDRESS_TO_EN = "Dear Author";

/** 열린 뒤 — 초상 아래 작은 줄. 「이 얼굴이 누구의 것인가」를 못박는다. */
export const REVEAL_DONE_CAPTION = "작가님이 만든 주인공";
export const REVEAL_DONE_CAPTION_EN = "The hero you made";

/**
 * 받침 판정 — FE 지역 구현이다(FE에서 `_shared`를 런타임 import 하는 선례가 없다,
 * `lib/appendix/parentTalk.ts:61`과 같은 규율).
 *
 * ⚠️ **`_shared/koreanJosa.ts`의 «미러»가 아니다.** 비한글 이름에서 값이 갈린다:
 *    거기 `josa()`는 끝 글자가 한글 음절 범위 밖이어도 `(code-0xac00)%28 !== 0`이 되어
 *    「을」을 고르고, 여기는 **읽을 수 없다**를 명시적으로 돌려 「를」로 간다.
 *    두 코드가 만나는 라이브 경로는 없지만, 「미러니까 같겠지」로 읽고 한쪽만 고치면
 *    그때 어긋난다 — 그 차이를 `characterRevealCopy.test.ts`가 값으로 박아 뒀다.
 */
const hasFinalConsonant = (name: string): boolean | null => {
  const last = name.trim().slice(-1).charCodeAt(0);
  if (!Number.isFinite(last) || last < 0xac00 || last > 0xd7a3) return null;
  return (last - 0xac00) % 28 !== 0;
};

/**
 * 열린 뒤 — 큰 줄. 아이가 **지은 이름**이 들어간다.
 *
 * ⚠️ 여기 들어오는 이름은 **캐릭터 이름**이지 아이 이름이 아니다(ADR-0043 그대로).
 *    `CharacterRevealParcel`은 `customCharacter?.name`을 받는데, 그 값은 이름 짓기 화면에서
 *    아이가 주인공에게 붙인 것이다.
 * 이름이 없으면(복원·즉석 캐릭터) 이름 없는 판으로 진다 — 빈 조사(「를 만나봐!」)를 내지 않는다.
 */
export const revealDoneHeadline = (name?: string, language?: string): string => {
  const n = (name ?? "").trim();
  if (language === "en") return n ? `Meet ${n}!` : "Meet your hero!";
  if (!n) return "네 주인공을 만나봐!";
  // 한글이 아니면(영문·숫자) 받침을 읽을 수 없다 — 열린 소리로 치고 「를」로 간다.
  const fin = hasFinalConsonant(n) ?? false;
  return `${n}${fin ? "을" : "를"} 만나봐!`;
};

/** 그 판의 봉투 겉면·열린 뒤 문구 묶음 — 언어 분기를 한 곳에 둔다. */
export const revealLetterCopy = (language?: string) =>
  language === "en"
    ? {
        addressLabel: REVEAL_ADDRESS_LABEL_EN,
        addressTo: REVEAL_ADDRESS_TO_EN,
        doneCaption: REVEAL_DONE_CAPTION_EN,
      }
    : {
        addressLabel: REVEAL_ADDRESS_LABEL,
        addressTo: REVEAL_ADDRESS_TO,
        doneCaption: REVEAL_DONE_CAPTION,
      };
