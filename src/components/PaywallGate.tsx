import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/Mascot";
import { DIGITAL_STORY_PRODUCT } from "@/lib/checkoutProduct";
import { paywallAuthorLabel, paywallParentFrame, lockedPageNumbers } from "@/lib/paywallCopy";
import { cn } from "@/lib/utils";

const PRICE_LABEL = `₩${DIGITAL_STORY_PRODUCT.price.toLocaleString("ko-KR")}`;

/** 장면색 로테이션(DESIGN §3 동화적 팔레트) — 썸네일 상단 가짜 삽화 타일 */
const SCENE_TILES = [
  "from-lilac/45 to-sky/30",
  "from-mint/45 to-sky/25",
  "from-peach/50 to-lilac/30",
  "from-sky/45 to-mint/30",
];

/**
 * 잠긴 페이지 블러 썸네일 그리드 — loss aversion 가시화 (BACKLOG 🟡 확정 설계).
 * 그리드는 장식(aria-hidden·블러·선택불가), 의미는 오버레이 칩이 전달한다.
 * 실제 산문·삽화는 렌더하지 않는다(결말 노출 0 — 스켈레톤 라인만).
 */
export const LockedPagesTeaser = ({
  freePages,
  totalPages,
  storyTitle,
  compact,
}: {
  freePages: number;
  totalPages: number;
  storyTitle?: string;
  compact?: boolean;
}) => {
  const pages = lockedPageNumbers(freePages, totalPages);
  if (pages.length === 0) return null;
  const title = storyTitle?.trim();
  return (
    <div className="relative w-full">
      <div
        className={cn("grid grid-cols-6 blur-[2px] opacity-90 select-none pointer-events-none", compact ? "gap-1" : "gap-1.5")}
        aria-hidden
      >
        {pages.map((n, i) => (
          <div key={n} className="aspect-[3/4] rounded-md border border-black/[0.05] bg-card overflow-hidden">
            <div className={cn("w-full h-1/2 bg-gradient-to-br", SCENE_TILES[i % SCENE_TILES.length])} />
            <div className={cn("px-1 space-y-0.5", compact ? "pt-1" : "pt-1.5")}>
              <div className="h-[3px] rounded-full bg-foreground/15 w-full" />
              <div className="h-[3px] rounded-full bg-foreground/10 w-3/4 mx-auto" />
            </div>
            <div className="text-center text-[7px] leading-none text-muted-foreground/60 pt-0.5">{n}</div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 grid place-items-center">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full bg-card/95 border border-primary/20 shadow-md",
            "px-3 py-1.5 font-semibold text-foreground break-keep text-center max-w-[92%]",
            compact ? "text-[11px]" : "text-xs",
          )}
        >
          <Lock className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden />
          <span>
            {title ? `《${title}》 ` : ""}남은 {pages.length}장이 잠겨 있어요
          </span>
        </span>
      </div>
    </div>
  );
};

/**
 * 결제 게이트 패널 — 캐릭터 말풍선("{이름} 작가님!") + 블러 티저 + CTA + 부모 프레임 subcopy.
 * 데스크톱(TextPage): showAvatar=false — 초상은 왼쪽 ImagePage가 담당, 말풍선 꼬리는 왼쪽(초상) 방향.
 * 모바일(SpreadPage): showAvatar=true — 초상 아바타 + 말풍선을 한 줄로.
 * ⚠️ 문구는 UI 레이어 전용 — 책 본문 유입 금지(src/lib/paywallCopy.ts 참조).
 */
export const PaywallCtaPanel = ({
  authorName,
  storyTitle,
  freePages,
  totalPages,
  onPayClick,
  portraitUrl,
  characterName,
  showAvatar,
  compact,
}: {
  authorName?: string;
  storyTitle?: string;
  freePages: number;
  totalPages: number;
  onPayClick?: () => void;
  portraitUrl?: string;
  characterName?: string;
  showAvatar?: boolean;
  compact?: boolean;
}) => (
  <div className={cn("flex flex-col items-center w-full", compact ? "gap-2.5" : "gap-3.5")}>
    <div className="flex items-end gap-2 w-full justify-center">
      {showAvatar &&
        (portraitUrl ? (
          <img
            src={portraitUrl}
            alt={characterName ? `${characterName} 초상` : "주인공 초상"}
            className="w-12 h-12 rounded-full object-cover border-2 border-primary/25 shadow-md shrink-0"
          />
        ) : (
          <Mascot size={44} tone="companion" className="shrink-0" />
        ))}
      <p
        className={cn(
          "bg-card border border-border shadow-sm px-3.5 py-2.5 text-ink break-keep leading-snug text-left",
          showAvatar ? "rounded-[18px_18px_18px_5px]" : "rounded-[5px_18px_18px_18px]",
          compact ? "text-[13px]" : "text-sm sm:text-base",
        )}
      >
        <strong className="font-bold">{paywallAuthorLabel(authorName)}!</strong> 우리의 남은 여정을 함께 확인해요!
      </p>
    </div>
    <LockedPagesTeaser freePages={freePages} totalPages={totalPages} storyTitle={storyTitle} compact={compact} />
    <Button
      variant="hero"
      className={cn("w-full rounded-full touch-target-lg font-extrabold", compact ? "max-w-xs h-11 text-sm" : "h-12")}
      onClick={onPayClick}
    >
      끝까지 읽어주기 · {PRICE_LABEL}
    </Button>
    <p className={cn("font-semibold text-muted-foreground break-keep text-center", compact ? "text-[10px]" : "text-[10.5px]")}>
      {paywallParentFrame(authorName)} · 그림·읽어주기·내 책장 저장 · 한 번 결제로 평생 소장
    </p>
  </div>
);
