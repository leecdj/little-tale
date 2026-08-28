/**
 * [게임화 2단계] 채팅 로그 렌더 — StoryStudio Messages 영역에서 추출.
 * 모든 모드 상시 사용. 무대 모드(sprout+companion)는 채팅 UI 그대로 + 풀스크린 테마 배경(StageBackdrop) — 2026-07-12 피벗.
 * (추출 당시의 "byte-동일 계약"은 그 리팩터 커밋 전용 게이트였음 — 이후 기능 변경 허용)
 */
import type { RefObject } from "react";
import { ChatBubble } from "@/components/ChatBubble";
import { TypingIndicator } from "@/components/ui/TypingIndicator";
import { PreviewOfferParcel } from "@/components/PreviewOfferParcel";
import { GameOfferButtons } from "@/components/studio/GameOfferButtons";
import { Button } from "@/components/ui/button";
import { AVATAR_SIZE } from "@/components/ui/AvatarPortrait";
import { BRAND_FACE_URL } from "@/components/ui/BrandFace";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { shouldShowChatLoadingIndicator } from "@/lib/chatLoadingIndicator";
import type { BuiltInCharacter } from "@/lib/characterModels";
import type { Character } from "@/lib/bookTypes";
// 메시지 타입은 StoryStudio에서 export한 기존 타입을 그대로 import (이름 무변경)
import type { Message } from "@/pages/StoryStudio";

/** companion 모드 작가(아이) 아바타 = 브랜드 얼굴(힌트 823장의 주인공). 경로는 BrandFace가 단일 소스. */
const AUTHOR_FACE_URL = BRAND_FACE_URL;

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
  /** [ADR-0037·0042] 보류된 다음 질문(편지 뒤·게임 뒤) 배달 실패의 "응, 다시!" — 진행 버튼이 사라진 자리의 유일한 탈출구 */
  onRetryHeldQuestion?: () => void;
  /** [ADR-0042] 게임 제안 버튼 게이트 = choicesReady(낭독 끝·읽기시간·상한). 카드와 같은 신호 */
  gameOfferReady?: boolean;
  /** [ADR-0042] 이미 골랐나 — 둘 다 disabled */
  gameOfferDecided?: boolean;
  onGameOfferPlay?: (offer: { question: number; cardIdx: 0 | 1 | null }) => void;
  onGameOfferDecline?: () => void;
}

export const StudioChatLog = (props: StudioChatLogProps) => {
  const { messages, sayBubbles, revealedBubbleCount, character, customCharacter, theme, onStage = false,
    isLoading, portraitRevealable = false, onPortraitReveal, messagesEndRef, containerRef, onRetryFirstQuestion,
    onRetryHeldQuestion, gameOfferReady = false, gameOfferDecided = false, onGameOfferPlay, onGameOfferDecline } = props;
  const companion = isCompanionChatEnabled();
  // AI 말풍선·로딩 인디케이터(입력 중 "...") 공용 — 캐릭터 생성 후엔 둘 다 마스코트 대신 초상
  const aiAvatarUrl = companion ? character?.imageUrl : undefined;

  // D7: 마지막 AI 메시지의 인덱스 (preview-offer 제외) — 버블 reveal 대상.
  let lastAiIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].isAI && messages[i].block !== "preview-offer") {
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

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto px-4 py-5 sm:py-6 short:py-2 scroll-smooth">
      <div className="max-w-2xl lg:max-w-4xl mx-auto space-y-4 sm:space-y-5">
        {(() => {
          // companion ON + sayBubbles 있을 때 마지막 AI 메시지를 버블 reveal로 표시 (lastAiIdx는 위에서 계산)
          const showBubbleRevealForIdx = (idx: number) =>
            companion && sayBubbles.length > 0 && idx === lastAiIdx;

          const aiDisplayName = character?.name || "이야기 친구";

          return messages.map((msg, idx) => {
            // [ADR-0042] 게임 제안 — 일반 AI 버블(시퀀서 reveal)로 그리고, 낭독이 끝난 뒤 버튼을 붙인다.
            const gameOfferButtons =
              msg.block === "game-offer" && msg.gameOffer && idx === lastAiIdx && gameOfferReady &&
              onGameOfferPlay && onGameOfferDecline ? (
                <GameOfferButtons
                  decided={gameOfferDecided}
                  onPlay={() => onGameOfferPlay(msg.gameOffer!)}
                  onSkip={onGameOfferDecline}
                />
              ) : null;

            if (msg.block === "preview-offer") {
              /* 저장분 정규화 — 옛 세션은 `choice`(2026-08-05 이전)를 들고 있고, 그 단계는
                 이제 없다. done이 아닌 값은 전부 대기로 본다(StoryStudio가 복원 시 재착수한다). */
              const phase = msg.previewPhase === "done" ? "done" : "generating";
              return (
                /* [1-E 2026-08-04] 아바타·이름표를 넘기지 않는다 — 이 순간은 말풍선이 아니라
                   가운데 놓인 사물이다. 챗 크롬을 지우는 것이 "다르다"의 첫 번째 신호다. */
                <PreviewOfferParcel
                  key={msg.id ?? `preview-${idx}`}
                  text={msg.text}
                  phase={phase}
                  previewProgress={msg.previewProgress}
                  previewProgressLabel={msg.previewProgressLabel}
                  previewImageUrl={msg.previewImageUrl}
                  previewStoryText={msg.previewStoryText}
                />
              );
            }

            // D7: companion ON + sayBubbles + 마지막 AI 메시지 → 버블별 순차 reveal
            if (msg.isAI && showBubbleRevealForIdx(idx)) {
              const visibleBubbles = sayBubbles.slice(0, revealedBubbleCount);
              return (
                <div key={msg.id ?? idx} className="flex flex-col gap-2 animate-fade-in">
                  {visibleBubbles.map((bubble, bIdx) => (
                    <ChatBubble
                      key={`${msg.id ?? idx}-bubble-${bIdx}`}
                      message={bubble}
                      isAI
                      onStage={onStage}
                      aiName={aiDisplayName}
                      aiImageUrl={aiAvatarUrl}
                      // [S10] 숨쉬기는 마지막(활성) AI 메시지의 마지막 버블 아바타만 —
                      // 한 화면에 하나만 맥동(과자극 경계). 인디케이터가 떠 있으면 그쪽이 우선.
                      breatheAvatar={!indicatorVisible && bIdx === visibleBubbles.length - 1}
                      revealAvatar={!indicatorVisible && bIdx === visibleBubbles.length - 1 && portraitRevealable}
                      onAvatarReveal={onPortraitReveal}
                    />
                  ))}
                  {revealedBubbleCount < sayBubbles.length && (
                    /* 다음 버블 대기 — 마스코트 포함 공용 인디케이터 (첫 버블 대기 시에도 마스코트 노출) */
                    <TypingIndicator className="py-2" avatarUrl={aiAvatarUrl} onStage={onStage} />
                  )}
                  {gameOfferButtons}
                </div>
              );
            }

            // 답변 후: sayBubbles를 메시지에 저장해 3개 버블 히스토리 유지
            if (msg.isAI && msg.sayBubbles && msg.sayBubbles.length > 0) {
              return (
                <div key={msg.id ?? idx} className="flex flex-col gap-2 animate-fade-in">
                  {msg.sayBubbles.map((bubble, bIdx) => (
                    <ChatBubble
                      key={`${msg.id ?? idx}-bubble-${bIdx}`}
                      message={bubble}
                      isAI
                      onStage={onStage}
                      aiName={aiDisplayName}
                      aiImageUrl={aiAvatarUrl}
                      // [S10] 마지막 AI 메시지(사고 시간에 화면에 떠 있는 그 메시지)의
                      // 마지막 버블 아바타만 숨쉬기 — 스크롤백 동시 맥동 방지.
                      // 로딩 중(인디케이터 표시)엔 직전 메시지도 정지(상호 배타).
                      breatheAvatar={!indicatorVisible && idx === lastAiIdx && bIdx === msg.sayBubbles!.length - 1}
                      revealAvatar={!indicatorVisible && idx === lastAiIdx && bIdx === msg.sayBubbles!.length - 1 && portraitRevealable}
                      onAvatarReveal={onPortraitReveal}
                    />
                  ))}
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
                aiName={companion ? aiDisplayName : undefined}
                aiImageUrl={msg.isAI ? aiAvatarUrl : undefined}
                breatheAvatar={!indicatorVisible && msg.isAI && idx === lastAiIdx}
                revealAvatar={!indicatorVisible && msg.isAI && idx === lastAiIdx && portraitRevealable}
                onAvatarReveal={onPortraitReveal}
                authorFaceUrl={!msg.isAI && companion ? AUTHOR_FACE_URL : undefined}
                characterName={msg.isAI ? undefined : (companion ? (customCharacter?.authorName || "친구") : (character?.name || "나"))}
                characterImageUrl={msg.isAI ? undefined : (companion ? undefined : character?.imageUrl)}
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
                    <div aria-hidden className="shrink-0" style={{ width: AVATAR_SIZE }} />
                    <Button
                      type="button"
                      size="lg"
                      onClick={retryHandler}
                      className="touch-target animate-pop shadow-md hover:shadow-lg"
                    >
                      응, 다시!
                    </Button>
                  </div>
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
          <TypingIndicator avatarUrl={aiAvatarUrl} onStage={onStage} />
        ) : null}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};
