import { cn } from "@/lib/utils";
import type { AppendixSlot } from "@/lib/appendix/appendixJourney";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { journeyArtSrc, wordArtSrc } from "@/lib/appendix/wordArt";
import { pieceColor } from "@/lib/rewardPieces";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";

export interface AppendixLockedCardProps {
  /** 잠긴 이 장. 제목·층은 셸 머리글이 이미 쓰므로 여기서는 **그림**을 맡는다. */
  slot: AppendixSlot;
  /** 이 책의 낱말 다섯 — "여기서 또 논다"의 증거. */
  words: readonly WordEntry[];
  /** 잠긴 장이 몇 개 남았는가(문구용). */
  lockedCount: number;
  onPayClick: () => void;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준. */
  roomy: boolean;
}

/**
 * 잠긴 낱말놀이 한 장 — **무엇이 잠겼는지 보여주고** 한 번에 연다.
 *
 * ## 왜 바뀌었나 (2026-08-05 · 편집장 지적)
 * 종전에는 이 자리에 `AppendixMap`(글자 문 5개)이 섰고, 잠긴 문을 **세 번 두드려야** 결제
 * 시트가 열렸다. 두 가지가 깨져 있었다:
 *   ① **보여주는 게 없다.** 본문 잠금은 블러 썸네일·구조 비트로 "무엇을 잃는지"를 그림으로
 *      말하는데(`PaywallGate`), 부록은 텍스트 목록뿐이라 살 이유가 화면에 없었다.
 *   ② **세 번 두드리기**는 아이에게 고장으로 읽힌다 — 눌렀는데 아무 일도 안 나는 버튼이
 *      두 번 있다. "조르는 걸 부모가 본다"는 의도였지만, 부모가 보는 건 안 눌리는 화면이다.
 *
 * 그래서 이 카드는 **그 장의 삽화 + 이 책의 낱말 그림 + 버튼 하나**다. 첫 탭에 열린다.
 *
 * ⚠️ 흐리지 않는다(스펙 §7.2 ③) — 흐림은 "품질이 낮다"는 신호다. 자물쇠 칩 하나로 족하다.
 * ⚠️ 그림이 없으면 조용히 빠진다(`onError`) — 낱말은 글자로 남는다(`wordArt.ts`와 같은 규율).
 */
export function AppendixLockedCard({ slot, words, lockedCount, onPayClick, roomy }: AppendixLockedCardProps) {
  return (
    <div className={cn("flex h-full min-h-0 flex-col", roomy ? "gap-3" : "gap-2")} data-testid="appendix-locked-card">
      {/* ① 이 장의 삽화 — "여기 이런 데가 있다"를 말이 아니라 그림이 말한다. */}
      <div
        data-testid="locked-journey-art"
        className={cn(
          "relative min-h-0 flex-1 overflow-hidden rounded-2xl border-[3px] bg-card",
          "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
        )}
        style={{ borderColor: pieceColor(slot.index - 1) }}
      >
        <img
          src={journeyArtSrc(slot.index)}
          alt=""
          aria-hidden
          onError={(e) => { e.currentTarget.style.display = "none"; }}
          className="h-full w-full object-cover"
        />
        <span className="absolute right-2 top-2 rounded-full bg-card/90 px-2 py-0.5 text-[10px] font-bold text-muted-foreground shadow-sm">
          잠김
        </span>
      </div>

      {/* ② 이 책의 낱말 — 잠긴 장에서도 **같은 다섯**이 논다는 증거. 새 에셋 0. */}
      <ul className="flex shrink-0 items-center justify-center gap-1.5">
        {words.slice(0, 5).map((w, i) => (
          <li key={w.id}>
            <img
              src={wordArtSrc(w.id)}
              alt=""
              aria-hidden
              loading="lazy"
              data-testid="locked-word-art"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
              className={cn("rounded-lg border-2 object-cover", roomy ? "h-11 w-11" : "h-9 w-9")}
              style={{ borderColor: pieceColor(i) }}
            />
          </li>
        ))}
      </ul>

      {/* ③ 한 번에 연다 — 두드림 횟수 없음. 문구는 "몇 개가 더 있는가"로 구체적으로. */}
      <button
        type="button"
        data-testid="appendix-unlock-cta"
        onClick={onPayClick}
        className={cn(
          "shrink-0 rounded-full bg-primary px-4 font-extrabold text-primary-foreground",
          "min-h-[44px] transition-transform duration-200 active:scale-[.98]",
          roomy ? "text-sm" : "text-[13px]",
        )}
      >
        낱말놀이 {lockedCount}개 열기 · {DIGITAL_PRICE_LABEL}
      </button>
      <p className="shrink-0 text-center text-[11px] leading-snug text-muted-foreground">
        책의 남은 쪽이랑 같이 한 번에 열려요
      </p>
    </div>
  );
}
