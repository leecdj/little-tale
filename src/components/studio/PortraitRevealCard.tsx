/**
 * [S13 · 감사 C-2] 초상 탄생 리빌 카드 — 여정 첫 개인화 아트의 공개 의식.
 *
 * 백그라운드 생성이 끝난 초상이 44px 아바타로 조용히 스왑되던 것("탄생 순간 증발")을,
 * 챗에 1회 등장하는 리빌 버블+이 카드(스프링 팝인)로 되살린다. StoryStudio가 조용한
 * 순간(사고 시간)에만 메시지를 삽입하고, 이 컴포넌트는 렌더만 담당.
 *
 * fail-open: 이미지 로드 실패 시 카드 자체를 렌더하지 않는다(빈 프레임 금지) —
 * 리빌 버블 텍스트만 남고 여정은 그대로 흐른다.
 * 팝인 스프링은 MotionProvider(MotionConfig reducedMotion="user")가 감속 대응.
 */
import { useState } from "react";
import { m } from "motion/react";
import { cn } from "@/lib/utils";

interface PortraitRevealCardProps {
  url: string;
  /** 카드 아래 이름표 — 캐릭터 이름 */
  name?: string;
  /** 무대 모드 — 카드 테두리를 유리 위에서도 서게 */
  onStage?: boolean;
}

export const PortraitRevealCard = ({ url, name, onStage = false }: PortraitRevealCardProps) => {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.6, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
      className={cn(
        // 초상은 3:4 관례(캐릭터 초상 규격) — 아바타(44px 원)와 확실히 다른 "작품" 스케일
        "ml-[52px] w-44 overflow-hidden rounded-2xl border-2 border-primary/40 bg-card shadow-lg",
        onStage && "shadow-xl",
      )}
    >
      <img
        src={url}
        alt={name ? `${name} 초상` : "캐릭터 초상"}
        className="aspect-[3/4] w-full object-cover"
        onError={() => setFailed(true)}
      />
      {name && (
        <span className="block px-2 py-1.5 text-center text-sm font-semibold text-foreground">
          {name}
        </span>
      )}
    </m.div>
  );
};
