import { useState } from "react";
import { cn } from "@/lib/utils";
import type { AppendixSlot } from "@/lib/appendix/appendixJourney";
import { isSlotUnlocked } from "@/lib/appendix/appendixAccess";
import { pieceColor } from "@/lib/rewardPieces";

export interface AppendixMapProps {
  slots: readonly AppendixSlot[];
  solvedSlots: readonly number[];
  hasPaid: boolean;
  onPayClick: () => void;
}

/**
 * 🔴 **첫 탭에 연다**(2026-08-05 · 종전 `NUDGE_BEFORE_CTA = 3`을 폐기).
 *
 * "세 번 두드리면 CTA — 아이가 조르는 걸 부모가 본다"가 원래 의도였지만, 실제로 부모가
 * 보는 것은 **두 번 눌러도 아무 일이 없는 화면**이다(편집장 지적). 4~8세에게 무반응 버튼은
 * 유도가 아니라 고장이고, 어른에게는 다크패턴으로 읽힌다.
 *
 * §7.2 ⑤가 막으려던 것("한 번에 열면 거부처럼 읽힌다")은 **거부 문구·부정음**이었지 지연이
 * 아니다 — 그 둘은 여전히 없다.
 */
const NUDGE_BEFORE_CTA = 1;

/**
 * 부록 지도 — 슬롯 1을 끝낸 **정점에** 나타난다(스펙 §7.2 ②).
 *
 * 처음부터 보여주면 목차(정보)지만, 낱말이 무대에 심긴 뒤에 나타나면 욕망이다.
 * 잠긴 문은 **흐리지 않는다** — 흐림은 "품질이 낮다"는 신호다. 닫힌 채 은은히 맥동한다(§7.2 ③).
 * 탭해도 부정음·거부 문구가 없다. 세 번 두드리면 CTA가 올라온다 — **아이가 조르는 걸 부모가 본다.**
 */
export function AppendixMap({ slots, solvedSlots, hasPaid, onPayClick }: AppendixMapProps) {
  const [knocks, setKnocks] = useState(0);
  const solved = new Set(solvedSlots);

  const knock = () => {
    const n = knocks + 1;
    setKnocks(n);
    if (n >= NUDGE_BEFORE_CTA) onPayClick();
  };

  return (
    <ul className="flex flex-col gap-2" data-testid="appendix-map">
      {slots.map((s, i) => {
        const unlocked = isSlotUnlocked(s.index, hasPaid);
        return (
          <li key={s.index}>
            <button
              type="button"
              data-testid="map-door"
              data-locked={String(!unlocked)}
              data-solved={String(solved.has(s.index))}
              onClick={unlocked ? undefined : knock}
              disabled={unlocked}
              className={cn(
                "w-full min-h-[44px] rounded-2xl border-[3px] px-4 py-2.5 text-left",
                "bg-card transition-transform duration-200 ease-out active:scale-[.99]",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                // 잠긴 문은 흐리지 않는다(§7.2 ③). 맥동은 **가장 큰 문 하나만** —
                // 넷을 다 움직이면 "한 화면에 최대 2개"(§6.2)를 어긴다.
                !unlocked && "cursor-pointer",
                !unlocked && s.index === 3 && "animate-pulse",
                unlocked && "opacity-100",
              )}
              style={{ borderColor: pieceColor(i) }}
            >
              {/* 이름은 하나뿐이다 — `layer`는 2026-08-05에 폐기했다(제목과 중복). */}
              <span className="block text-[11px] tabular-nums text-muted-foreground">{s.index} / 5</span>
              <span className="block text-sm font-bold">{s.title}</span>
              {solved.has(s.index) && (
                <span className="block text-[11px] text-primary">방금 했어요</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
