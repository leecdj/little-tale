import { Mascot, type MascotTone } from "@/components/ui/Mascot";
import { cn } from "@/lib/utils";

/**
 * 채팅 아바타 공용 — 초상 있으면 마스코트와 같은 원형 + 얼굴(상단) 줌, 없으면 마스코트 폴백.
 * ChatBubble·TypingIndicator·PreviewOfferBubble이 같은 AI 얼굴을 **동일 크롬**으로 렌더하도록 단일화한다.
 * (과거 세 파일이 rounded-xl 크롬 문자열을 복제 → 원형화 때 한 곳만 고쳐 드리프트 회귀. 단일 소스로 방지.)
 */
export const AVATAR_SIZE = 48;

interface AvatarPortraitProps {
  /** 초상 이미지 URL. 없으면 마스코트 폴백. */
  imageUrl?: string;
  alt?: string;
  /** 초상 없을 때 폴백 마스코트 톤 — companion=AI(민트), warm=아이(코랄). */
  fallbackTone?: MascotTone;
  /** 얼굴 줌 — 전신 장면 초상은 true(얼굴 확대), 이미 얼굴 프레임인 이미지(작가 얼굴)는 false. */
  zoom?: boolean;
  size?: number;
  className?: string;
}

export const AvatarPortrait = ({
  imageUrl,
  alt = "",
  fallbackTone = "companion",
  zoom = true,
  size = AVATAR_SIZE,
  className,
}: AvatarPortraitProps) => {
  if (!imageUrl) return <Mascot size={size} tone={fallbackTone} className={className} />;
  return (
    <div
      className={cn(
        "flex-shrink-0 rounded-full overflow-hidden border border-border/50 bg-white shadow-sm",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <img
        src={imageUrl}
        alt={alt}
        className={cn("h-full w-full object-cover", zoom && "scale-[1.6] origin-[center_22%]")}
        loading="lazy"
      />
    </div>
  );
};
