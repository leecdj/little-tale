import { useEffect, useRef, useState } from "react";
import { Mascot, type MascotTone } from "@/components/ui/Mascot";
import { cn } from "@/lib/utils";

/**
 * 채팅 아바타 공용 — 초상 있으면 마스코트와 같은 원형 + 얼굴(상단) 줌, 없으면 마스코트 폴백.
 * ChatBubble·TypingIndicator·PreviewOfferBubble이 같은 AI 얼굴을 **동일 크롬**으로 렌더하도록 단일화한다.
 * (과거 세 파일이 rounded-xl 크롬 문자열을 복제 → 원형화 때 한 곳만 고쳐 드리프트 회귀. 단일 소스로 방지.)
 *
 * ⚠️ 폴백은 "URL이 없을 때"가 아니라 **"초상이 아직 화면에 없을 때"** 걸려야 한다.
 * 초상은 백그라운드 생성이라 URL이 먼저 붙고 파일은 나중에 올라온다. 예전 구현은
 * `if (!imageUrl)`로만 폴백해서, URL은 있고 파일은 없는 구간(실측 약 15초) 동안
 * bg-white 원만 남아 아이가 만나는 첫 화면이 **빈 흰 동그라미 3개**였다(2026-07-25 미감 감사).
 * → 로드가 실제로 성공하기 전까지 마스코트를 깔아두고, 성공하면 페이드로 교체한다.
 */
export const AVATAR_SIZE = 48;

interface AvatarPortraitProps {
  /** 초상 이미지 URL. 없거나·아직 안 떴거나·실패하면 마스코트 폴백. */
  imageUrl?: string;
  alt?: string;
  /** 초상 없을 때 폴백 마스코트 톤 — companion=민트(AI), warm=코랄(아이). */
  fallbackTone?: MascotTone;
  /** 얼굴 줌 — 전신 장면 초상은 true(얼굴 확대), 이미 얼굴 프레임인 이미지(작가 얼굴)는 false. */
  zoom?: boolean;
  /**
   * [S10] 초상 숨쉬기(animate-breathe) — **활성 아바타에만** 켠다(TypingIndicator·마지막 AI
   * 메시지). 전 인스턴스에 걸면 스크롤백의 모든 아바타가 4.2s 위상 동기로 동시에 맥동한다
   * (과자극 경계 위반, 2026-07-30 리뷰). 초상 로드 완료(loaded) 전엔 미적용 — pending 폴백
   * 마스코트의 bob과 이중 재생 방지.
   */
  breathe?: boolean;
  size?: number;
  className?: string;
}

export const AvatarPortrait = ({
  imageUrl,
  alt = "",
  fallbackTone = "companion",
  zoom = true,
  breathe = false,
  size = AVATAR_SIZE,
  className,
}: AvatarPortraitProps) => {
  const [status, setStatus] = useState<"pending" | "loaded" | "failed">("pending");
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setStatus("pending");
    // 캐시된 이미지는 마운트 시점에 이미 complete라 onLoad가 영영 안 뜰 수 있다
    // (React가 핸들러를 붙이기 전에 로드 완료) → 직접 확인해 마스코트에 갇히는 것을 막는다.
    const el = imgRef.current;
    if (el?.complete && el.naturalWidth > 0) setStatus("loaded");
  }, [imageUrl]);

  // URL이 없거나 로드 실패 = 초상을 기대할 수 없음 → 마스코트만 (기존 동작 유지)
  if (!imageUrl || status === "failed") {
    return <Mascot size={size} tone={fallbackTone} className={className} />;
  }

  const loaded = status === "loaded";

  return (
    // [S10] animate-breathe: 사고 시간(최장 체류)에 초상이 "죽은 인형"으로 멎지 않게 —
    // 마스코트 폴백의 bob과 같은 급의 미세 숨쉬기(scale 1.04·4.2s). reduced-motion=정지(index.css).
    // loaded 게이트: pending 구간(~15s 실경로)엔 아래 폴백 Mascot이 자체 bob 중 — 겹치면 이중 모션.
    <div
      className={cn("relative flex-shrink-0", breathe && loaded && "animate-breathe", className)}
      style={{ width: size, height: size }}
    >
      {/* 초상이 실제로 그려지기 전까지 자리를 지킨다 — 빈 원 금지 */}
      {!loaded && <Mascot size={size} tone={fallbackTone} className="absolute inset-0" />}
      <div
        className={cn(
          "absolute inset-0 rounded-full overflow-hidden border border-border/50 bg-white shadow-sm",
          "transition-opacity duration-300 motion-reduce:transition-none",
          loaded ? "opacity-100" : "opacity-0",
        )}
      >
        <img
          ref={imgRef}
          src={imageUrl}
          alt={alt}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
          className={cn("h-full w-full object-cover", zoom && "scale-[1.6] origin-[center_22%]")}
          loading="lazy"
        />
      </div>
    </div>
  );
};
