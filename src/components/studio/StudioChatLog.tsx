/**
 * [게임화 2단계] 채팅 로그 렌더 — StoryStudio Messages 영역에서 추출.
 * 모든 모드 상시 사용. 무대 모드(sprout+companion)는 채팅 UI 그대로 + 풀스크린 테마 배경(StageBackdrop) — 2026-07-12 피벗.
 * (추출 당시의 "byte-동일 계약"은 그 리팩터 커밋 전용 게이트였음 — 이후 기능 변경 허용)
 */
import type { RefObject } from "react";
import { ChatBubble } from "@/components/ChatBubble";
import { TypingIndicator } from "@/components/ui/TypingIndicator";
import { PreviewOfferBubble } from "@/components/PreviewOfferBubble";
import { PortraitRevealCard } from "@/components/studio/PortraitRevealCard";
import { SummaryRecall } from "@/components/studio/SummaryRecall";
import { isCompanionChatEnabled } from "@/lib/companionFlag";
import { shouldShowChatLoadingIndicator } from "@/lib/chatLoadingIndicator";
import type { RecallCard } from "@/lib/summaryRecall";
import type { BuiltInCharacter } from "@/lib/characterModels";
import type { Character } from "@/lib/bookTypes";
// 메시지 타입은 StoryStudio에서 export한 기존 타입을 그대로 import (이름 무변경)
import type { Message } from "@/pages/StoryStudio";

/** companion 모드 작가(아이) 아바타 = 힌트 메인 캐릭터 얼굴 (핑크 마스코트 대체) */
const AUTHOR_FACE_URL = "/characters/author-face.webp";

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
   * [S9] Q10 요약 대기 동안만 채워짐(StoryStudio finaleRecallActive) — 있고 1장 이상이면
   * 하단 점 3개(TypingIndicator) 자리에서 조각 회상 슬라이드쇼(SummaryRecall)로 대체.
   * 없거나 0장(타이핑만 한 세션)이면 기존 점 3개 그대로 — 회귀 0 폴백.
   */
  summaryRecallCards?: RecallCard[];
  messagesEndRef: RefObject<HTMLDivElement>;
  /** 스크롤 컨테이너 자체 ref — 바닥 근접 판정(자동 스크롤 게이팅)용 */
  containerRef: RefObject<HTMLDivElement>;
  onPreviewGenerate: (id: string) => void;
  onPreviewSkip: (id: string) => void;
  onPreviewContinue: (id: string) => void;
}

export const StudioChatLog = (props: StudioChatLogProps) => {
  const { messages, sayBubbles, revealedBubbleCount, character, customCharacter, theme, onStage = false,
    isLoading, summaryRecallCards, messagesEndRef, containerRef, onPreviewGenerate, onPreviewSkip, onPreviewContinue } = props;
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
            if (msg.block === "preview-offer") {
              const phase = msg.previewPhase ?? "choice";
              return (
                <PreviewOfferBubble
                  key={msg.id ?? `preview-${idx}`}
                  text={msg.text}
                  phase={phase}
                  messageId={msg.id}
                  previewProgress={msg.previewProgress}
                  previewProgressLabel={msg.previewProgressLabel}
                  previewImageUrl={msg.previewImageUrl}
                  previewStoryText={msg.previewStoryText}
                  aiName={companion ? (character?.name || "이야기 친구") : "이야기 친구"}
                  aiImageUrl={aiAvatarUrl}
                  onGenerate={msg.id ? () => onPreviewGenerate(msg.id!) : undefined}
                  onSkip={msg.id ? () => onPreviewSkip(msg.id!) : undefined}
                  onContinue={msg.id && !msg.previewContinued ? () => onPreviewContinue(msg.id!) : undefined}
                />
              );
            }

            // [S13] 초상 탄생 리빌 — 리빌 버블 + 초상 카드 팝인 (세션당 1회, StoryStudio가 삽입).
            // ⚠️ 반드시 reveal 분기(showBubbleRevealForIdx)보다 **먼저** — 삽입 직후 이 메시지가
            // lastAiIdx가 되는데, 전역 sayBubbles엔 직전 턴 버블이 남아 있어 reveal 분기가
            // 이 메시지를 직전 턴 버블로 잘못 렌더한다(분기 순서가 계약).
            if (msg.isAI && msg.portraitUrl) {
              return (
                <div key={msg.id ?? idx} className="flex flex-col gap-2 animate-fade-in">
                  {/* 텍스트 없는 리빌(companion — 편집장 2026-07-30 중복 제거)은 카드만: 빈 말풍선 금지 */}
                  {msg.text ? (
                    <ChatBubble
                      message={msg.text}
                      isAI
                      onStage={onStage}
                      aiName={aiDisplayName}
                      aiImageUrl={aiAvatarUrl}
                      breatheAvatar={!indicatorVisible && idx === lastAiIdx}
                    />
                  ) : null}
                  <PortraitRevealCard url={msg.portraitUrl} name={character?.name} onStage={onStage} />
                </div>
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
                    />
                  ))}
                  {revealedBubbleCount < sayBubbles.length && (
                    /* 다음 버블 대기 — 마스코트 포함 공용 인디케이터 (첫 버블 대기 시에도 마스코트 노출) */
                    <TypingIndicator className="py-2" avatarUrl={aiAvatarUrl} />
                  )}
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
                    />
                  ))}
                </div>
              );
            }

            return (
              <ChatBubble
                key={msg.id ?? idx}
                message={msg.text}
                isAI={msg.isAI}
                onStage={onStage}
                aiName={companion ? aiDisplayName : undefined}
                aiImageUrl={msg.isAI ? aiAvatarUrl : undefined}
                breatheAvatar={!indicatorVisible && msg.isAI && idx === lastAiIdx}
                authorFaceUrl={!msg.isAI && companion ? AUTHOR_FACE_URL : undefined}
                characterName={msg.isAI ? undefined : (companion ? (customCharacter?.authorName || "친구") : (character?.name || "나"))}
                characterImageUrl={msg.isAI ? undefined : (companion ? undefined : character?.imageUrl)}
                hintCard={msg.isAI ? undefined : msg.hintCard}
                theme={theme}
              />
            );
          });
        })()}

        {/* [S9] Q10 요약 대기(summaryRecallCards 有)는 점 3개 대신 조각 회상 — 같은 게이트라
            버블 reveal 중 이중 표시 방지(#1/#2 규칙)와 isLoading 해제 시 자연 퇴장을 그대로 상속.
            카드 0장(전부 타이핑 답변)이면 기존 점 3개 폴백. */}
        {shouldShowChatLoadingIndicator({ isLoading, bubbleRevealActive }) &&
          (summaryRecallCards && summaryRecallCards.length > 0 ? (
            <SummaryRecall cards={summaryRecallCards} avatarUrl={aiAvatarUrl} theme={theme} onStage={onStage} />
          ) : (
            <TypingIndicator avatarUrl={aiAvatarUrl} />
          ))}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};
