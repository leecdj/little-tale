/**
 * 연속 성공 배지(R3, 사용자 판정 2026-07-22 — "연속 성공이 떠야 더 잘하고 싶다").
 * 콤보 ≥ 2부터 상단에 뿅. dodge·sparkle·rhythm·echo·catch·leaf가 공유
 * (lure는 커지는 하트와 올라가는 음이 이미 담당). 게임 세계 위 오버레이라 조작을 안 가린다.
 *
 * ## 왜 다시 그렸나 (사용자 판정 2026-07-26)
 * "게임에서 연속으로 나오는 거 배지 안 이쁘다. 이모지도 없애고 이미지 에셋을 만들거나 해서
 *  연속을 더 이쁘게 표현하자."
 *
 * 옛 배지는 `🔥 8연속!` — 코랄 알약에 이모지 + 한글이었다. 문제가 셋이었다.
 * 1. **이모지** — DESIGN.md §9가 시스템 아이콘에 이모지를 금한다(기능적 이모지 예외는
 *    "선택 토큰"에만 해당하고 이건 시스템 피드백이다). 게다가 🔥는 기기마다 다르게 그려진다.
 * 2. **한글 "연속!"** — 4~8세 프리리더가 못 읽는다. 셸이 "계속" 버튼을 없앤 것과 같은 이유다.
 * 3. **밋밋함** — 브랜드 코랄 알약 하나라 게임 세계의 크레용 화풍과 재질이 안 맞았다.
 *
 * ## 지금
 * **별 훈장 받침 + 숫자.** 받침은 생성 파이프라인 에셋(`comboBurst` — 크레용 화풍,
 * 가운데를 비워 둬 숫자가 앉는다). 글자는 숫자 하나뿐이라 읽을 게 없다 — 4~8세도 수는 센다.
 * 콤보가 쌓일수록 훈장이 **커지고 밝아지고 살짝 기운다** — "쌓인다"가 몸으로 읽힌다.
 */
import { memo } from "react";
// ⚠️ 생성 에셋은 크로마키 그린 배경이라 **런타임 컷아웃**을 태워야 한다
//    (raw src를 그대로 쓰면 초록 사각형이 보인다 — gameAssets.ts 상단 주석).
import { useGameSprites, type GameSpriteKey } from "./gameAssets";

/** 이 수부터 배지가 뜬다 — 2연속이면 이미 "이어서 해냈다" */
const MIN_COMBO = 2;
/** 시각 강도가 포화하는 지점. 이 위로는 안 커진다(화면을 안 가리게) */
const MAX_K = 8;

/** 배지 스프라이트 키 — ref로 배열 identity를 고정(인라인이면 매 렌더 재컷아웃) */
const BADGE_KEYS: GameSpriteKey[] = ["comboBurst"];

export const ComboBadge = memo(({ combo }: { combo: number }) => {
  // ⚠️ 훅은 조기 반환보다 **먼저** — combo<2일 때 훅이 빠지면 훅 순서가 깨진다
  const art = useGameSprites(BADGE_KEYS);
  const burst = art.comboBurst;

  if (combo < MIN_COMBO) return null;
  const k = Math.min(combo, MAX_K);
  /** 0(막 시작) ~ 1(포화) */
  const f = (k - MIN_COMBO) / (MAX_K - MIN_COMBO);
  const size = 56 + f * 34; // 56 → 90px
  // 홀짝으로 살짝 반대로 기운다 — 같은 자리에서 "또 올랐다"가 눈에 띈다
  const tilt = (combo % 2 === 0 ? -1 : 1) * (3 + f * 4);

  return (
    <div data-fx="combo" className="pointer-events-none absolute inset-x-0 top-12 z-30 flex justify-center">
      <span
        // key={combo} — 콤보가 오를 때마다 팝 애니메이션을 재발화시킨다
        key={combo}
        data-combo={combo}
        className="relative grid place-items-center"
        style={{
          width: size,
          height: size,
          animation: "comboPop 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          // 쌓일수록 빛이 세진다 — 색이 아니라 빛으로 강도를 말한다
          filter: `drop-shadow(0 3px 10px hsl(var(--ink) / 0.3)) drop-shadow(0 0 ${6 + f * 18}px hsl(48 100% 70% / ${(0.45 + f * 0.4).toFixed(2)}))`,
          transform: `rotate(${tilt}deg)`,
        }}
      >
        {/* 컷아웃 전이면 받침 없이 숫자만 — 배지가 아예 안 뜨는 것보다 낫다(가산점 로딩) */}
        {burst && (
          <img src={burst.src} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
        )}
        {/* 숫자만 — 읽을 글자가 없다(프리리더 문턱 0). 기울기를 되돌려 숫자는 똑바로 선다 */}
        <span
          className="relative font-extrabold tabular-nums text-[hsl(var(--ink))]"
          style={{
            fontSize: size * 0.42,
            transform: `rotate(${-tilt}deg)`,
            textShadow: "0 1px 0 hsl(var(--paper) / 0.8)",
          }}
        >
          {combo}
        </span>
      </span>
      <style>{`@keyframes comboPop { 0% { scale: 0.4; opacity: 0; } 60% { scale: 1.14; opacity: 1; } 100% { scale: 1; } }`}</style>
    </div>
  );
});
ComboBadge.displayName = "ComboBadge";
