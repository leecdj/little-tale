/**
 * [게임화 · 보상 순간 B] 이야기 조각 트래커 — 하단 중앙(선택카드 위 줄, 아이 시선 안).
 * **채울 자리 5개가 처음부터 보인다**(빈 슬롯도 또렷한 홈). 조각이 채워질수록 커지고·연결선이
 * 그려지고·발광이 강해진다(화려함 escalation). 4개 차면 "거의 다!" (하나 남음=Q10),
 * 5개 다 차면 **마지막 조각 색으로** 맥동 — 5번째는 Q10에서 채워지며 조각들이 수렴해
 * 책이 태어난다(SceneInterstitial).
 *
 * 🔴 **완성 색을 여기 적지 않는다**(2026-08-05). 종전엔 주석도 코드도 "금빛"으로 박혀 있었다.
 *    조각 색 순서가 무지개로 바뀌자(`rewardPieces.ts`) **gem은 하늘색인데 그 gem을 감싸는
 *    완성 배지·발광만 금색으로 남아** 한 컴포넌트 안에서 색이 어긋났다. 이 파일엔 테스트가
 *    없어서 CI도, 부록 범위였던 브라우저 검증도 못 잡았다(리뷰어가 잡았다).
 *    완성 색은 언제나 `FINALE_TOKEN` = 마지막 조각 색이다 — 한 곳에서 끌어온다.
 *
 * 힌트카드와 자리 안 겹침(위 줄) — 게다가 조각 모임은 선택 '후'라 힌트카드가 사라진 뒤다(시간 분리).
 * fly-to 대상: 각 슬롯 gem에 [data-reward-slot={i}] — MomentReward가 실측해 조각을 '꽂는다'.
 * 전부 m.* — reducedMotion 자동 존중(MotionProvider).
 */
import { m } from "motion/react";
import { chatShellCopy } from "@/lib/chatShellCopy";
import { cn } from "@/lib/utils";
import { FINALE_TOKEN, GEM_PATH, pieceColor, pieceGlow, TOTAL_PIECES } from "@/lib/rewardPieces";

interface PieceTrackerProps {
  /** 챗 화면의 언어(서버 판정값). 없으면 한국어. */
  language?: string;
  /** 채워진 조각 수 0~5. */
  completed: number;
  className?: string;
}

const Gem = ({ index, filled, glowPx }: { index: number; filled: boolean; glowPx: number }) => (
  <svg
    viewBox="0 0 24 24"
    className="h-full w-full"
    style={filled ? { filter: `drop-shadow(0 0 ${glowPx}px ${pieceGlow(index)})` } : undefined}
    aria-hidden
  >
    <path
      d={GEM_PATH}
      /* 🔴 빈 조각의 잉크는 **어두운 먹색**이다 — 흰 계열(`--muted`)이 아니다 (2026-08-23).
         종전엔 fill 0.18 / stroke 0.5로 `--muted`(명도 94%)를 썼는데, 이 젬이 앉는 자리는
         아래 분리 칩(흰 반투명) 위라 **밝은 것 위에 밝은 것**이었다. 실측 **1.28:1** —
         WCAG 비텍스트 최소 3:1에 한참 못 미쳐 "채울 자리 다섯"이 아이에게 안 보였다.
         (같은 증상이 2026-07-25에 "유령 얼룩"으로 이미 진단됐고 그때 처방인 분리 칩만으로는
         부족했다. 눈이 아니라 숫자로 다시 잡는다 — 재현: scripts/charter_audit.browser.js) */
      fill={filled ? pieceColor(index) : "hsl(var(--ink) / 0.10)"}
      stroke={filled ? "hsl(0 0% 100% / 0.75)" : "hsl(var(--ink) / 0.85)"}
      /* 빈 상태는 선이 유일한 신호라 조금 두껍게 — 채워지면 면이 말하므로 되돌린다. */
      strokeWidth={filled ? 1 : 1.4}
      strokeLinejoin="round"
    />
    {filled && <path d="M5 8h14M12 2v20" stroke="hsl(0 0% 100% / 0.45)" strokeWidth="1" />}
  </svg>
);

export const PieceTracker = ({ completed, className, language }: PieceTrackerProps) => {
  const copy = chatShellCopy(language);
  const done = Math.min(TOTAL_PIECES, Math.max(0, completed));
  const all = done >= TOTAL_PIECES;
  const almost = done === TOTAL_PIECES - 1; // 하나 남음 = Q10 직전
  // escalation: 채울수록 gem이 커지고 발광이 강해진다. (~1.5배 확대, 단 5슬롯이 360px 폰에서도 안 넘치게
  //   slotW=size+8로 tight — 최대 (54+8)*5 = 310px < 320px SE 폭.)
  const size = 40 + done * 2.8; // 40 → 54px
  const glowPx = 6 + done * 2; // 6 → 16px
  const slotW = size + 8; // 슬롯 폭 = gem + 여백 (연결선 길이도 이 값)

  return (
    <div className={cn("pointer-events-none relative z-20 flex flex-col items-center", className)}>
      {/* 상태 문구 — 트래커 '위'(선택카드와 안 겹침). 톤앤매너: 부드러운 카드 알약, 이모지 없음, 은은한 색.
          배지 1.3× + gem과의 간격 2×(mb-1→mb-2, 2026-07-24 사용자). */}
      <m.span
        className="mb-2 rounded-full border px-4 py-1 text-[14px] font-semibold backdrop-blur-sm"
        style={{
          color: "hsl(var(--foreground) / 0.82)",
          background: "hsl(var(--card) / 0.9)",
          // 완성 테두리 = **마지막 조각 색**(위 주석). 색 이름을 여기 박으면 순서가 바뀔 때 어긋난다.
          borderColor: all ? `hsl(var(${FINALE_TOKEN}) / 0.55)` : "hsl(var(--primary) / 0.28)",
          boxShadow: "0 1px 4px hsl(var(--ink) / 0.12)",
        }}
        initial={false}
        animate={{ opacity: almost || all ? 1 : 0, y: almost || all ? 0 : 4 }}
        transition={{ duration: 0.3 }}
        aria-hidden
      >
        {all ? copy.trackerComplete : copy.trackerAlmost}
      </m.span>

      {/* 배경 분리 칩 — 무대 모드에서 이 트래커는 회화적 배경 일러스트 **위**에 얹힌다.
          바탕 없이 두면 밝은 배경(들판·하늘)에서 빈 슬롯 홈이 묻혀 "유령 얼룩"처럼 읽혔다
          (2026-07-25 미감 감사 C·2, 모바일·데스크탑 양쪽 확인).
          진행 표시는 어떤 배경에서도 같은 세기로 읽혀야 하므로 얕은 칩을 깐다. */}
      <div
        className="flex items-center justify-center rounded-full px-2 py-0.5 backdrop-blur-[2px]"
        style={{
          /* 0.42 → 0.55 (2026-08-23): 칩의 일이 "어떤 배경에서도 같은 세기로" 인데,
             0.42에서는 아래 그림이 그대로 비쳐 빈 슬롯이 씬마다 다른 대비를 가졌다.
             ⚠️ 이 값은 §7.12 무대 조명 4겹(stage-air·BACKDROP_OPACITY·stage-scrim·
             material-thick)과 **무관한 독립 오버레이**다 — 올려도 말풍선 본문 대비는 안 움직인다. */
          background: "hsl(var(--card) / 0.55)",
          boxShadow: "0 1px 6px hsl(var(--ink) / 0.08)",
          // 완성 발광도 마지막 조각 색 — gem은 그 색으로 그려지는데 발광만 다른 색이면 어긋나 보인다.
          ...(all ? { filter: `drop-shadow(0 0 12px hsl(var(${FINALE_TOKEN}) / 0.6))` } : {}),
        }}
        role="progressbar"
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={TOTAL_PIECES}
        aria-label={`이야기 조각 ${done}/${TOTAL_PIECES}`}
      >
        {Array.from({ length: TOTAL_PIECES }, (_, i) => {
          const filled = i < done;
          const linked = i > 0 && i < done;
          return (
            <div key={i} className="relative grid place-items-center" style={{ width: slotW, height: 56 }}>
              {/* 연결선 — 이전 조각과 이어짐. 채워질 때 draw. */}
              {i > 0 && (
                <m.span
                  className="absolute top-1/2 z-0 h-[3px] rounded-full"
                  style={{ left: `-${slotW / 2}px`, width: slotW, background: pieceColor(i), originX: 0 }}
                  initial={false}
                  animate={{ scaleX: linked ? 1 : 0, y: "-50%" }}
                  transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
                />
              )}
              {/* 빈 슬롯 홈 — 항상 보이는 자리(채울 곳 5개가 처음부터 legible). */}
              <span
                className="absolute rounded-full"
                style={{
                  width: size + 6,
                  height: size + 6,
                  background: "hsl(var(--ink) / 0.05)",
                  boxShadow: filled ? "none" : "inset 0 0 0 1.5px hsl(var(--ink) / 0.22)",
                }}
                aria-hidden
              />
              <m.span
                className="relative z-10 inline-block"
                // data-reward-slot: MomentReward fly-to가 이 좌표로 조각을 꽂는다(escalation 무관 실측).
                data-reward-slot={i}
                style={{ width: size, height: size }}
                initial={false}
                animate={
                  all && filled
                    ? { scale: [1, 1.12, 1] }
                    /* 빈 슬롯 opacity 0.55 → 0.85 (2026-08-23). escalation은 유지되지만
                       **불투명도에만 기대지 않는다** — 채워지면 크기(0.86→1)·면(코랄 원색)·
                       흰 테두리·8px 글로우가 이미 네 축으로 말한다. 0.55는 그 위에 한 겹을
                       더 얹어 빈 자리를 보이지 않게 만들었고, 그게 escalation의 출발점을 죽였다. */
                    : { scale: filled ? 1 : 0.86, opacity: filled ? 1 : 0.85 }
                }
                transition={
                  all && filled
                    ? { duration: 1.1, repeat: Infinity, ease: "easeInOut", delay: i * 0.08 }
                    : { type: "spring", stiffness: 480, damping: 16 }
                }
              >
                <Gem index={i} filled={filled} glowPx={glowPx} />
              </m.span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
