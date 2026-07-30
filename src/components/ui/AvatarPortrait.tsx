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

/**
 * 탭 유도 손가락이 떠 있는 시간.
 *
 * 유한하다는 게 요점이다 — 채팅은 게임과 달리 "탭이 유일한 할 일"인 화면이 아니다.
 * 손가락이 대화 내내 튀면 안내가 아니라 소음이고, 아이 시선을 읽던 곳에서 계속 뺏는다.
 * 이 창이 지나면 조용한 링 펄스만 남는다(신호는 사라지지 않는다).
 */
export const REVEAL_HINT_MS = 6000;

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
  /**
   * [초상 공개 — 탭 방식] 이 아바타가 "열 수 있는 것"임을 알리고, 탭하면 onReveal을 부른다.
   * 어포던스 = 링 펄스(ui-ux-pro-max: "interactive해 보여야 한다"). 4~8세는 라벨을 못 읽으므로
   * 문구가 아니라 빛으로 알린다. 안 눌러도 손해 0 — 아바타는 이미 그 초상이다.
   */
  revealable?: boolean;
  onReveal?: () => void;
  size?: number;
  className?: string;
}

export const AvatarPortrait = ({
  imageUrl,
  alt = "",
  fallbackTone = "companion",
  zoom = true,
  breathe = false,
  revealable = false,
  onReveal,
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

  // 탭-공개 어포던스는 초상이 실제로 그려진 뒤에만 — 마스코트 상태에서 "열 수 있다"고
  // 알리면 열 것이 없다. onReveal이 없으면 신호도 안 띄운다(소비처가 결정).
  const offerReveal = revealable && status === "loaded" && !!onReveal;

  // 손가락은 한 번만, 유한 시간. 훅은 early return 위에 있어야 한다(훅 순서 규칙).
  const [hintExpired, setHintExpired] = useState(false);
  useEffect(() => {
    if (!offerReveal) return;
    const t = setTimeout(() => setHintExpired(true), REVEAL_HINT_MS);
    return () => clearTimeout(t);
  }, [offerReveal]);

  // URL이 없거나 로드 실패 = 초상을 기대할 수 없음 → 마스코트만 (기존 동작 유지)
  if (!imageUrl || status === "failed") {
    return <Mascot size={size} tone={fallbackTone} className={className} />;
  }

  const loaded = status === "loaded";

  const shell = (
    // [S10] animate-breathe: 사고 시간(최장 체류)에 초상이 "죽은 인형"으로 멎지 않게 —
    // 마스코트 폴백의 bob과 같은 급의 미세 숨쉬기(scale 1.04·4.2s). reduced-motion=정지(index.css).
    // loaded 게이트: pending 구간(~15s 실경로)엔 아래 폴백 Mascot이 자체 bob 중 — 겹치면 이중 모션.
    <div
      className={cn(
        "relative flex-shrink-0",
        breathe && loaded && "animate-breathe",
        // ⚠️ 여기에 animate-pop 같은 걸 더 얹지 말 것 — Tailwind animate-*는 전부 같은
        //    `animation` 속성이라 breathe와 다툰다(둘 중 하나가 조용히 죽는다). S10에서
        //    이미 이중 모션으로 검수에 걸린 자리다. 도착 신호는 아래 후광(별도 요소)이 맡는다.
        !offerReveal && className,
      )}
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
      {/* 어포던스 — 4~8세는 라벨을 못 읽으므로 빛으로 "열 수 있다"를 말한다.
          reduced-motion에서는 정지된 링만 남아 여전히 "다르다"가 보인다(index.css 킬리스트). */}
      {offerReveal && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-full ring-2 ring-primary/70 animate-reveal-pulse"
        />
      )}
      {/* 첫 REVEAL_HINT_MS 동안: **게임에서 쓰던 그 언어 그대로** 손가락이 가리킨다.
          왜 링을 더 세게 하지 않는가 — 링은 "여기 뭔가 있다"까지만 말한다. 글을 못 읽는
          아이에게 "누른다"를 가르친 건 게임의 무언어 튜토리얼(PopGame:322 — 텍스트 0,
          손가락+후광, 첫 탭까지)이었고 그건 아이 판정을 통과했다. 새 기호를 발명하는 대신
          이미 배운 기호를 재사용한다.
          ⚠️ pointer-events-none 필수 — 이 오버레이가 탭을 먹으면 아래 버튼도, 옆 영역의
          탭-스킵(S7)도 죽는다. 손가락은 장식이고 실제 히트박스는 감싸는 button이다. */}
      {offerReveal && !hintExpired && (
        <span aria-hidden className="pointer-events-none absolute inset-0 z-10">
          <span className="absolute inset-0 rounded-full bg-primary/40 animate-ping motion-reduce:hidden" />
          {/* 손가락은 아바타 **밖**에서 위를 가리킨다.
              초안은 얼굴 위에 32px로 얹혀 있었는데(실측 스크린샷), 그러면 가리키는 게 아니라
              가리는 것이고 밝은 얼굴 위 밝은 손이라 대비도 죽는다. 밖으로 빼서 초상을
              가리지 않고, 크기를 키워(40px) 48px 아바타 옆에서 읽히게 한다. */}
          <svg
            viewBox="0 0 48 60"
            className="absolute left-[68%] top-[72%] h-10 w-10 animate-bounce motion-reduce:animate-none"
            style={{ filter: "drop-shadow(0 2px 3px hsl(var(--ink) / 0.35))" }}
            data-reveal-tap-hint
          >
            {/* 게임(PopGame)은 paper 채움·ink 외곽이다 — 거기는 무대가 진하고 알록달록해서
                밝은 손이 튄다. 채팅은 반대로 크림 배경이라 같은 손이 배경에 묻힌다(실측).
                그래서 채움/외곽을 뒤집는다 — 어두운 실루엣이 밝은 면에서 가장 강하다. */}
            <path
              d="M24 20 v14 M18 26 c0-4 12-4 12 0 v12 a6 6 0 0 1-12 0 z"
              fill="hsl(var(--ink))"
              stroke="hsl(var(--paper))"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}
    </div>
  );

  if (!offerReveal) return shell;

  return (
    <button
      type="button"
      onClick={onReveal}
      aria-label={alt ? `${alt} 그림 보기` : "주인공 그림 보기"}
      // 터치 타깃 44px 보장(ui-ux-pro-max High) — 아바타는 48px이지만 규칙을 코드로 못박는다.
      // touch-action: 모바일 300ms 탭 지연 제거.
      // ⚠️ self-start + 고정 크기 필수 — 없으면 flex 라인 높이(실측 87px)만큼 세로로 늘어나
      //   말풍선 옆 빈 곳까지 이 버튼이 먹고, 그 영역의 탭-스킵(S7)이 초상 열기로 가로채인다.
      style={{ width: size, height: size }}
      className={cn(
        "relative flex-shrink-0 self-start rounded-full touch-target [touch-action:manipulation]",
        "cursor-pointer transition-transform duration-200 active:scale-95",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      {shell}
    </button>
  );
};
