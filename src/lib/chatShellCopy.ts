/**
 * chatShellCopy.ts — **챗 화면의 «틀» 문구.** 저작 팔레트 밖에 사는, 아이가 읽는 글자 전부.
 *
 * ## 왜 있나 (2026-09-01 · 편집장 질문에서 시작)
 * 「게임 진입할 때 질문하는 문장도 번역됐나?」에 답하려고 경로를 훑다가,
 * **팔레트가 아니라 컴포넌트에 굳어 있는 한글 13개**가 나왔다. 영어 챗인데
 * - 모든 버블 옆 화자 이름표가 **「밀리」**(한글)
 * - 「친구가 기다리고 있어요」 · 「다섯 조각이 모여 책이 태어나요!」
 * - 「스케치하는 중…」 · 「점점 밝아지고 있어…」
 * 가 그대로 떴다. 저작 4,022줄을 옮겨 놓고 **화면의 틀은 한국어**였던 것이다.
 *
 * ## 버튼도 영어다 (편집장 정정 2026-09-01)
 * 처음 결정은 「버튼은 한국어로 둬도 된다」였는데, 게임 버튼을 보고 **뒤집혔다.**
 * 경계는 이제 «버튼이냐»가 아니라 **«누가 읽느냐»**다:
 * - **아이가 챗에서 누르는 것** → 영어 (여기 있는 것들)
 * - **부모가 읽는 것**(결제·로그인·약관·환불) → 한국어 (여기 없다 · 일부러)
 *
 * ## 언어는 서버가 정한 것을 받는다
 * 🔴 아이가 고른 `storyLanguage`가 아니다. `EN_CHAT`은 Edge 시크릿이라 프런트가 모른다 —
 *    아이가 고른 값으로 갈리면 플래그 OFF일 때 버블은 한국어인데 틀만 영어가 된다.
 *    `chatLanguageRef`(서버 응답 `chatLanguage`)를 내려 준다.
 */

export type ChatShellCopy = {
  /** 화자 이름표 — 모든 AI 버블 옆에 붙는다. 가장 자주 읽히는 글자다. */
  milliName: string;
  /** 아이 자신(동행 캐릭터 없을 때) · 동행이 있을 때의 호칭 */
  me: string;
  friend: string;
  /** 이름을 모를 때의 화자 폴백 */
  storyFriend: string;
  /** 시작 관문 */
  startTap: string;
  /**
   * `{name}` 자리에 **이미 조사가 붙은** 주어가 들어간다 — 한국어는 「달콩이가」,
   * 영어는 이름 그대로. 🔴 조사 결합은 여기서 하지 않는다(이 파일은 언어 중립이어야 한다) —
   * 호출부가 `withSubjectParticle`을 거쳐 넣는다. 이름이 없으면 `waitingNoName`.
   */
  waitingWithName: string;
  waitingNoName: string;
  soundNoticeGate: string;
  soundNoticeChat: string;
  /** 장면 사이 */
  sceneBirth: string;
  tapToContinue: string;
  /**
   * 편지(주인공 리빌) — `alt`는 여기 없다. a11y는 한국어 유지가 결정이다.
   * 🔴 `revealBrightening`은 **폴백**이다. 화면에 실제로 뜨는 것은 아래 셋이고,
   *    호출부가 `revealProgressLabel`로 직접 꽂는다(검수 지적 2026-09-01 —
   *    폴백만 번역해 놓고 «다 잡았다»고 보고할 뻔했다. 그 폴백은 도달조차 불가능했다).
   */
  revealBrightening: string;
  /** 초상을 그리는 동안 계속 뜨는 문구 — 리빌 대기의 «진짜» 글자다. */
  revealDrawing: string;
  /** 다 그렸을 때 */
  revealDone: string;
  /** 편지가 도착한 순간 (ADR-0045 «편지가 주인공을 데려온다») */
  letterArrived: string;
  /** 그림 만드는 중 */
  sketching: string;
  coloring: string;
  finishing: string;
  /** 게임 제안 버튼 — 아이가 누른다 */
  playGame: string;
  skipGame: string;
  /** 배달 실패 재시도 */
  retry: string;
};

const KO: ChatShellCopy = {
  milliName: "밀리",
  me: "나",
  friend: "친구",
  storyFriend: "이야기 친구",
  startTap: "톡! 눌러서 시작하기",
  waitingWithName: "{name} 기다리고 있어요",
  waitingNoName: "친구가 기다리고 있어요",
  soundNoticeGate: "소리가 나와요 · 볼륨을 켜주세요",
  soundNoticeChat: "친구 목소리가 나와요 · 볼륨을 켜주세요",
  sceneBirth: "다섯 조각이 모여 책이 태어나요!",
  tapToContinue: "탭하면 계속",
  revealBrightening: "점점 밝아지고 있어…",
  revealDrawing: "주인공을 그리고 있어요…",
  revealDone: "완료",
  letterArrived: "편지가 도착했어!",
  sketching: "스케치하는 중...",
  coloring: "색칠하는 중...",
  finishing: "마무리 중...",
  playGame: "게임하기",
  skipGame: "건너뛰기",
  retry: "응, 다시!",
};

/**
 * 영어 — 낱말 수준은 저작과 같은 자로 잰다(`check_en_word_level.ts --scope chat`).
 * 「밀리」는 음역이다(ADR-0048 — 고유명사라 어휘로 안 센다).
 */
const EN: ChatShellCopy = {
  milliName: "Milli",
  me: "Me",
  friend: "Friend",
  storyFriend: "Story Friend",
  startTap: "Tap to start!",
  waitingWithName: "{name} is waiting for you!",
  waitingNoName: "Your friend is waiting for you!",
  soundNoticeGate: "There is sound · Please turn the volume on",
  soundNoticeChat: "You will hear your friend · Please turn the volume on",
  sceneBirth: "Five pieces come together and make a book!",
  tapToContinue: "Tap to go on",
  revealBrightening: "It is getting brighter…",
  revealDrawing: "Drawing your hero…",
  revealDone: "All done!",
  letterArrived: "A letter came for you!",
  sketching: "Drawing lines...",
  coloring: "Adding color...",
  finishing: "Almost done...",
  playGame: "Play!",
  skipGame: "Not now",
  retry: "Yes, again!",
};

/** 그 언어의 틀 문구. `en`만 영어, 나머지(모르는 언어·없음)는 전부 한국어로 떨어진다. */
export const chatShellCopy = (language?: string): ChatShellCopy =>
  language === "en" ? EN : KO;

/**
 * `{name}` 한 자리를 채운다 — 이름이 비면 이름 없는 문장으로 간다.
 * `subject`는 **조사까지 붙은** 값이어야 한다(한국어). 영어는 이름 그대로 넣으면 된다.
 */
export const waitingLine = (c: ChatShellCopy, subject?: string): string => {
  const n = subject?.trim();
  return n ? c.waitingWithName.replace("{name}", n) : c.waitingNoName;
};
