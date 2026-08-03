import { cn } from "@/lib/utils";

/**
 * 브랜드 얼굴 이미지 — 힌트 카드 823장(`public/assets/choice-cards/*.webp`)의 주인공,
 * 노란 우비 빨간머리 아이의 얼굴 컷. 아이가 챗에서 만나는 "나"와 같은 그림이다.
 *
 * 단일 소스: StudioChatLog도 이 상수를 import해 ChatBubble에 넘긴다.
 * 경로 문자열을 복제하면 자산을 교체할 때 한쪽만 바뀐다.
 */
export const BRAND_FACE_URL = "/characters/author-face.webp";

interface BrandFaceProps {
  size?: number;
  /**
   * 기본 **꺼짐**. 브랜드 얼굴은 확정된 것이라 가만히 있고, 흔들리는 쪽은 Mascot(자리표)다 —
   * 모션이 "이 자리는 아직 기다리는 중"이라는 뜻을 갖는다(2026-08-03 편집장 판정).
   * 켜는 곳은 **대기 화면뿐**: 거기서까지 멈추면 화면이 죽은 것처럼 읽힌다.
   */
  animate?: boolean;
  className?: string;
}

/**
 * 브랜드 얼굴 마크 — **영구 자리에만** 쓴다.
 *
 * ⚠️ Mascot과 역할이 갈린다(2026-08-03 확정). 색이 아니라 **지속성**이 기준이다:
 *   - BrandFace = 아이 본인 / 브랜드가 서 있는 자리. 한번 뜨면 다른 그림으로 안 바뀐다.
 *   - Mascot    = "여기 곧 네 캐릭터가 온다"는 **자리표**. 초상이 도착하면 교체된다.
 *
 * 대기 자리(챗 왼쪽 아바타·"내 주인공" 미선택 칸)에 이 얼굴을 넣으면, 아이가 고른
 * 토끼 초상이 도착하는 순간 얼굴이 바뀐다 → "빨간머리 = 나"라는 학습이 그 자리에서 깨진다.
 * 그래서 자리표에는 절대 쓰지 않는다. 반대로 영구 자리에 Mascot을 쓰면 브랜드가 자리표로 읽힌다.
 */
export const BrandFace = ({ size = 40, animate = false, className }: BrandFaceProps) => (
  <img
    src={BRAND_FACE_URL}
    alt=""
    aria-hidden
    width={size}
    height={size}
    /* 원형 크롭 + 흰 바닥 = AvatarPortrait가 초상에 씌우는 크롬과 동일(AvatarPortrait.tsx).
       원본이 베이지 정사각이라 크롬 없이 얹으면 카드 위에 네모가 뜬다. */
    className={cn(
      "flex-shrink-0 rounded-full object-cover border border-border/50 bg-white shadow-sm",
      animate && "animate-bob",
      className,
    )}
    style={{ width: size, height: size }}
  />
);
