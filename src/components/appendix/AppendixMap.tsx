import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppendixSlot } from "@/lib/appendix/appendixJourney";
import { isSlotUnlocked } from "@/lib/appendix/appendixAccess";
import { pieceColor } from "@/lib/rewardPieces";

export interface AppendixMapProps {
  /**
   * 지도에 적히는 말의 언어 — **낱말과 같아야 한다**. 이 지도는 책 안에 인쇄되는 면이다.
   * ⚠️ 결제 CTA(`AppendixLockedCard`)는 이 축이 아니다 — **아이가 노는 면은 그 책의 언어,
   *    부모가 사는 면은 한국어**다(앱 자체가 한국어 서비스).
   */
  lang?: "ko" | "en";
  slots: readonly AppendixSlot[];
  solvedSlots: readonly number[];
  hasPaid: boolean;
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

/*
 * 🔴 `NUDGE_BEFORE_CTA`·`knock`(두드리면 결제 시트)은 **폐기했다**(2026-08-14 — 아래 `acts` 주석).
 *    이력: 3회 두드림 → 1회(2026-08-05, "무반응 버튼은 고장이다") → **이동**(오늘).
 *    잠긴 문은 이제 결제 시트가 아니라 그 장으로 데려간다 — 도착지가 곧 판매대다.
 */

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
 * 잠긴 문을 탭하면 그 장으로 **간다**(아래 `acts` 주석) — 결제는 도착한 화면이 받는다.
 */
export function AppendixMap({ slots, solvedSlots, hasPaid, onSlotSelect, currentSlot, roomy = false, lang = "ko" }: AppendixMapProps) {
  const solved = new Set(solvedSlots);

  return (
    <ol className="flex flex-col" data-testid="appendix-map">
      {slots.map((s, i) => {
        const color = pieceColor(i);
        const unlocked = isSlotUnlocked(s.index, hasPaid);
        const isDone = solved.has(s.index);
        const isHere = s.index === currentSlot;
        /*
          🔴 **잠긴 문도 그 쪽으로 간다**(편집장 지시 2026-08-14 — "안 연 페이지 버튼을 클릭하면
             오른쪽 페이지에서 버튼이 뜨는데, 그게 아니라 페이지로 가야지. 그럼 거기서 CTA를
             볼 수 있으니까. 결제 완료했을 때는 바로 페이지로 가는 거고").

          종전엔 잠긴 문이 `onPayClick`(결제 시트)을 열었다. 그러면 **아이가 누른 문으로는 못 가고**
          지금 보던 쪽에 어른의 창이 덮인다. 지금 그 장은 낱말 다섯 + 데모 + 결제 버튼을 가진
          완성된 CTA 화면이라 **도착지가 곧 판매대**다 — 데려다주는 편이 짧고 정직하다.
          읽기 위치 바·무대 레일이 오늘 같은 규칙으로 바뀌었고(칸 하나 = 목적지 하나) 이 지도가
          마지막 예외였다. `NUDGE_BEFORE_CTA`·`knock`은 소비처가 사라져 함께 폐기.
        */
        const acts = !!onSlotSelect && !isHere;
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
              onClick={acts ? () => onSlotSelect!(s.index) : undefined}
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
                  {lang === "en" ? (isHere ? "Just did it" : "Done") : (isHere ? "방금 했어요" : "했어요")}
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
