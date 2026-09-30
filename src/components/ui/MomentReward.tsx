/**
 * [게임화 · 보상 순간 B] 장면 완성 순간 보상 — 화면 중앙(마스코트 근처)에서 조각이 '팡' 터지고
 * (파티클 버스트 + 링 웨이브 + "이야기 조각!" 라벨) → 하단 트래커 슬롯으로 곡선 비행 → 착지 폭발.
 * "내가 방금 만들었다"를 시야 정중앙에서 1~1.5초 비블로킹으로 보여준다(풀스크린 금지 — 반복 피로).
 *
 * 좌표: 마운트 시 [data-reward-slot={sceneIndex-1}]을 실측(getBoundingClientRect)해 중앙→슬롯 델타를 구한다.
 * 전부 m.* — reducedMotion 자동 존중. 착지 순간 onLanded(수집음·트래커 채움).
 */
import { useLayoutEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { GEM_PATH, pieceColor, pieceGlow } from "@/lib/rewardPieces";

/** 중앙 팡→비행→착지 총 길이(ms). 호출부 언마운트 타이머가 이 값 이상을 확보해야 도착 전 사라지지 않음. */
export const MOMENT_DURATION_MS = 1500;

interface MomentRewardProps {
  /** 방금 완성한 장면(1~5) = 채울 조각. 5는 Q10(피날레) — 더 화려하게. */
  sceneIndex: number;
  /** 조각이 트래커 슬롯에 꽂히는 순간(비행 종료) — 수집음·트래커 fill 트리거. */
  onLanded?: () => void;
  /**
   * 🔴 [살아 있는 무대] 아래 셋은 **선택**이고, 안 주면 지금 동작 그대로다.
   *    무대에서는 보석 5개가 아니라 «고른 카드 보드 10칸»이 착지 자리라서 셋이 갈린다.
   */
  /** 날아갈 곳 — `[data-reward-slot={slotIndex}]`. 기본값은 `sceneIndex - 1`(보석 5개). */
  slotIndex?: number;
  /** 날아가는 것 — 아이가 «방금 고른 카드 그림». 안 주면 보석(GemSvg). */
  art?: string;
  /** 「이야기 조각!」 글자. 무대에서는 **끈다**(편집장 확정 2026-09-30 — 배지 없이). */
  showLabel?: boolean;
  /**
   * 🔴 피날레급 화려함(파티클 20개). 기본은 «조각 번호가 5인가»인데, 매 질문 모드에서는
   *    Q9·Q10 이 둘 다 5라 Q9 에도 터진다(검수 지적 2026-09-30). 그래서 밖에서 정할 수 있게 뺀다.
   */
  grand?: boolean;
}

const GemSvg = ({ index }: { index: number }) => (
  <svg viewBox="0 0 24 24" className="h-full w-full" style={{ filter: `drop-shadow(0 0 8px ${pieceGlow(index)})` }} aria-hidden>
    <path d={GEM_PATH} fill={pieceColor(index)} stroke="hsl(0 0% 100% / 0.8)" strokeWidth="1" strokeLinejoin="round" />
    <path d="M5 8h14M12 2v20" stroke="hsl(0 0% 100% / 0.5)" strokeWidth="1" />
  </svg>
);

export const MomentReward = ({
  sceneIndex, onLanded, slotIndex, art, showLabel = true, grand: grandProp,
}: MomentRewardProps) => {
  /* 색·화려함은 «장면»이 정하고, 날아갈 자리는 «슬롯»이 정한다 — 둘이 갈릴 수 있다.
     무대: 슬롯 0~9(질문마다) · 색은 5색을 돌려 쓴다. 기본: 슬롯 = 장면 − 1. */
  const idx = Math.min(4, Math.max(0, sceneIndex - 1));
  const targetSlot = slotIndex ?? idx;
  /* 기본은 지금 그대로(5번째 조각). 무대는 «진짜 마지막인가»를 밖에서 준다. */
  const grand = grandProp ?? idx >= 4;
  const color = pieceColor(idx);
  const anchorRef = useRef<HTMLDivElement>(null);
  // 중앙 앵커 → 트래커 슬롯 델타. 측정 전엔 비행 보류(플래시 방지).
  const [target, setTarget] = useState<{ dx: number; dy: number } | null>(null);

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const a = anchor.getBoundingClientRect();
    const startX = a.left + a.width / 2;
    const startY = a.top + a.height / 2;
    const slot = Array.from(document.querySelectorAll<HTMLElement>(`[data-reward-slot="${targetSlot}"]`)).find(
      (el) => el.getBoundingClientRect().width > 0,
    );
    // 폴백: 슬롯을 못 찾으면 화면 하단으로(트래커 미장착 상황 방어).
    if (!slot) {
      setTarget({ dx: 0, dy: Math.max(120, window.innerHeight - startY - 90) });
      return;
    }
    const r = slot.getBoundingClientRect();
    setTarget({ dx: r.left + r.width / 2 - startX, dy: r.top + r.height / 2 - startY });
  }, [targetSlot]);

  // 파티클(중앙 버스트) — 방사형. 5번째(Q10)는 더 많이.
  const particles = Array.from({ length: grand ? 20 : 12 }, (_, k) => k);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[150px] z-40 flex justify-center" aria-hidden>
      <div className="relative" ref={anchorRef}>
        {/* 링 웨이브 */}
        <m.span
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{ width: 24, height: 24, marginLeft: -12, marginTop: -12, border: `3px solid ${color}` }}
          initial={{ scale: 0.3, opacity: 0.9 }}
          animate={{ scale: 4.6, opacity: 0 }}
          transition={{ duration: 0.7, ease: [0.1, 0.6, 0.3, 1] }}
        />
        {/* 파티클 버스트 */}
        {particles.map((k) => {
          const ang = (k / particles.length) * Math.PI * 2;
          const dist = 46 + (k % 3) * 12;
          return (
            <m.span
              key={k}
              className="absolute left-1/2 top-1/2"
              style={{ width: 9, height: 9, marginLeft: -4.5, marginTop: -4.5 }}
              initial={{ x: 0, y: 0, scale: 0.2, opacity: 1 }}
              animate={{ x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.65, ease: [0.2, 0.7, 0.3, 1] }}
            >
              <svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden>
                <path d="M12 1l1.7 6.5L20 9l-6.3 1.6L12 17l-1.7-6.4L4 9l6.3-1.5z" fill={color} />
              </svg>
            </m.span>
          );
        })}
        {/* 라벨 — 5번째는 "마지막 조각!". 🔴 무대에서는 끈다(편집장 2026-09-30):
            보드가 「무엇을 골랐나」를 이미 말하므로 글자가 한 번 더 말할 필요가 없다. */}
        {/* 라벨 가독 [2026-07-26 · 배지안 폐기, 글자 자체로 해결].
            이력: ① 원안 = 조각 색 그대로의 맨 글자 → 밝은 배경에서 묻힘(실측 1.5~1.8:1).
                  ② 배지(카드 칩) → 읽히긴 하나 **연출을 깨서 사용자 기각**.
                     조각이 팡 터지는 순간에 UI 알약이 끼어들면 "보상"이 아니라 "알림"이 된다.
                  ③ 채택 = 맨 글자 유지 + **글자에 테두리**.
            원리: 배경이 무엇이든 글자의 윤곽선이 먼저 형태를 확정하면 읽힌다(아동 그림책·게임의
            스티커 레터링 관습). paint-order: stroke fill 이 없으면 테두리가 획을 안쪽으로 파먹어
            글자가 가늘어진다 — 반드시 함께 준다.
            색은 조각 색을 유지(진행 색 코딩이 정보다).

            [2026-08-01 CEO] 테두리를 먹색 → **흰색**으로, 15px → 20px로, **먹 그림자(blur)는 제거**.
            ① 일관성: 바로 아래 터지는 gem이 이미 흰 테두리다(GemSvg: stroke hsl(0 0% 100% / .8)).
               라벨만 먹 테두리라 같은 순간의 두 요소가 서로 다른 규칙을 쓰고 있었다.
            ② 그림자(0 2px 5px ink/.45) 제거 — 확대 실측에서 글자 밑에 **회색 얼룩**으로 깔렸다.
            ③ 대신 **1px 먹 키라인**(blur 0, 4방향 오프셋). 이게 없으면 안 되는 이유가 실측으로
               나왔다: 이 라벨은 fixed bottom-[150px]이라 **흰 말풍선 위에 겹칠 수 있고**, 거기서는
               흰 테두리가 배경에 먹혀 사라진다 — sky 조각색 vs 흰 배경 = **1.69:1**(2026-07-26
               감사에서 문제였던 바로 그 수치대). 키라인은 blur가 0이라 "얼룩"이 아니라 "선"으로
               읽혀 ②의 기각 사유에 걸리지 않는다.
            검증: 장면 3종(밝은 아침·절정·노을) × 조각색 **양 끝**(가장 밝은 것·가장 어두운 것) 전수
            렌더 + 흰 말풍선 위 B/C 대조. ⚠️ 색 이름을 적지 않는다 — `pieceColor` 순서가 바뀌면
            여기 적힌 이름이 거짓이 된다(2026-08-05 무지개 재배열).
            ⚠️ 키라인을 빼려면 흰 말풍선 위 케이스부터 다시 풀 것. blur 그림자로 되돌리는 건 기각된 길. */}
        {showLabel && (
        <m.span
          className="absolute left-1/2 whitespace-nowrap text-[20px] font-extrabold tracking-tight"
          style={{
            // 폰트가 15→20px로 커지며 라벨 높이가 ~7px 늘었다 — gem과의 간격을 지키려 그만큼 올린다.
            top: -52,
            color,
            WebkitTextStroke: "3.5px hsl(var(--paper))",
            paintOrder: "stroke fill",
            textShadow:
              "1px 0 0 hsl(var(--ink) / 0.9), -1px 0 0 hsl(var(--ink) / 0.9), 0 1px 0 hsl(var(--ink) / 0.9), 0 -1px 0 hsl(var(--ink) / 0.9)",
            x: "-50%",
          }}
          initial={{ opacity: 0, y: 6, scale: 0.7 }}
          animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -10], scale: [0.7, 1, 1, 1] }}
          transition={{ duration: 1.05, ease: "easeOut", times: [0, 0.3, 0.7, 1] }}
        >
          {grand ? "마지막 조각!" : "이야기 조각!"}
        </m.span>
        )}
        {/* 날아가는 것 — 무대에서는 «아이가 방금 고른 카드 그림»이다. 연출과 결과물이 같아야
            「내가 만든 것이 저기 꽂혔다」가 된다. 안 주면 지금처럼 보석이 날아간다. */}
        <m.span
          className="block h-14 w-14"
          initial={{ scale: 0.2, rotate: -20, opacity: 0, x: 0, y: 0 }}
          animate={
            target
              ? {
                  scale: [0.2, 1.35, 1.05, 0.82],
                  rotate: [-20, 6, 0, 0],
                  opacity: [0, 1, 1, 1],
                  x: [0, 0, target.dx * 0.5, target.dx],
                  y: [0, 0, target.dy * 0.5 - 20, target.dy],
                }
              : { scale: [0.2, 1.35, 1.05], rotate: [-20, 6, 0], opacity: [0, 1, 1] }
          }
          transition={{ duration: MOMENT_DURATION_MS / 1000, ease: [0.4, 0, 0.3, 1], times: [0, 0.28, 0.62, 1] }}
          onAnimationComplete={() => target && onLanded?.()}
        >
          {art
            ? <img src={art} alt="" className="h-full w-full rounded-lg border-2 border-white object-cover
                 shadow-[0_6px_14px_rgba(0,0,0,.4)]" />
            : <GemSvg index={idx} />}
        </m.span>
      </div>
    </div>
  );
};
