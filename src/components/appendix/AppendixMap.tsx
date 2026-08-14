import { useState } from "react";
import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppendixSlot } from "@/lib/appendix/appendixJourney";
import { isSlotUnlocked } from "@/lib/appendix/appendixAccess";
import { pieceColor } from "@/lib/rewardPieces";

export interface AppendixMapProps {
  slots: readonly AppendixSlot[];
  solvedSlots: readonly number[];
  hasPaid: boolean;
  onPayClick: () => void;
  /**
   * 열린 다른 장으로 **간다** — 로드맵은 목차가 아니라 이동 수단이다(편집장 2026-08-06).
   * 종전엔 열린 문이 `disabled`라 "이미 할 수 있는 것"이 죽은 버튼으로 서 있었다.
   * 없으면(공유 뷰어 등 이동 개념이 없는 곳) 종전처럼 표시만 한다.
   */
  onSlotSelect?: (slot: number) => void;
  /** 이 지도가 서 있는 장 — 제자리로 가는 버튼을 만들지 않는다(레일과 같은 규율). */
  currentSlot?: number;
  /**
   * 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다.
   *
   * 🔴 장이 다섯에서 넷으로 줄면서 이 지도에 세로가 한 칸분 남았다(편집장 지시 2026-08-06:
   *    "4단계로 줄어드니까 데스크탑은 스페이싱을 더 주고 글자 크기를 더 키우든가 해야 합니다").
   *    남은 자리를 여백과 글자에 돌려준다 — 폰은 종전 그대로다(거기선 세로가 여전히 빠듯하다).
   */
  roomy?: boolean;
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
 * 부록 지도 — 슬롯을 끝낸 **정점에** 나타난다(스펙 §7.2 ②).
 *
 * 🔴 **목록이 아니라 길이다**(편집장 판정 2026-08-06 "진짜 로드맵처럼 다 이어져야 한다").
 *    종전엔 문 다섯이 떨어진 카드 다섯으로 쌓여 있었다 — "1/5, 2/5…"는 읽는 사람의 진행
 *    표시지, 4~8세에게 "다음이 이어진다"를 말하지 못했다. 지금은 번호 매듭 다섯을 세로
 *    연결선이 잇고, **끝낸 매듭 뒤의 길에만 색이 칠해진다** — 걸어온 길이 무지개가 되고
 *    남은 길은 회색으로 "아직"을 말한다. 색은 조각 토큰 그대로다(새 hex 0).
 *
 * 잠긴 문은 **흐리지 않는다** — 흐림은 "품질이 낮다"는 신호다(§7.2 ③).
 * 잠긴 문을 탭하면 부정음·거부 문구 없이 곧장 결제 안내가 선다(위 NUDGE 주석).
 */
export function AppendixMap({ slots, solvedSlots, hasPaid, onPayClick, onSlotSelect, currentSlot, roomy = false }: AppendixMapProps) {
  const [knocks, setKnocks] = useState(0);
  const solved = new Set(solvedSlots);

  const knock = () => {
    const n = knocks + 1;
    setKnocks(n);
    if (n >= NUDGE_BEFORE_CTA) onPayClick();
  };

  return (
    <ol className="flex flex-col" data-testid="appendix-map">
      {slots.map((s, i) => {
        const color = pieceColor(i);
        const unlocked = isSlotUnlocked(s.index, hasPaid);
        const isDone = solved.has(s.index);
        const isHere = s.index === currentSlot;
        /* 지금 서 있는 장은 갈 곳이 없다 — 누르면 아무 일이 없는 버튼을 만들지 않는다. */
        const goes = unlocked && !!onSlotSelect && !isHere;
        const knocks_ = !unlocked;
        const acts = goes || knocks_;
        return (
          <li key={s.index} className="flex items-stretch gap-2.5">
            {/* 길 — 번호 매듭과, 다음 매듭으로 이어지는 선. 선은 자리를 먹는 유일한 세로 여백이다. */}
            <div className={cn("flex shrink-0 flex-col items-center", roomy ? "w-11" : "w-8")}>
              {/* 매듭 = 색 배지(부록 재마감 2026-08-06 — 레일 배지와 같은 언어. 결정 1-A의
                  "배지는 항상 제 조각색"이 여기도 걸린다. 색 테두리 + 흰 판은 폐지). */}
              <span
                data-testid="map-node"
                aria-hidden
                className={cn(
                  "grid shrink-0 place-items-center rounded-full font-bold tabular-nums text-white",
                  roomy ? "h-11 w-11 text-base" : "h-8 w-8 text-[12px]",
                )}
                style={{ backgroundColor: color }}
              >
                {isDone ? <Check className={roomy ? "h-6 w-6" : "h-4 w-4"} strokeWidth={3} aria-hidden />
                  : unlocked ? s.index
                  : <Lock className={roomy ? "h-5 w-5" : "h-3.5 w-3.5"} strokeWidth={2.5} aria-hidden />}
              </span>
              {i < slots.length - 1 && (
                <span
                  data-testid="map-link"
                  data-lit={String(isDone)}
                  aria-hidden
                  className={cn("min-h-1.5 flex-1 rounded-full", roomy ? "w-1.5" : "w-1", !isDone && "bg-border")}
                  style={isDone ? { backgroundColor: color } : undefined}
                />
              )}
            </div>
            <button
              type="button"
              data-testid="map-door"
              data-locked={String(!unlocked)}
              data-solved={String(isDone)}
              onClick={acts ? () => (goes ? onSlotSelect!(s.index) : knock()) : undefined}
              disabled={!acts}
              className={cn(
                /* 🔴 색 테두리 + 베벨 → **중립 헤어라인 + 그림자, 상태는 채움**(부록 재마감
                   2026-08-06 — 시연 언어). 끝낸 문만 제 조각색이 옅게 찬다. */
                "min-h-[44px] flex-1 rounded-2xl border border-black/[0.06] text-left shadow-sm",
                roomy ? "mb-3 px-4 py-3" : "mb-1.5 px-3 py-1.5",
                "bg-card transition-transform duration-200 ease-out active:scale-[.99]",
                // 잠긴 문은 흐리지 않는다(§7.2 ③).
                /* 🔴 **맥동을 뺐다**(편집장 지시 2026-08-06 — "3단계는 저게 계속 깜빡깜빡거려,
                   혼자서 왜 그런지 모르겠어요"). 종전엔 잠긴 문 하나(3번)만 맥동해 결제를
                   유도했는데, 딱 하나만 움직이니 의도가 안 읽히고 **고장으로 보였다.** */
                acts && "cursor-pointer",
              )}
              style={isDone ? { backgroundColor: `color-mix(in srgb, ${color} 16%, hsl(var(--card)))` } : undefined}
            >
              <span className={cn("block font-bold", roomy ? "text-lg" : "text-sm")}>{s.title}</span>
              {/*
                ⚠️ 폰(371px)에서는 **둘째 줄을 접는다.** 문 넷이 두 줄씩이면 지도가 207px이 되어
                   담는 칸(202px)을 넘긴다(실측 2026-08-06 +37px).
                ⚠️ 여기가 `lockedTeaser`의 **유일한 소비처**가 됐다(2026-08-14 — 잠금 CTA 카드는
                   같은 문장을 지웠다. 그쪽은 장마다 다른 데모가 혼자 말한다). 지우지 말 것 —
                   이 지도는 문 넷이 한 화면에 늘어서는 자리라 그림 없이 글로 갈라야 한다.
              */}
              {!roomy ? null : isDone ? (
                <span className={cn("block text-primary", roomy ? "text-sm" : "text-[11px]")}>
                  {isHere ? "방금 했어요" : "했어요"}
                </span>
              ) : !unlocked ? (
                /* 문 뒤에 뭐가 있는지 한 줄 — 잠긴 장들이 하나로 뭉개지지 않게(레일 잠금 카드와 같은 문장). */
                <span className={cn("block truncate text-muted-foreground", roomy ? "text-sm" : "text-[11px]")}>
                  {s.lockedTeaser}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
