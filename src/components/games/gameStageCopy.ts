/**
 * gameStageCopy.ts — **게임 화면에 실제로 보이는 글자** 전부. 딱 다섯 개다.
 *
 * ## 왜 파일이 따로인가
 * 게임은 거의 무언극이라 문구가 컴포넌트 안에 상수로 흩어져 있었다. 그래서 영어화 감사 때
 * 🔴 **내가 두 곳을 놓쳤다** — JSX 텍스트 노드(`>글자<`)만 grep했는데 클리어 축하는 삼항의
 * else 자리에, 미끄럼틀 플레어는 삼항 양쪽에 있었다(검수 지적 2026-09-01).
 * 한곳에 모으면 다음 사람은 grep이 아니라 **이 표**를 본다.
 *
 * ## 무엇이 여기 없나 (일부러)
 * - **버튼 라벨** — `숙이기`·`점프`·`건너뛰기`. 편집장 결정: 버튼은 한국어로 남긴다.
 * - **`aria-label`** — 같은 결정. 보이는 글자가 아니라 읽어 주는 말이다.
 * 둘 다 «영어로 안 된 것»이 아니라 «영어로 안 하기로 한 것»이다. 지우거나 옮기지 말 것.
 *
 * ## 소리말을 고른 이유
 * `씽!`·`부스트!`는 뜻이 아니라 **속도의 소리**다. 그래서 번역이 아니라 같은 자리의 소리말로
 * 골랐다(`Whee!`·`Zoom!`) — 둘 다 그림책이 쓰는 소리말이고 어휘 목록의 감탄사 예외에 이미 있다.
 */

/** 그 언어의 게임 화면 문구. `en`만 영어, 나머지는 전부 한국어로 떨어진다. */
export type GameStageCopy = {
  /** 클리어 축하 — 기본 톤(대부분의 게임) */
  clear: string;
  /** 클리어 축하 — `clearTone="gentle"`(유인 게임 등: 모였다 + 해냈다를 한 번에) */
  clearGentle: string;
  /** 게임을 불러오는 동안 */
  loading: string;
  /** 미끄럼틀 손맛 플레어 — 크게 민 순간 */
  flareBig: string;
  /** 미끄럼틀 손맛 플레어 — 보통 */
  flareSmall: string;
};

const KO: GameStageCopy = {
  clear: "해냈다!",
  clearGentle: "다 모여서 친구가 됐어! 해냈어!",
  loading: "준비 중…",
  flareBig: "부스트!",
  flareSmall: "씽!",
};

const EN: GameStageCopy = {
  clear: "You did it!",
  clearGentle: "Everyone is together now! You did it!",
  loading: "Getting ready…",
  flareBig: "Zoom!",
  flareSmall: "Whee!",
};

/**
 * 🔴 언어는 **서버가 정한 것**(`chatLanguage`)이지 아이가 고른 `storyLanguage`가 아니다.
 * `EN_CHAT` 플래그는 Edge 시크릿이라 프런트가 모른다 — 아이가 고른 값으로 갈리면
 * 플래그 OFF일 때 챗은 한국어인데 게임만 영어가 된다(같은 함정을 챗 문구에서 이미 재현했다).
 */
export const gameStageCopy = (language?: string): GameStageCopy =>
  language === "en" ? EN : KO;
