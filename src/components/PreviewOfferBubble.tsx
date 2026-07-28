import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { AvatarPortrait } from "@/components/ui/AvatarPortrait";
import { ImageIcon } from "lucide-react";

export type PreviewOfferPhase = "choice" | "generating" | "done" | "skipped";

export interface PreviewOfferBubbleProps {
  text: string;
  phase: PreviewOfferPhase;
  messageId?: string;
  previewProgress?: number;
  previewProgressLabel?: string;
  previewImageUrl?: string;
  previewStoryText?: string;
  aiName?: string;
  aiImageUrl?: string;
  onGenerate?: () => void;
  onSkip?: () => void;
  /** done 카드의 "계속 이야기하기" — 아이가 그림을 다 보고 직접 다음 질문으로 (자동 진행 X) */
  onContinue?: () => void;
}

export const PreviewOfferBubble = ({
  text,
  phase,
  messageId,
  previewProgress = 0,
  previewProgressLabel,
  previewImageUrl,
  previewStoryText,
  aiName = "이야기 친구",
  aiImageUrl,
  onGenerate,
  onSkip,
  onContinue,
}: PreviewOfferBubbleProps) => (
  <div className="flex gap-2.5 sm:gap-3 animate-fade-in justify-start">
    <AvatarPortrait imageUrl={aiImageUrl} alt={aiName} fallbackTone="warm" />
    <div className="flex flex-col gap-1 max-w-[min(100%,28rem)] sm:max-w-[min(75%,28rem)]">
      <span className="text-xs font-medium px-1 text-foreground">{aiName}</span>
      <div className="px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl rounded-tl-md border border-border/60 bg-card shadow-sm">
        {text ? (
          <p className="text-[15px] sm:text-base leading-relaxed break-keep whitespace-pre-wrap">{text}</p>
        ) : null}

        {phase === "choice" && messageId && (
          <div className="flex flex-col sm:flex-row gap-2 mt-4">
            <Button type="button" className="rounded-xl font-semibold" onClick={onGenerate}>
              <ImageIcon className="w-4 h-4 mr-2 shrink-0" />
              이미지 생성하기
            </Button>
            <Button type="button" variant="outline" className="rounded-xl" onClick={onSkip}>
              그냥 계속 이어가기
            </Button>
          </div>
        )}

        {phase === "generating" && (
          <div className="mt-4 space-y-2">
            <Progress
              value={previewProgress}
              className="h-2.5 bg-muted/50 overflow-hidden [&>div]:bg-gradient-to-r [&>div]:from-primary [&>div]:via-peach [&>div]:to-primary [&>div]:transition-all [&>div]:duration-500 [&>div]:ease-out"
              aria-label="미리보기 그림 만드는 중"
            />
            <p className="text-sm font-medium text-muted-foreground">
              {previewProgressLabel ?? "잠깐만!"}
            </p>
          </div>
        )}

        {phase === "done" && previewImageUrl && (
          <div className="mt-4 space-y-3">
            {/* [감사 P0-1] 그림 공개 = 이 제품이 파는 것의 첫 등장이자 퍼널 첫 후크.
                fade로만 나타나면 감정 볼륨이 카드 탭보다 낮다 — 팝인 + 빛 스윕 1회로 "짜잔".
                스윕은 1회만(무한 반복은 그림 읽기를 방해한다), reduced-motion에선 숨긴다. */}
            <figure className="relative w-full overflow-hidden rounded-xl animate-pop">
              <img
                src={previewImageUrl}
                alt="이야기 미리보기 삽화"
                className="block w-full aspect-square object-cover rounded-xl border border-border/60"
                decoding="async"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 animate-reveal-sweep bg-gradient-to-r from-transparent via-white/55 to-transparent motion-reduce:hidden"
              />
            </figure>
            {previewStoryText ? (
              <p className="text-base leading-relaxed text-foreground/90">{previewStoryText}</p>
            ) : null}
            {onContinue && (
              <Button type="button" className="rounded-xl font-semibold w-full sm:w-auto" onClick={onContinue}>
                그림 다 봤어! 계속 이야기하기
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  </div>
);
