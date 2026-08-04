import { Palette, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface IllustrationRibbonProps {
  /** 그려진 장수 / 이 구간의 분모. `computePreviewImageProgress` 결과를 그대로 받는다. */
  imagesDone: number;
  badgeDenom: number;
  /** 채움 비율(%) — 진행바 폭. */
  barPct: number;
  /** 그리는 중인가. false면 이 리본은 렌더되지 않는다(호출부 판정과 같은 신호). */
  isActive: boolean;
  /** 부록으로 초대할 수 있는가 — 부록이 존재할 때만. */
  canInvite?: boolean;
  inviteLabel?: string;
  onInvite?: () => void;
  className?: string;
}

/**
 * 삽화 완성 리본 — **책 위**에 뜬다. "그림이 몇 장 그려졌나"만 말한다.
 *
 * ## 왜 책 위인가 (2026-08-04 · 결정 2-B)
 * 이건 "만들어지는 중"이고, 아래 `ReadingPositionBar`는 "어디를 읽나"다. 서로 다른 정보인데
 * 예전엔 둘 다 12px 바로 10px 간격에 붙어 있어 **색으로만** 구분됐다. 구분을 색이 아니라
 * **거리**가 맡게 한다 — 책이 둘 사이에 있으니 한 눈길에 안 들어온다.
 *
 * ## 이 리본이 하지 않는 것
 * **잠금을 그리지 않는다.** 예전엔 삽화 바와 읽기 바가 둘 다 잠금 대시를 그렸는데, 분모가
 * 달라(본문 20 vs 본문+부록 25) 같은 사실이 **가로로 어긋난 두 자리**에서 두 번 나왔다.
 * 잠금은 아래 읽기 트랙이 전담한다 — 한 사실은 한 곳에서만.
 *
 * ## 초대장
 * 그리는 동안은 아이가 할 일이 없다. 그 시간을 부록으로 채우는 게 이 리본의 두 번째 일이다
 * (결정 C-1). 권유일 뿐이라 안 누르면 그냥 계속 읽는다 — 자동으로 끌고 가지 않는다.
 */
export function IllustrationRibbon({
  imagesDone,
  badgeDenom,
  barPct,
  isActive,
  canInvite = false,
  inviteLabel = "낱말놀이",
  onInvite,
  className,
}: IllustrationRibbonProps) {
  // 다 그렸으면 통째로 사라진다 — 끝난 일이 화면에 남을 이유가 없다.
  if (!isActive) return null;

  const showInvite = canInvite && !!onInvite;

  return (
    <div
      data-testid="illustration-ribbon"
      className={cn(
        "mx-auto flex w-full max-w-lg flex-col gap-2 rounded-xl border border-peach/30",
        "bg-gradient-to-b from-peach/15 to-transparent px-3 py-2.5",
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <Palette className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <div
          role="progressbar"
          aria-valuenow={imagesDone}
          aria-valuemin={0}
          aria-valuemax={badgeDenom}
          aria-label={`삽화 완성 ${imagesDone}/${badgeDenom}`}
          className="relative h-3 flex-1 overflow-hidden rounded-full bg-primary/10 shadow-[inset_0_1px_2px_hsl(var(--primary)/.08)]"
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-peach transition-[width] duration-500 ease-out"
            style={{ width: `${barPct}%` }}
          />
        </div>
        <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
          {imagesDone}/{badgeDenom}
        </span>
      </div>

      {showInvite && (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 break-keep text-[12px] leading-snug text-muted-foreground">
            그림 그리는 동안, {inviteLabel} 하러 갈까?
          </p>
          <button
            type="button"
            onClick={onInvite}
            className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-sky px-3 text-[12px] font-extrabold text-sky-foreground shadow-[0_2px_8px_hsl(var(--sky)/.5)] transition-transform active:scale-95 touch-target"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            가기
          </button>
        </div>
      )}
    </div>
  );
}
