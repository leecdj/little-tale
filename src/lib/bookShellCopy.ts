/**
 * bookShellCopy.ts — **책을 읽는 화면의 «틀» 문구.** 저작 산문 밖에 사는, 아이가 읽는 글자.
 *
 * ## 왜 있나 (편집장 지시 2026-09-02 · ADR-0052)
 *
 * 「step3에서 english를 고르면 챗·요약·제목·동화책·부록이 전부 영어」. 재 보니 **이야기는
 * 이미 다 영어로 나오고 있었고**(본문 48권·요약·제목·부록), 한국어로 남은 것은 그것을 담는
 * 화면의 틀이었다 — 「읽어줄게」 「다시 그리기」 「동화책이 완성됐어요!」.
 *
 * 챗 화면의 짝(`chatShellCopy.ts`)과 **같은 규약**이다. 나누는 이유는 언어 축이 다르기
 * 때문이다: 챗은 **서버가 정한** 언어를 쓰고(`chatLanguage`), 책은 **그 책의** 언어를 쓴다.
 *
 * ## 경계 — 여기 없는 것 (일부러)
 *
 * `chatShellCopy` 머리말의 그 경계 그대로다. **부모가 읽는 것은 여기 없다** —
 * 결제·로그인·약관·환불, 그리고 **복구·오류**(편집장 확정 2026-09-03 「이거는 부모로 두자」).
 * a11y(`aria-label`·`alt`)도 여기 없다 — 한국어 유지가 결정이다.
 *
 * 🔴 **완성 카드와 그 아래 CTA 띠도 여기 없다**(편집장 확정 2026-09-03, 캡처를 보고 판정).
 *    「동화책이 완성됐어요!」·「내 책장에서 보기」·「책 공유」·「{이름}의 다음 이야기,
 *    만들어 볼까요?」·「다음 모험 만들기」·「새 이야기 만들기」 — 한때 영어로 옮겼다가
 *    **되돌렸다.** 그 띠에서 하는 일은 전부 **부모의 일**이다(책장에 저장·링크 공유·
 *    다음 책을 또 만들지 결정). 책을 다 읽은 뒤 손이 가는 곳이지 이야기의 일부가 아니다.
 *    ⇒ **경계는 «책 안이냐 밖이냐»가 아니라 여전히 «누가 읽느냐»다.**
 *
 * 🔴 **뒤표지의 브랜드·AI 고지도 여기 없다.** 「글과 그림은 …의 이야기를 바탕으로 AI가
 *    만들었어요」는 AI 기본법(2026-01-22 시행)이 요구하는 **법적 고지**이고, 그 규제가
 *    보호하는 독자는 한국어를 읽는 보호자다. 번역 게이트를 통과시키려고 법적 고지의 언어를
 *    바꾸지 않는다 — `aiDisclosure.test.ts`가 그 문구의 존재를 잠그고 있다.
 */
export type BookShellCopy = {
  /**
   * 제목을 못 받은 책의 이름 — **표지에 인쇄되는 글자**다. 그래서 아이 몫이다.
   *
   * 🔴 아래 `opening`과 함께, 완성 카드·CTA 띠가 한국어로 되돌아갈 때(2026-09-03) **같이
   *    안 돌아온 둘**이다. 기준: 그 띠는 부모가 **결정하고 누르는** 자리(저장·공유·다음 책)이고,
   *    이 둘은 **책 자체의 정체와 상태**다 — 표지에 뭐라고 쓰였나, 지금 열리는 중인가.
   *    부모의 판단이 개입하지 않는다. (검수 권고로 남긴다 — 안 적으면 또 재론된다.)
   */
  myStorybook: string;
  /** [2026-10-09 부모 1분 모드] 결제 직전 초안 책을 DB에 저장하지 못했을 때(다시 누르면 된다). */
  saveBeforePayFailedTitle: string;
  /** [2026-10-11] 결제 없이 책장에 저장 — 저장됨 안내 · 카카오로 못 떠남 */
  savedToLibraryTitle: string;
  savedToLibraryDesc: string;
  kakaoStartFailedTitle: string;
  kakaoStartFailedDesc: string;
  saveBeforePayFailedDesc: string;
  /** [2026-10-09 부모 1분 모드] 로그인 안 한 채 무료 5장 끝에서 — 결제 전에 로그인이 필요하다고 먼저 알린다. */
  quickLockTitle: string;
  quickLockBody: string;
  quickLockLogin: string;
  quickLockLater: string;
  opening: string;
  /** 낭독 — 미리보기 화면이 `ReadAloudPlayer`에 꽂는다(작은 판/큰 판 두 벌). */
  readAloud: string;
  pause: string;
  pauseShort: string;
  gettingReady: string;
  /** `ReadAloudPlayer`의 기본 라벨(호출부가 안 줬을 때). */
  listen: string;
  pausePlayer: string;
  /**
   * 이름을 모를 때의 주인공 호칭 — **쪽 안에서만** 쓴다(잠금 쪽의 초상 이름표).
   * 완성 카드·CTA 띠의 같은 폴백은 한국어 리터럴이다(아래 🔴 참조).
   */
  heroFallback: string;
  /** 쪽 안 — 그림이 아직 없거나 실패했을 때 */
  pictureSoon: string;
  pictureResting: string;
  drawAgain: string;
  pageOf: string;
  pageLabel: string;
  /**
   * ── 부록 낱말놀이의 틀 (4단계 · 2026-09-03)
   * 🔴 인라인 삼항으로 흩지 않고 여기 모은 이유: 흩으면 **어휘 게이트가 못 잰다.**
   *    부록의 기존 영어(「Just did it」·「My book, p.N」)가 실제로 측정 밖에 있었다.
   */
  hearSentence: string;
  hearMeaning: string;
  hearWord: string;
  hearMeaningAgain: string;
  hearWordAgain: string;
  allDone: string;
  next: string;
  whereDidISeeIt: string;
  inMyBook: string;
  tapToStart: string;
  /**
   * ── 숨은 밀리 (2026-09-16 · 편집장 D3-a·D4-a)
   * 챗에서 이야기하던 밀리가 책 다섯 쪽에 숨어 있다. 아이가 찾아 누르면 두 번째 문구가 된다.
   * 🔴 **아이에게 직접 말을 거는 글자**라 여기 산다 — 부모의 결정이 개입하지 않는다.
   * 🔴 「밀리」는 음역이다(ADR-0048 — 고유명사라 어휘로 안 센다).
   */
  findMilli: string;
  foundMilli: string;
  /**
   * 낭독 목소리 이름 — **아이가 고르는 것**이라 언어를 따른다.
   * ⚠️ 순서는 여기가 아니라 `voicePersonas.PERSONA_UI`가 정한다(편집장 결정 2026-08-05 —
   *    첫 항목이 기본 목소리다). 여기는 **이름만** 준다.
   */
  personaMom: string;
  personaDad: string;
  personaGrandma: string;
  personaGrandpa: string;
  personaChild: string;
  /** 목소리 고르기 안내 — 아이가 읽는다. */
  whoReads: string;
  /**
   * 뒤표지 각인(판권면의 발행처 자리).
   * 🔴 «리틀테일»은 상호이므로 번역이 아니라 **그 언어의 표기**를 쓴다 — 영어 편지 서명
   *    (`authorLetter`의 `SIGNATURE_EN` = "Love, Little Tale")과 같은 표기여야 한 책 안에서
   *    발행처가 둘로 보이지 않는다.
   */
  imprint: string;
  /**
   * 🔴 **AI 생성 고지** — 장식이 아니라 **법정 표시**다(AI기본법 2026-01-22 시행 · CPL-P0-005).
   *    생성형 AI 결과물임을 **사람이 인식할 수 있게** 표시할 의무이고, 그 «사람»은 우리
   *    사용자가 아니라 **결과물을 보는 사람**이다 — 그래서 공유 링크로 받은 사람에게도 간다.
   *
   * ⚠️ 문구가 만족해야 하는 것 둘(`aiDisclosure.test.ts`가 잠근다):
   *    ① 사실을 흐리지 않는다 — 글과 그림을 AI가 만들었다
   *    ② 아이의 기여를 지우지 않는다 — 「그 아이의 이야기를 바탕으로」 + 누구의 이야기인지
   *    「AI가 다 만들었다」로 읽히면 ②가 거짓이 되고, ①을 빼면 표시 의무를 못 지킨다.
   *
   * `{author}` 자리에 작가명이 들어간다(`fill`).
   */
  aiDisclosure: string;
};

const KO: BookShellCopy = {
  myStorybook: "나만의 동화책",
  saveBeforePayFailedTitle: "잠시 후 다시 눌러 주세요",
  savedToLibraryTitle: "내 책장에 저장했어요",
  savedToLibraryDesc: "무료 장까지 열려 있어요. 결제하면 전체가 열려요.",
  kakaoStartFailedTitle: "카카오로 가지 못했어요",
  kakaoStartFailedDesc: "잠시 뒤 다시 눌러 주세요.",
  saveBeforePayFailedDesc: "동화책을 저장하지 못했어요",
  quickLockTitle: "남은 이야기와 대화 카드는 결제하면 열려요",
  quickLockBody: "결제하려면 로그인이 필요해요. 만든 동화는 그대로 이어져요.",
  quickLockLogin: "로그인하고 계속",
  quickLockLater: "조금 더 볼게요",
  opening: "동화책을 불러오는 중이에요…",
  readAloud: "읽어줄게",
  pause: "멈출게",
  pauseShort: "잠깐 멈출게",
  gettingReady: "준비 중…",
  listen: "들어보기",
  pausePlayer: "일시정지",
  heroFallback: "주인공",
  pictureSoon: "이 장면도 곧 예쁜 그림이 돼요",
  pictureResting: "그림이 잠깐 쉬어가고 있어요",
  drawAgain: "다시 그리기",
  pageOf: "전체 {total}장 중 {n}장째",
  pageLabel: "{n}장",
  hearSentence: "책 문장 듣기",
  hearMeaning: "뜻 듣기",
  hearWord: "낱말 듣기",
  hearMeaningAgain: "뜻 다시 듣기",
  hearWordAgain: "낱말 다시 듣기",
  allDone: "다 했어요",
  next: "다음",
  whereDidISeeIt: "{word}, 어디서 봤더라?",
  inMyBook: "내 책에서!",
  tapToStart: "화면을 누르면 바로 시작해요",
  findMilli: "숨겨진 밀리를 찾아라! 보이면 눌러줘",
  foundMilli: "앗 잡혔다!",
  personaMom: "엄마",
  personaDad: "아빠",
  personaGrandma: "할머니",
  personaGrandpa: "할아버지",
  personaChild: "아이",
  whoReads: "누구 목소리로 읽어줄까요?",
  imprint: "리틀테일",
  aiDisclosure: "글과 그림은 {author}의 이야기를 바탕으로 AI가 만들었어요.",
};

/**
 * 영어 — 낱말 수준은 저작과 같은 자로 잰다(`check_en_word_level.ts --scope chat`).
 * 🔴 조사가 없으므로 **이름 자리가 문장 안에서 옮겨간다** — 「{이름}의 다음 이야기」가
 *    「{name}'s next story」가 되는 식이다. 한국어 어순을 그대로 옮기지 않는다.
 */
const EN: BookShellCopy = {
  myStorybook: "My Storybook",
  saveBeforePayFailedTitle: "Please tap again in a moment",
  savedToLibraryTitle: "Saved to your library",
  savedToLibraryDesc: "The free pages are open. Buy to open the whole book.",
  kakaoStartFailedTitle: "Couldn’t open Kakao",
  kakaoStartFailedDesc: "Please tap again in a moment.",
  saveBeforePayFailedDesc: "We couldn't save your storybook",
  quickLockTitle: "The rest of the story and the talk cards open after purchase",
  quickLockBody: "Please log in to purchase. Your storybook will be right here.",
  quickLockLogin: "Log in and continue",
  quickLockLater: "Keep reading",
  opening: "Opening your storybook…",
  readAloud: "Read to me",
  pause: "Pause",
  pauseShort: "Pause",
  gettingReady: "Getting ready…",
  listen: "Listen",
  pausePlayer: "Pause",
  heroFallback: "your hero",
  pictureSoon: "This page gets its picture soon",
  pictureResting: "The picture is taking a little rest",
  drawAgain: "Draw it again",
  pageOf: "Page {n} of {total}",
  pageLabel: "p.{n}",
  hearSentence: "Hear the sentence",
  hearMeaning: "Hear what it means",
  hearWord: "Hear the word",
  hearMeaningAgain: "Hear it again",
  hearWordAgain: "Hear the word again",
  allDone: "All done!",
  next: "Next",
  whereDidISeeIt: "{word} — where did I see it?",
  inMyBook: "In my book!",
  tapToStart: "Tap the screen to start",
  findMilli: "Milli is hiding here! Tap to catch.",
  foundMilli: "Caught you!",
  personaMom: "Mom",
  personaDad: "Dad",
  personaGrandma: "Grandma",
  personaGrandpa: "Grandpa",
  personaChild: "Kid",
  whoReads: "Whose voice should read it?",
  imprint: "Little Tale",
  aiDisclosure: "The words and pictures were made by AI, based on {author}'s story.",
};

/** 그 책의 틀 문구. `en`만 영어, 나머지(모르는 언어·없음)는 전부 한국어로 떨어진다. */
export const bookShellCopy = (language?: string): BookShellCopy =>
  language === "en" ? EN : KO;

/**
 * `{키}` 자리를 채운다. 없는 키는 그대로 남는다(조용히 지우면 문장이 이상해진다).
 *
 * 🔴 값은 **문자열로 받는다** — 숫자를 그대로 넣으면 호출부마다 포맷이 갈린다.
 */
export const fill = (tpl: string, vars: Record<string, string>): string =>
  tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

/** 목소리 키 → 그 언어의 이름. 순서는 `voicePersonas.PERSONA_UI`가 정한다. */
export const personaLabel = (
  key: "mom" | "dad" | "grandma" | "grandpa" | "child",
  language?: string,
): string => {
  const c = bookShellCopy(language);
  return { mom: c.personaMom, dad: c.personaDad, grandma: c.personaGrandma,
           grandpa: c.personaGrandpa, child: c.personaChild }[key];
};
