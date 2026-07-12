/**
 * [게임화 2단계] diegetic 말풍선 — 스펙 §4: 현재 턴만, 히스토리 없음.
 * ⚠️ preview-offer(Q4 티저)는 결제 경로 — 무대 모드에서도 반드시 렌더 (Global Constraints).
 */
import { m } from "motion/react";
import { TypingIndicator } from "@/components/ui/TypingIndicator";
import { PreviewOfferBubble } from "@/components/PreviewOfferBubble";
// 메시지 타입은 Task 1에서 export한 StoryStudio 타입 재사용
import type { Message } from "@/pages/StoryStudio";

const SpeechBubble = ({ message }: { message: string }) => (
  <m.div
    initial={{ opacity: 0, y: 10, scale: 0.96 }}
    animate={{ opacity: 1, y: 0, scale: 1 }}
    transition={{ type: "spring", stiffness: 380, damping: 24 }}
    className="relative max-w-[92%] rounded-[20px_20px_20px_6px] border border-border/60 bg-card px-4 py-3 text-[15px] sm:text-base font-medium leading-relaxed text-foreground shadow-md break-keep"
  >
    {message}
  </m.div>
);

interface StageBubblesProps {
  messages: Message[];
  sayBubbles: string[];
  revealedBubbleCount: number;
  isLoading: boolean;
  aiName: string;
  aiImageUrl?: string;
  onPreviewGenerate: (id: string) => void;
  onPreviewSkip: (id: string) => void;
  onPreviewContinue: (id: string) => void;
}

export const StageBubbles = (p: StageBubblesProps) => {
  const lastOffer = [...p.messages].reverse().find((mm) => mm.block === "preview-offer");
  const offerIsRecent =
    lastOffer && p.messages.indexOf(lastOffer) >= p.messages.length - 3;
  const lastAi = [...p.messages].reverse().find((mm) => mm.isAI && mm.block !== "preview-offer");
  const revealing = p.sayBubbles.length > 0;

  return (
    <div className="flex h-full flex-col justify-end gap-2 overflow-y-auto px-4 py-4">
      {offerIsRecent && lastOffer && (
        <PreviewOfferBubble
          key={lastOffer.id ?? "offer"}
          text={lastOffer.text}
          phase={lastOffer.previewPhase ?? "choice"}
          messageId={lastOffer.id}
          previewProgress={lastOffer.previewProgress}
          previewProgressLabel={lastOffer.previewProgressLabel}
          previewImageUrl={lastOffer.previewImageUrl}
          previewStoryText={lastOffer.previewStoryText}
          aiName={p.aiName}
          aiImageUrl={p.aiImageUrl}
          onGenerate={lastOffer.id ? () => p.onPreviewGenerate(lastOffer.id!) : undefined}
          onSkip={lastOffer.id ? () => p.onPreviewSkip(lastOffer.id!) : undefined}
          onContinue={
            lastOffer.id && !lastOffer.previewContinued
              ? () => p.onPreviewContinue(lastOffer.id!)
              : undefined
          }
        />
      )}
      {revealing ? (
        <>
          {p.sayBubbles.slice(0, p.revealedBubbleCount).map((b, i) => (
            <SpeechBubble key={`reveal-${i}`} message={b} />
          ))}
          {p.revealedBubbleCount < p.sayBubbles.length && <TypingIndicator className="py-1" />}
        </>
      ) : lastAi?.sayBubbles?.length ? (
        lastAi.sayBubbles.map((b, i) => <SpeechBubble key={`hist-${i}`} message={b} />)
      ) : lastAi ? (
        <SpeechBubble message={lastAi.text} />
      ) : null}
      {p.isLoading && <TypingIndicator />}
    </div>
  );
};
