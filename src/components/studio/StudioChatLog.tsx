/**
 * [게임화 2단계] 채팅 로그 렌더 — StoryStudio Messages 영역에서 추출.
 * 모든 모드 상시 사용. 무대 모드(sprout+companion)는 채팅 UI 그대로 + 풀스크린 테마 배경(StageBackdrop) — 2026-07-12 피벗.
 * (추출 당시의 "byte-동일 계약"은 그 리팩터 커밋 전용 게이트였음 — 이후 기능 변경 허용)
 */
import { MD_BAND_BOTTOM, PHONE_BAND_BOTTOM, PHONE_BAND_BOTTOM_READING, WIDE_BAND_BOTTOM } from "@/lib/stageWideCards";
import type { RefObject } from "react";
import { ChatBubble } from "@/components/ChatBubble";
import { TypingIndicator } from "@/components/ui/TypingIndicator";
import { CharacterRevealParcel } from "@/components/CharacterRevealParcel";
import { GameOfferButtons } from "@/components/studio/GameOfferButtons";
import { Button } from "@/components/ui/button";
import { AVATAR_SIZE } from "@/components/ui/AvatarPortrait";
import { BRAND_FACE_URL } from "@/components/ui/BrandFace";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { isLivingStageEnabled } from "@/lib/livingStageFlag";
import { hasUnconsumedCharacterReveal } from "@/lib/storyResume";
import { stageLightsDown } from "@/lib/stageRevealDim";
import { bandScrollLines, bandLineStyle } from "@/lib/stageBubbleBand";
import { shouldShowChatLoadingIndicator } from "@/lib/chatLoadingIndicator";
import type { BuiltInCharacter } from "@/lib/characterModels";
import type { Character } from "@/lib/bookTypes";
// 메시지 타입은 StoryStudio에서 export한 기존 타입을 그대로 import (이름 무변경)
import type { Message } from "@/pages/StoryStudio";
import { chatShellCopy } from "@/lib/chatShellCopy";

/**
 * [ADR-0048] **밀리 = 왼쪽(화자) · 아이가 만든 초상 = 오른쪽(주인공).**
 *
 * 종전에는 반대였다 — 브랜드 얼굴이 «아이 본인의 아바타»였고(BrandFace 주석 "빨간머리 = 나"),
 * 왼쪽 화자는 아이가 만든 캐릭터였다("나는 {주인공}이야"). 그 배치에서 밀리는 소유의 대상이
 * 될 수 없다 — 아이는 자기 자신의 인형을 사지 않는다.
 *
 * 뒤집으면 역할이 이렇게 선다: **밀리는 말을 거는 친구, 아이 캐릭터는 이야기의 주인공.**
 * 아이 캐릭터가 사라지는 게 아니라 오른쪽으로 옮겨 «나»의 자리를 갖는다.
 */
const MILLI_FACE_URL = BRAND_FACE_URL;
/** 화자 이름 — 인사 문장("안녕! 나는 밀리야.")과 **반드시 같아야 한다**(companionPalette 가드가 문장 쪽을 잠근다). */
/**
 * 화자 이름표 — **모든 AI 버블 옆에 붙는 가장 자주 읽히는 글자**다.
 * 영어 챗에서 여기만 한글이면 버블마다 언어가 갈린다(2026-09-01 실측으로 잡음).
 * 이름은 번역이 아니라 **음역**이다(ADR-0048 — 밀리는 고유명사).
 */
const milliName = (language?: string) => chatShellCopy(language).milliName;

interface StudioChatLogProps {
  messages: Message[];
  sayBubbles: string[];
  revealedBubbleCount: number;
  character: BuiltInCharacter | null;
  customCharacter: Character | undefined;
  /** 힌트 카드 답변 버블의 카드 톤·글리프 폴백용 스토리 테마 */
  theme?: string;
  /** 무대 모드(장면 배경 있음) — AI 버블을 반투명 머티리얼로 */
  onStage?: boolean;
  /**
   * 🔴 **선택 카드가 떠 있는가** — 띠의 아랫변을 가른다 (편집장 지시 2026-10-06).
   *
   * 지시: 「**버블은 읽힐 때 절대로 가려지면 안 돼. 그 무엇에도.**」
   *
   * 읽는 동안에는 아래에 **밀리밖에 없다**(카드는 모든 줄이 열린 뒤에 뜬다). 그런데 띠의
   * 아랫변은 **카드 기준**(449px)으로 잡혀 있어서, 읽는 내내 쓰지도 않는 자리를 비워 두고
   * 글칸이 짧은 폰에서 **102px** 로 짜부라졌다 — 그래서 내용이 상자를 꽉 채우고 **위로
   * 12px 삐져나가 보드(z-20)에 덮였다**(실측: 글 top 193 · 띠 top 205 · 보드 bottom 205).
   *
   * 그래서 **읽는 동안만** 아랫변을 밀리 머리까지 내린다(폰 240 = 바닥 80 + 밀리 160).
   * 카드가 뜨면 **검증된 지금 자리로 돌아간다** — 카드·띠 커플링을 건드리지 않는다
   * (그 커플링은 이미 두 번 깨졌다: 63px 빈틈 · 83px 침범, `stageWideCards.ts`).
   */
  cardsUp?: boolean;
  isLoading: boolean;
  /**
   * [초상 탭-공개] 활성 아바타에 "열 수 있음" 신호를 띄울지 — StoryStudio가 판정
   * (shouldOfferPortraitReveal). 신호가 붙는 아바타는 숨쉬기와 **같은 하나**다:
   * 한 화면에 초대는 하나여야 아이가 어디를 눌러야 할지 헷갈리지 않는다.
   */
  portraitRevealable?: boolean;
  onPortraitReveal?: () => void;
  messagesEndRef: RefObject<HTMLDivElement>;
  /** 스크롤 컨테이너 자체 ref — 바닥 근접 판정(자동 스크롤 게이팅)용 */
  containerRef: RefObject<HTMLDivElement>;
  /** [T5] Q1 생성 실패 버블의 "응, 다시!" — 없으면 버튼을 안 그린다(중간 턴 실패엔 카드가 복원되므로 불필요) */
  onRetryFirstQuestion?: () => void;
  /**
   * [영어 챗 2026-09-01] 이 판의 언어 — **서버가 정한 값**(`chatLanguage`)이다.
   * 🔴 아이가 고른 `storyLanguage`가 아니다. 플래그는 Edge 시크릿이라 프런트가 모른다.
   */
  language?: string;
  /** [ADR-0037·0042] 보류된 다음 질문(편지 뒤·게임 뒤) 배달 실패의 "응, 다시!" — 진행 버튼이 사라진 자리의 유일한 탈출구 */
  onRetryHeldQuestion?: () => void;
  /** [ADR-0042] 게임 제안 버튼 게이트 = choicesReady(낭독 끝·읽기시간·상한). 카드와 같은 신호 */
  gameOfferReady?: boolean;
  /** [ADR-0042] 이미 골랐나 — 둘 다 disabled */
  gameOfferDecided?: boolean;
  onGameOfferPlay?: (offer: { question: number; cardIdx: 0 | 1 | null }) => void;
  onGameOfferDecline?: () => void;
  /**
   * [무대 위의 주인공] 지금 아이가 서 있는 무대 배경 — **리빌 편지 한 곳에만** 쓴다.
   * 말풍선·아바타는 이 값을 보지 않는다(아바타는 순백 원판이 계약이다 · `faceCrop`).
   */
  stageSceneSrc?: string;
  stageSceneFallbackSrc?: string;
}

export const StudioChatLog = (props: StudioChatLogProps) => {
  const { messages, sayBubbles, revealedBubbleCount, character, customCharacter, theme, onStage = false, cardsUp = false,
    isLoading, portraitRevealable = false, onPortraitReveal, messagesEndRef, containerRef, onRetryFirstQuestion,
    onRetryHeldQuestion, gameOfferReady = false, gameOfferDecided = false, onGameOfferPlay, onGameOfferDecline,
    stageSceneSrc, stageSceneFallbackSrc, language } = props;
  const companion = isCompanionChatEnabled();
  /** 이 화면의 틀 문구 — 표는 `chatShellCopy.ts` 한 곳이다. */
  const shell = chatShellCopy(language);
  // AI(왼쪽) 말풍선·로딩 인디케이터(입력 중 "...") 공용 = **밀리 고정**.
  //   초상이 도착해도 안 바뀐다 — 화자는 처음부터 끝까지 한 사람이라야 아이가 «밀리»를 배운다.
  const aiAvatarUrl = companion ? MILLI_FACE_URL : undefined;
  /** 오른쪽(아이) 아바타 = 아이가 만든 캐릭터 초상. 아직 안 구워졌으면 undefined → 자리표 마스코트. */
  const authorFaceUrl = companion ? character?.imageUrl : undefined;

  // D7: 마지막 AI 메시지의 인덱스 (character-reveal 제외) — 버블 reveal 대상.
  let lastAiIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].isAI && messages[i].block !== "character-reveal") {
      lastAiIdx = i;
      break;
    }
  }
  // 버블 시퀀서가 마지막 AI 메시지를 순차 공개 중인지 = reveal 대기 인디케이터(#1)가 뜨는 조건.
  // 이게 true면 하단 전역 로딩 인디케이터(#2)를 숨겨 "..." 이중 표시를 막는다(피날레 겹침 버그).
  const bubbleRevealActive =
    companion && lastAiIdx >= 0 && sayBubbles.length > 0 && revealedBubbleCount < sayBubbles.length;

  // [S10] 숨쉬기 상호 배타 — 어떤 인디케이터(#1 reveal 대기 or #2 전역 로딩)든 떠 있으면
  // 그 인디케이터의 아바타(TypingIndicator, breathe 상시)가 유일한 "살아있는 지점"이고
  // 히스토리 버블 아바타는 전부 정지. 인디케이터가 없을 때(=사고 시간, 카드 대기)만
  // 마지막 AI 버블 아바타가 숨쉰다. 이 규칙이 "한 화면 최대 1개 맥동"을 증명 가능하게 한다
  // (2026-07-30 리뷰 반례: 로딩 중 직전 버블+인디케이터 2개 동시 맥동).
  const indicatorVisible =
    bubbleRevealActive || shouldShowChatLoadingIndicator({ isLoading, bubbleRevealActive });

  /**
   * [살아 있는 무대] **말풍선 띠** — 스크롤 칼럼이 아니라 보드 아래 고정된 띠 (ADR-0060).
   *
   * 왜 띠인가: 무대에는 보드(위)·밀리(가운데)·카드(아래)가 같이 산다. 채팅이 스크롤 칼럼이면
   * 말풍선이 위로 자라 보드를 덮고, 아래로 자라 밀리를 덮는다. 띠는 **지금 하는 말만** 담는다 —
   * 지난 말은 위로 작아지며 사라지고, 아이가 «고른 것»의 기록은 보드가 대신 남긴다.
   *
   * 🔴 컴포넌트를 숨기지 않고 **제자리에서 다시 그린다.** 숨기면 다섯 배선이 같이 죽는다 —
   *    `containerRef`(스크롤 근접 판정) · `messagesEndRef` · `onPortraitReveal` ·
   *    `TypingIndicator` · 재시도 버튼. 같은 개편에서 «PieceTracker 를 숨겨 조각 착지 좌표를
   *    죽인» 검수 FAIL 을 이미 냈다(2026-09-30). 배선은 두고 그림만 바꾼다.
   *
   * 🔴 **소포는 띠를 «끄지» 않는다 — 소포만 들어 올린다** (편집장 2026-10-01).
   *
   *    종전엔 `banded` 에 `!hasUnconsumedCharacterReveal(messages)` 를 곱했다. 의도는
   *    「소포가 뜨는 **순간**만 띠가 물러난다」였는데, 「소비 안 됨」의 실제 길이는
   *    **편지 배달 → 다음 질문 도착**이다. 즉 **한 턴 전체**다.
   *
   *    그 창에서 화면은 통째로 옛 챗으로 돌아갔다 — 편집장이 폰에서 보고 보낸 스크린샷을
   *    테스트로 재현하니: **찢은 종이 0장 · 옛 유리 3장 · 아바타 4개 · 아이 답과 이름표 노출.**
   *    「이게 이전꺼랑 이번거랑 코드가 섞여있어」가 이것이었다. 무대 조각(보드·밀리·배경)은
   *    멀쩡히 켜져 있는데 **말만 옛날 것**이라, 아이가 처음 겪는 턴이 가장 깨져 보였다.
   *
   *    그래서 띠는 **항상 띠**로 두고, 소포는 띠 **밖**(아래 `liftParcel` 오버레이)에
   *    가운데로 띄운다 — 좁은 띠에 넣으면 찌그러진다는 원래 이유는 그대로 지켜진다.
   *
   *    ⚠️ 판정 함수는 바꾸지 않는다. 소포 **뒤에 재시도 안내가 붙는 경로**가 실재하고
   *    (`StoryStudio.tsx` deliverHeldQuestion 실패 → `block: "retry-notice"`), 마지막 블록만
   *    보면 소포가 `idx !== lastAiIdx` 에 걸려 사라진다 — `lastAiIdx` 는 정의상
   *    `character-reveal` 을 건너뛰기 때문이다. 「소비됨의 판정은 배열이 진실」이라는 이
   *    리포의 계약(`hasUnconsumedOffer`)을 그대로 쓴다.
   */
  const banded = onStage && isLivingStageEnabled();

  /**
   * 🔴 소포를 띠 **밖**으로 들어 올리나 — 띠는 켜 둔 채.
   *
   * 띠 안쪽은 `overflow-hidden` 이라 소포를 그 안에 두면 잘린다. 그래서 map 에서는 null 을
   * 돌려주고(아래 `character-reveal` 분기), 컨테이너 **형제**로 가운데에 띄운다.
   */
  /* 🔴 판정은 `stageLightsDown` 하나다 — `StoryStudio` 의 암전과 **같은 값**을 먹어야 한다.
       따로 적으면 어둠만 켜지거나(까만 화면) 편지만 뜬다(결함 복귀). 사유 = 그 파일 머리. */
  const liftParcel = stageLightsDown({
    stageOn: banded,
    hasUnconsumedReveal: hasUnconsumedCharacterReveal(messages),
  });
  /** 들어 올릴 소포 — 가장 **나중** 것 하나(여러 개가 쌓이는 경로는 없지만 최신이 진실). */
  const parcelMsg = liftParcel
    ? [...messages].reverse().find((m) => m.block === "character-reveal")
    : undefined;

  return (
    <>
    {/* 🔴 [살아 있는 무대] 들어 올린 소포 — 띠는 켜 둔 채 **그 위에 가운데로** 띄운다.
        · 띠 안쪽(`overflow-hidden`)에 두면 잘리고, 띠를 끄면 한 턴 내내 옛 챗이 돌아온다.
          두 번째가 편집장이 폰에서 본 결함이다(2026-10-01).
        · z 는 보드(20)보다 위다 — 이 순간은 «가운데 놓인 사물»이고 보드가 가리면 안 된다.
        · `pointer-events-none` 껍데기 + 안쪽만 되살림: 무대의 탭-애니웨어를 막지 않는다
          (띠에서 같은 실수로 재시도 버튼을 죽인 적이 있다 — 검수 FAIL 2026-09-30).
        ⚠️ 배경을 어둡게 깔지 **않았다.** 깔면 「소포만 보이는 순간」이 되지만 그건 새 연출이고,
           편집장이 시안에서 고른 적이 없다. 프리뷰에서 보고 정한다. */}
    {parcelMsg && (
      <div data-stage-parcel className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-5">
        {/* 🔴 데스크톱 상한이 **초상의 진짜 크기**를 정한다 — 편집장 확정 2-나 「1.4배」(2026-10-01).
            초상은 이 폭의 76%다. 종전 360px에서는 274px이 나왔다(320이 아니라). 448px을 내려면
            448÷0.76 = 590px이 필요하다. `CharacterRevealParcel`의 `PORTRAIT_W`와 **한 쌍**이라
            한쪽만 올리면 아무 일도 안 일어난다. */}
        <div className="pointer-events-auto w-full max-w-[320px] md:max-w-[590px]">
          <CharacterRevealParcel
            language={language}
            key={parcelMsg.id ?? "reveal-lifted"}
            text={parcelMsg.text}
            phase={parcelMsg.revealPhase === "done" ? "done" : "generating"}
            revealProgress={parcelMsg.revealProgress}
            revealProgressLabel={parcelMsg.revealProgressLabel}
            portraitUrl={parcelMsg.portraitUrl}
            characterName={customCharacter?.name}
            stageSceneSrc={stageSceneSrc}
            stageSceneFallbackSrc={stageSceneFallbackSrc}
            /* 🔴 여기까지 왔다는 것은 `liftParcel` 이 참이라는 뜻 = 무대판이다(차림 ON). */
            stageDressed
          />
        </div>
      </div>
    )}
    <div
      ref={containerRef}
      className={
        banded
          ? /* 자리 = ADR-0060 확정 px. 폰 왼 28·오른 16·아래에서 449 / 데스크톱 395·46·317.
               `justify-end` = 새 줄이 **아래에** 서고 지난 줄이 위로 밀린다.

               🔴 `top` 을 반드시 준다(검수 지적 2026-09-30) — `bottom` 만 주면 상자 높이가
                  내용만큼 늘어나 `overflow-hidden` 이 **아무것도 자르지 않는다.** 그러면
                  「위로 넘치면 사라진다」를 지키는 것은 줄 수 상한뿐인데, 타이핑 인디케이터·
                  재시도 버튼·게임 제안 버튼은 **그 상한을 안 거치고 더 쌓인다.**

               🔴 **그 `top` 은 `0` 이다 — 146px 이 아니다** (2026-10-06 정정).
                  이 주석은 오래 「top = 보드 아랫변 +10px(폰 146 / 데스크톱 100)」이라는
                  **산술을 적고 있었는데 코드는 `top-0`** 이었다. 코드가 맞다:
                  보드(`StagePieceBoard`)는 **흐름에 있고**(`pt-[26px]`, absolute 가 아니다)
                  이 띠의 부모(`flex-1 … relative`)가 **보드 다음에** 열린다. 그래서
                  `top-0` 은 이미 «보드 아랫변»이고, 거기에 146 을 더하면 **보드 높이를
                  두 번 세는 것**이다(그 사고를 고친 것이 커밋 843801d7 「띠가 보드 높이를
                  두 번 세던 것」). 산술만 남아 있으면 다음 사람이 그 되돌림을 또 한다 —
                  그래서 숫자를 지우고 **왜 0 인지**를 적는다.

               🔴 `pointer-events-none` 은 **껍데기에만** 건다. 종전엔 이것만 걸고 끝내서
                  띠 안의 재시도 버튼과 게임 제안 버튼이 **눌리지 않았다**(검수 FAIL) —
                  재시도 버튼은 Q1 실패 때 «유일한 탈출구»라고 이 파일 아래 주석이 말하는 그것이다.
                  보드(`StagePieceBoard`)에서 그대로 베껴 온 것인데, 보드에는 누를 것이 없고
                  띠에는 있다. 빈 자리는 통과시키고(무대 탭-애니웨어), 그린 것은 안쪽에서 되살린다. */
            /* 🔴 [스크롤 ⓐ 2026-10-01] `overflow-hidden` → **세로 스크롤**.
                 「스크롤하면 이전 텍스트들은 위에서 볼 수 있어야 해」(편집장). 띠 **안에서만**
                 올라간다 — 무대는 그대로다(밀리·카드·보드가 자리를 안 옮긴다).

                 🔴 `stage-band-fade` 가 **위쪽 가장자리를 지운다.** 없으면 올라간 말풍선이
                    보드 밑으로 «들어가다 잘린» 모양이 되는데, 보드 칸이 반투명이라
                    **비쳐서 겹쳐 보인다**(편집장이 시안에서 바로 잡아냈다). 층 순서(띠 10 <
                    보드 20)만으로는 안 되고, 닿기 전에 사라져야 한다.

                 ⚠️ `justify-end` 는 그대로 — 줄이 적을 때 아래에 붙는다. 스크롤이 생겨도
                    짧은 턴에서는 종전과 같은 자리에 선다. */
            `pointer-events-none absolute top-0 ${cardsUp ? PHONE_BAND_BOTTOM : PHONE_BAND_BOTTOM_READING} left-[28px] right-[16px] z-10 ` +
            /* 🔴 **`justify-end` 를 뺐다 — 그것 때문에 과거 채팅을 못 올려 봤다**
                 (편집장 2026-10-06: 「스크롤 하면서 과거 채팅 볼 수 있는 거지? 전처럼」).

               `justify-content:flex-end` + `overflow-y-auto` 는 알려진 함정이다 — 넘친 내용이
               **위로 나가는데 스크롤 영역에 안 잡혀** 영영 닿을 수 없다. 브라우저 실측:

                   전: scrollHeight 200 = clientHeight 200  →  **스크롤 불가**(첫 줄은 띠 밖 top 116)
                   후: scrollHeight **303** > 200           →  올려서 첫 줄이 보인다

               대신 **첫 자식에 `mt-auto`** 를 준다(`[&>*:first-child]:mt-auto`). 줄이 적을 때
               아래에 붙는 성질은 그대로이고, 넘칠 때만 스크롤이 생긴다.
               ⚠️ 이 띠는 2026-10-01 에 「상한 → 스크롤로」 바꾸며 스크롤을 전제했는데,
                  `justify-end` 가 남아 **그때부터 줄곧 스크롤이 죽어 있었다.** */
            "flex flex-col [&>*:first-child]:mt-auto overflow-y-auto overscroll-contain stage-band-fade " +
              /* 🔴 띠 아래 여백 — `md:` 는 **시안의 317 그대로**, 넓고 키 큰 화면에서만 380 으로 비킨다
                 (띠 328→265px, 한 줄쯤 덜 보인다). 카드를 키우느라 내준 자리다.
                 ⚠️ 이 값은 카드판 폭·「톡!」 큐와 **한 셋**이다 — 세 값이 다 `stageWideCards.ts` 에 있다.
                    이것만 줄이면 큐와의 사이가 비고(실제로 63px 났다), 카드만 키우면 카드가 띠를 덮는다. */
            `${MD_BAND_BOTTOM} ${WIDE_BAND_BOTTOM} md:left-[395px] md:right-[46px] ` +
            /* 🔴 [불이 꺼진다 2026-10-01] 편지가 떠 있는 동안 띠를 **투명하게** 비운다.
                 어둠만 깔아서는 부족했다 — 실화면에서 「보리를 만나봐!」가 띠의 질문 문장과
                 **글자끼리 겹쳐** 둘 다 안 읽혔다(암전은 밝기를 낮출 뿐 글자를 지우지 않는다).
                 편집장이 고른 시안(1-가)에서도 말풍선은 아예 없었다.

                 ⚠️ **끄지 않고 투명하게만** 한다. 언마운트하면 `containerRef`·`messagesEndRef`·
                    재시도 버튼·타이핑 인디케이터가 같이 죽는다 — 같은 개편에서 이미 한 번 낸
                    검수 FAIL 이다(2026-09-30). 배선은 살리고 그림만 뺀다.
                 ⚠️ `banded` 는 **건드리지 않는다.** 그걸 끄면 한 턴 내내 옛 챗이 돌아온다
                    (편집장이 폰에서 본 그 결함 — 이 파일 위 주석). */
            (liftParcel ? " opacity-0 transition-opacity duration-300" : " transition-opacity duration-300")
          : "flex-1 overflow-y-auto px-4 py-5 sm:py-6 short:py-2 scroll-smooth"
      }
    >
      <div
        className={
          banded
            ? /* 🔴 `pointer-events-auto` = 껍데기에서 끈 것을 **그린 것에만** 되살린다.
                 이게 없으면 재시도·게임 제안 버튼이 보이기만 하고 안 눌린다(검수 FAIL 2026-09-30). */
              "pointer-events-auto flex flex-col items-start gap-[7px]"
            : "max-w-2xl lg:max-w-4xl mx-auto space-y-4 sm:space-y-5"
        }
      >
        {(() => {
          // companion ON + sayBubbles 있을 때 마지막 AI 메시지를 버블 reveal로 표시 (lastAiIdx는 위에서 계산)
          const showBubbleRevealForIdx = (idx: number) =>
            companion && sayBubbles.length > 0 && idx === lastAiIdx;

          const aiDisplayName = milliName(language);

          return messages.map((msg, idx) => {
            /* ⚠️ 걸러내되 `messages.map` 의 **인덱스 산술은 건드리지 않는다**(`idx === lastAiIdx`
               판정이 아래 세 분기에서 쓰인다). 그래서 배열을 필터하지 않고 null 을 돌려준다. */
            /* 🔴 [스크롤 ⓐ] 지난 턴은 띠에 남는다 — 올리면 보인다.
               · **아이가 고른 카드도 남는다**(편집장 2026-10-05: 「예전 텍스트를 스크롤 위로 하면
                 선택한 카드랑 텍스트 기존에 보였잖아, 그 구간을 유지하자」).
                 🔴 이것은 **앞선 지시를 뒤집는 것**이다 — 종전 주석은 「오른쪽에는 아무것도 안 나올
                 거야, 선택된 카드나」였고 그래서 `!msg.isAI` 를 통째로 걸렀다. 보드가 카드 **그림**을
                 남기긴 하지만 «무슨 말이었는지»는 안 남긴다 — 스크롤백이 하던 일은 그게 아니었다.
               · 지난 턴의 **특수 블록**(재시도 안내·게임 제안·소포)은 **여전히 안 남긴다** —
                 지나간 버튼이 되살아나면 아이가 옛 선택지를 다시 누른다. 아래 줄은 안 건드렸다. */
            if (banded && idx !== lastAiIdx && msg.block) return null;

            // [ADR-0042] 게임 제안 — 일반 AI 버블(시퀀서 reveal)로 그리고, 낭독이 끝난 뒤 버튼을 붙인다.
            const gameOfferButtons =
              msg.block === "game-offer" && msg.gameOffer && idx === lastAiIdx && gameOfferReady &&
              onGameOfferPlay && onGameOfferDecline ? (
                <GameOfferButtons
                  language={language}
                  banded={banded}
                  decided={gameOfferDecided}
                  onPlay={() => onGameOfferPlay(msg.gameOffer!)}
                  onSkip={onGameOfferDecline}
                />
              ) : null;

            if (msg.block === "character-reveal") {
              /* 🔴 띠에서는 여기서 그리지 않는다 — 띠 안쪽은 `overflow-hidden` 이라 잘린다.
                 컨테이너 **형제**로 가운데에 띄운다(아래 `liftParcel` 오버레이). 종전엔 이걸
                 위해 띠를 통째로 껐고, 그 바람에 한 턴 내내 옛 챗이 돌아왔다. */
              if (banded) return null;
              /* 저장분 정규화 — done이 아닌 값은 전부 대기로 본다(StoryStudio가 복원 시 재착수한다). */
              const phase = msg.revealPhase === "done" ? "done" : "generating";
              return (
                /* [1-E 2026-08-04] 아바타·이름표를 넘기지 않는다 — 이 순간은 말풍선이 아니라
                   가운데 놓인 사물이다. 챗 크롬을 지우는 것이 "다르다"의 첫 번째 신호다. */
                <CharacterRevealParcel
                  language={language}
                  key={msg.id ?? `reveal-${idx}`}
                  text={msg.text}
                  phase={phase}
                  revealProgress={msg.revealProgress}
                  revealProgressLabel={msg.revealProgressLabel}
                  portraitUrl={msg.portraitUrl}
                  characterName={customCharacter?.name}
                  stageSceneSrc={stageSceneSrc}
                  stageSceneFallbackSrc={stageSceneFallbackSrc}
                  /* 🔴 **옛 챗 인라인 경로** — 플래그가 꺼졌거나 무대가 아닌 판이다.
                     `banded` 를 그대로 넘긴다(여기선 언제나 false 지만, 값을 **적어 둬야**
                     다음 사람이 「어느 쪽인가」를 묻지 않는다). 되돌림 경로의 화면은
                     한 픽셀도 바뀌면 안 된다(절대룰 #6 · 2026-10-01 검수 FAIL). */
                  stageDressed={banded}
                />
              );
            }

            // D7: companion ON + sayBubbles + 마지막 AI 메시지 → 버블별 순차 reveal
            if (msg.isAI && showBubbleRevealForIdx(idx)) {
              const visibleBubbles = sayBubbles.slice(0, revealedBubbleCount);
              /* 🔴 띠에서는 «지난 줄이 위로 작아지며 남는다» — 꼬리 몇 줄만 살리고 나이를 매긴다
                 (ADR-0060). 자르는 것은 **화면뿐**이다: 시퀀서·낭독은 `sayBubbles` 전체로 돈다. */
              const lines = banded
                ? bandScrollLines(visibleBubbles)
                : visibleBubbles.map((item, i) => ({
                    item,
                    age: visibleBubbles.length - 1 - i,
                    desktopOnly: false,
                  }));
              return (
                <div
                  key={msg.id ?? idx}
                  className={
                    banded
                      ? "flex flex-col items-start gap-[7px]"
                      : "flex flex-col gap-2 animate-fade-in"
                  }
                >
                  {lines.map(({ item: bubble, age, desktopOnly }, lineIdx) => {
                    /* 🔴 key 는 **줄의 자리**로 짓는다 — 나이로 지으면 안 된다.
                       스크롤 ⓐ 이후 모든 줄의 나이가 0 이라 `length-1-age` 가 전부 같아져
                       **key 가 겹쳤고**, React 가 낡은 노드를 남겨 **첫 줄이 두 번** 보였다
                       (폰 실측 2026-10-01: 말풍선 3개인데 화면에 4장). */
                    const key = `${msg.id ?? idx}-bubble-${lineIdx}`;
                    /* ⚠️ flag OFF 폴백 경로의 DOM 은 **한 노드도 늘리지 않는다**(절대룰 #6) —
                       래퍼는 띠에서만 씌운다. 종전엔 `display:contents` 래퍼를 양쪽에 씌웠는데,
                       레이아웃엔 무해해도 폴백 경로의 트리를 바꾸는 것이라 되돌렸다. */
                    const bubbleEl = (
                      <ChatBubble
                        key={banded ? undefined : key}
                        message={bubble}
                        isAI
                        onStage={onStage}
                        language={language}
                        paper={banded}
                        aiName={banded ? undefined : aiDisplayName}
                        aiImageUrl={banded ? undefined : aiAvatarUrl}
                        // [S10] 숨쉬기는 마지막(활성) AI 메시지의 마지막 버블 아바타만 —
                        // 한 화면에 하나만 맥동(과자극 경계). 인디케이터가 떠 있으면 그쪽이 우선.
                        // ⚠️ 띠에는 아바타가 없다(밀리 본인이 아래에 선다) — 숨쉬기는 밀리가 가져간다.
                        breatheAvatar={!banded && !indicatorVisible && age === 0}
                        revealAvatar={!banded && !indicatorVisible && age === 0 && portraitRevealable}
                        onAvatarReveal={onPortraitReveal}
                      />
                    );
                    if (!banded) return bubbleEl;
                    return (
                      <div
                        key={key}
                        className={`w-full transition-[transform,opacity] duration-300 ${desktopOnly ? "hidden md:block" : ""}`}
                        style={bandLineStyle(age)}
                      >
                        {bubbleEl}
                      </div>
                    );
                  })}
                  {revealedBubbleCount < sayBubbles.length && (
                    /* 다음 버블 대기 — 마스코트 포함 공용 인디케이터 (첫 버블 대기 시에도 마스코트 노출)
                       ⚠️ 띠에서는 인디케이터가 줄 하나를 먹는다. 상한(폰 3)을 지키려고 여기서
                          빼지는 않는다 — 인디케이터가 사라지면 «밀리가 말을 멈췄다»로 읽힌다. */
                    <TypingIndicator className="py-2" avatarUrl={aiAvatarUrl} onStage={onStage} paper={banded} />
                  )}
                  {gameOfferButtons}
                </div>
              );
            }

            // 답변 후: sayBubbles를 메시지에 저장해 3개 버블 히스토리 유지
            if (msg.isAI && msg.sayBubbles && msg.sayBubbles.length > 0) {
              const stored = msg.sayBubbles;
              /* 🔴 이 분기도 띠의 계약을 받는다 — 아이가 답한 뒤 «생각하는 동안» 화면에 떠 있는
                 것이 바로 이 분기다. 여기만 유리로 두면 같은 말이 답하기 전후로 모양이 바뀐다. */
              const storedLines = banded
                ? bandScrollLines(stored)
                : stored.map((item, i) => ({ item, age: stored.length - 1 - i, desktopOnly: false }));
              return (
                <div
                  key={msg.id ?? idx}
                  className={
                    banded
                      ? "flex flex-col items-start gap-[7px]"
                      : "flex flex-col gap-2 animate-fade-in"
                  }
                >
                  {storedLines.map(({ item: bubble, age, desktopOnly }, lineIdx) => {
                    /* 🔴 위 분기와 같은 이유 — key 는 줄의 자리로 짓는다(나이는 전부 0 이다). */
                    const key = `${msg.id ?? idx}-bubble-${lineIdx}`;
                    const bubbleEl = (
                      <ChatBubble
                        key={banded ? undefined : key}
                        message={bubble}
                        isAI
                        onStage={onStage}
                        language={language}
                        paper={banded}
                        aiName={banded ? undefined : aiDisplayName}
                        aiImageUrl={banded ? undefined : aiAvatarUrl}
                        // [S10] 마지막 AI 메시지(사고 시간에 화면에 떠 있는 그 메시지)의
                        // 마지막 버블 아바타만 숨쉬기 — 스크롤백 동시 맥동 방지.
                        // 로딩 중(인디케이터 표시)엔 직전 메시지도 정지(상호 배타).
                        breatheAvatar={!banded && !indicatorVisible && idx === lastAiIdx && age === 0}
                        revealAvatar={!banded && !indicatorVisible && idx === lastAiIdx && age === 0 && portraitRevealable}
                        onAvatarReveal={onPortraitReveal}
                      />
                    );
                    if (!banded) return bubbleEl;
                    return (
                      <div
                        key={key}
                        className={`w-full transition-[transform,opacity] duration-300 ${desktopOnly ? "hidden md:block" : ""}`}
                        style={bandLineStyle(age)}
                      >
                        {bubbleEl}
                      </div>
                    );
                  })}
                  {gameOfferButtons}
                </div>
              );
            }

            const bubble = (
              <ChatBubble
                key={msg.id ?? idx}
                message={msg.text}
                isAI={msg.isAI}
                onStage={onStage}
                      language={language}
                /* 🔴 띠에서는 단문 버블도 종이다 — 여기만 유리로 남으면 «재시도 안내»나
                   티저 같은 단문 턴에서 갑자기 말풍선 모양이 바뀐다(무대에 구멍이 하나 남는다).
                   ⚠️ 아이(오른쪽) 버블은 **종이가 아니다** — 코랄 말풍선 그대로 둔다. 아바타를 뺐으므로
                      «누가 한 말인지»를 가르는 단서가 색뿐이다.
                      🔴 2026-10-05 전까지 이 자리 주석은 「아이 버블은 띠에 오지 않는다」였다 — 이제 온다. */
                paper={banded && msg.isAI}
                aiName={companion && !banded ? aiDisplayName : undefined}
                aiImageUrl={msg.isAI && !banded ? aiAvatarUrl : undefined}
                breatheAvatar={!banded && !indicatorVisible && msg.isAI && idx === lastAiIdx}
                revealAvatar={!banded && !indicatorVisible && msg.isAI && idx === lastAiIdx && portraitRevealable}
                onAvatarReveal={onPortraitReveal}
                /* 🔴 띠에서는 **양쪽 다 아바타가 없다.** URL 을 비우는 것만으로는 안 사라진다 —
                   `AvatarPortrait` 가 URL 없을 때 `<Mascot>`(코랄 원 + SVG 얼굴)을 그리는 것이
                   계약이라, 비우면 **마스코트가 대신 뜬다**(2026-10-05 검수가 잡았다. 내 테스트는
                   `<img>` 만 세고 있어 초록이었고, 나는 그 초록을 「아바타 0개」로 보고했다).
                   그래서 자리 자체를 없애는 `hideAvatar` 를 내린다. URL 은 그대로 둬도 되지만
                   의도를 두 번 적어 두는 쪽이 읽기 쉬워 같이 비운다. */
                hideAvatar={banded}
                authorFaceUrl={!msg.isAI && companion && !banded ? authorFaceUrl : undefined}
                /* [ADR-0048] 오른쪽 이름표 = **주인공 이름**(아이가 지은 것). 종전의 작가 이름이 아니다 —
                   작가 이름은 표지 바이라인에 그대로 남는다(ADR-0027 저자성). */
                characterName={
                  msg.isAI || banded
                    ? undefined
                    : companion
                      ? character?.name || shell.friend
                      : character?.name || shell.me
                }
                characterImageUrl={msg.isAI || banded ? undefined : companion ? undefined : character?.imageUrl}
                characterFaceBox={msg.isAI ? undefined : character?.portraitFaceBox}
                hintCard={msg.isAI ? undefined : msg.hintCard}
                theme={theme}
              />
            );

            /**
             * [T5] Q1 생성 실패 버블에만 재시도 버튼. 이 화면엔 선택 카드도 입력창도 없어서
             * 버튼이 없으면 그 자리가 막다른 골목이다(복구가 부모의 새로고침뿐이었다).
             * `retryAction`으로 분기하는 이유 = `block: "retry-notice"`는 중간 턴 실패에도 쓰이는데
             * 거긴 이전 카드가 복원되므로 버튼이 중복이 된다.
             */
            // [ADR-0037] 티저 뒤 다음 질문 배달이 끝내 실패한 자리. 진행 버튼을 없앤 뒤로
            //   이 버블이 유일한 탈출구다 — 위 T5와 같은 이유, 같은 모양.
            const retryHandler =
              msg.retryAction === "first-question"
                ? onRetryFirstQuestion
                : msg.retryAction === "held-question"
                  ? onRetryHeldQuestion
                  : undefined;
            if (retryHandler) {
              return (
                <div key={msg.id ?? idx} className="flex flex-col gap-2">
                  {bubble}
                  {/* ⚠️ ChatBubble의 AI 행 구조(`flex gap-2.5 sm:gap-3` + 아바타)를 **그대로 미러**해서
                      버튼이 말풍선 왼쪽 모서리에 정렬된다. 폭은 `AVATAR_SIZE`를 재사용 — 매직넘버를
                      박으면 아바타 크기가 바뀔 때 조용히 어긋난다.
                      가운데 정렬하면 안 된다: 넓은 뷰포트에서 버튼이 **아이 말풍선 영역**(우측·bg-primary·
                      흰 글씨)으로 흘러가 "이미 말한 것"처럼 읽힌다(데스크탑 1440 실측). */}
                  <div className="flex gap-2.5 sm:gap-3">
                    {/* 🔴 띠에는 아바타가 없다 — 스페이서를 그대로 두면 버튼만 아바타 폭만큼
                        오른쪽으로 밀려 종이 쪽지의 왼쪽 모서리와 어긋난다(검수 지적 2026-09-30).
                        «아바타 행을 미러한다»는 위 규칙의 전제가 띠에서는 성립하지 않는다. */}
                    {!banded && <div aria-hidden className="shrink-0" style={{ width: AVATAR_SIZE }} />}
                    <Button
                      type="button"
                      size="lg"
                      onClick={retryHandler}
                      className="touch-target animate-pop shadow-md hover:shadow-lg"
                    >
                      {shell.retry}
                    </Button>
                  </div>
                </div>
              );
            }

            /* 🔴 띠는 `items-start` 라 자식이 **내용 폭**으로 줄어든다 — 그러면 `ChatBubble` 안의
               「아이 답은 오른쪽」 정렬이 **먹히지 않는다**(2026-10-05 실화면: 고른 카드가 왼쪽에 붙었다).
               아이 버블만 폭을 꽉 채워 그 정렬을 되살린다. AI 쪽은 `w-fit` 이라야 종이가 글 길이에
               맞게 찢기므로 **건드리지 않는다.** */
            if (banded && !msg.isAI) {
              return (
                <div key={msg.id ?? `me-${idx}`} className="w-full">
                  {bubble}
                </div>
              );
            }
            return bubble;
          });
        })()}

        {/* [회상 제거 2026-08-02] 여기 있던 조각 회상(S9, SummaryRecall)을 걷어냈다 —
            요약·제목이 결정론 즉답(실측 0.8~1.6s)이라 채울 대기가 없고, 같은 조각 연출이
            미리보기 이미지 대기(조각 극장)로 이사했다. 로딩 표시는 종전 점 3개 그대로. */}
        {shouldShowChatLoadingIndicator({ isLoading, bubbleRevealActive }) ? (
          /* [2026-08-01] 대기 인디케이터에는 탭-공개 링을 **걸지 않는다**(CEO 실사용 관찰).
             종전엔 여기에도 revealable을 넘겼는데, 이 아바타는 다음 AI 버블이 들어설 바로
             그 자리에 같은 48px 크롬으로 뜬다 — 아이 눈에는 "첫 버블에 링이 켜졌다가
             (버블 reveal 시작 → 인디케이터가 그룹 안쪽 :138로 이동, 링 없음) 꺼지고,
             3번째 버블에서 다시 켜지는" 깜빡임이었다. 신호는 한 턴에 한 번, 마지막 버블에서만.
             ⚠️ 여기에 revealable을 되돌리려면 그 깜빡임부터 설명할 것. */
          <TypingIndicator avatarUrl={aiAvatarUrl} onStage={onStage} paper={banded} />
        ) : null}
        <div ref={messagesEndRef} />
      </div>
    </div>
    </>
  );
};
