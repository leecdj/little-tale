import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/Mascot";
import { DIGITAL_PRICE_LABEL, CHECKOUT_VALUE_LINE } from "@/lib/checkoutProduct";
import { paywallAuthorLabel, paywallParentFrame, lockedPageNumbers } from "@/lib/paywallCopy";
import { cn } from "@/lib/utils";

/**
 * 결제 직전 증거 스트립 — 아이가 **이미 받은** 삽화를 컬러로 보여주고 옆에 남은 장수를 붙인다.
 *
 * 이전 구현(~2026-07-26)은 CSS 그라데이션으로 만든 가짜 페이지 16장을 블러 처리해 깔았다.
 * 돈 내기 직전에 "네 책"이라며 내용 없는 사각형을 보여주는 셈이라, 가까이 보면 비어 있는 게 드러났다.
 * 잠긴 페이지의 삽화는 결제 전엔 생성되지 않으므로(무료 구간만 생성) 보여줄 진짜 원본이 없다 —
 * 그래서 **없는 것을 그리는 대신 있는 것을 보여준다**: 받은 그림은 선명하게, 남은 몫은 숫자로.
 *
 * 그림이 아직 하나도 없으면(생성 중) 스트립을 그리지 않는다. 가짜로 채우지 않는다.
 * 결말 노출 0 원칙은 그대로 — 잠긴 페이지의 산문·삽화는 여전히 렌더하지 않는다.
 */
export const LockedPagesTeaser = ({
  freePages,
  totalPages,
  storyTitle,
  freeShotUrls = [],
  compact,
}: {
  freePages: number;
  totalPages: number;
  storyTitle?: string;
  /** 무료 구간에서 **실제로 생성 완료된** 삽화 URL만. 미완성은 호출부가 걸러 넘긴다. */
  freeShotUrls?: string[];
  compact?: boolean;
}) => {
  const lockedCount = lockedPageNumbers(freePages, totalPages).length;
  const shots = freeShotUrls.filter(Boolean).slice(0, 4);
  if (lockedCount === 0 || shots.length === 0) return null;
  const title = storyTitle?.trim();
  return (
    <div className="w-full">
      <div
        className={cn("grid", compact ? "gap-1" : "gap-1.5")}
        /* 칼럼 수가 그림 장수에 따라 변한다 — Tailwind 동적 클래스(grid-cols-${n})는
           빌드 시 생성되지 않아 무음 실패하므로 인라인 style로 지정한다. */
        style={{ gridTemplateColumns: `repeat(${shots.length + 1}, minmax(0, 1fr))` }}
      >
        {/* [감사 P0-1] 아이 여정 내내 보상 모션이 화려하다가, 정작 부모가 지갑을 여는 화면에서
            모션이 0이었다(전환 레버가 모션 사각지대). 이미 받은 그림이 하나씩 놓이는 stagger로
            "여기까지 네가 만든 것"을 시간 축으로 보여준다 — 기존 pop 재사용, 1회 재생. */}
        {shots.map((url, i) => (
          <div
            key={url}
            className="aspect-[3/4] rounded-md overflow-hidden border border-black/[0.06] bg-card shadow-sm animate-pop"
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <img
              src={url}
              alt={`이미 받은 ${i + 1}쪽 그림`}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
        <div
          className="aspect-[3/4] rounded-md border border-dashed border-primary/40 bg-primary/[0.07] flex flex-col items-center justify-center gap-0.5 text-primary animate-pop"
          style={{ animationDelay: `${shots.length * 90}ms` }}
        >
          <Lock className={compact ? "w-3 h-3" : "w-3.5 h-3.5"} aria-hidden />
          <span className={cn("font-extrabold leading-none", compact ? "text-[11px]" : "text-xs")}>
            +{lockedCount}
          </span>
        </div>
      </div>
      <p
        className={cn(
          "text-center text-muted-foreground break-keep",
          compact ? "text-[10px] pt-1" : "text-[11px] pt-1.5",
        )}
      >
        {title ? `《${title}》 ` : ""}여기까지가 지금 받은 그림 · 남은 {lockedCount}장이 기다려요
      </p>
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
  freeShotUrls,
}: {
  authorName?: string;
  storyTitle?: string;
  freePages: number;
  totalPages: number;
  onPayClick?: () => void;
  freeShotUrls?: string[];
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
    <LockedPagesTeaser
      freePages={freePages}
      totalPages={totalPages}
      storyTitle={storyTitle}
      freeShotUrls={freeShotUrls}
      compact={compact}
    />
    {/* CTA 광택 — 전환 버튼 하나에만 얹어 정지 화면에서도 "여기를 누르는 것"임을 말하게 한다.
        ⚠️ animate-sheen을 쓰지 않는다: 그건 별도 하이라이트 레이어와 짝지어 설계된 클래스라
        (background-position만 이동), hero 버튼처럼 자체 그라데이션이 있는 면에 직접 얹으면
        빛이 지나가는 게 아니라 **버튼 색이 좌우로 출렁이는** 것으로 보인다(실측: background가
        coral→peach 2색 그라데이션이라 스윕이 아니라 색 이동).
        대신 카드 게임 예고에서 검증된 밴드 방식을 쓴다 — 실제 흰 빛 띠가 훑고, 긴 쉼 뒤 반복
        (계속 흐르면 로딩 스피너로 읽힌다). reduced-motion에서는 motion-reduce:hidden으로 숨는다. */}
    <Button
      variant="hero"
      className={cn(
        "relative overflow-hidden w-full rounded-full touch-target-lg font-extrabold",
        compact ? "max-w-xs h-11 text-sm" : "h-12",
      )}
      onClick={onPayClick}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
        <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
      </span>
      끝까지 읽어주기 · {DIGITAL_PRICE_LABEL}
    </Button>
    {/* [F8] 가치 스택 압축형 — "그림·읽어주기" 같은 무수량 나열 대신 수량으로 말한다.
        수량 문구는 checkoutProduct.CHECKOUT_VALUE_LINE 단일 소스(하드코딩 금지). */}
    <p className={cn("font-semibold text-muted-foreground break-keep text-center", compact ? "text-[10px]" : "text-[10.5px]")}>
      {paywallParentFrame(authorName)} · {CHECKOUT_VALUE_LINE}
    </p>
  </div>
);
