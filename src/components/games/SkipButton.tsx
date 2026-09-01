/**
 * [게임 셸] 건너뛰기 — 갇히지 않을 출구. **배지로 또렷하게 보인다.**
 *
 * ## 왜 공통 컴포넌트인가 (검수 2026-07-25 · 치명 2)
 * 같은 마크업이 게임 8곳에 복사돼 있었다(`right-3 top-10 · paper/0.85 pill · text-sm`).
 * 한 곳을 고쳐도 나머지 일곱이 안 따라오는 구조라 하나로 합쳤다.
 *
 * ## 무엇이 문제였고, 무엇을 남겼나
 * 실측 **98.5 × 36px** — WCAG 최소 터치 타깃(44×44)에 못 미쳤다. 그건 고쳐서 유지한다.
 *
 * 대비는 한 번 낮췄다가(불투명도 0.4·아이콘 전용·3초 지연) **되돌렸다** — 사용자 판정
 * 2026-07-26 "게임 내 건너뛰기는 잘 보여야 해, 배지 형식으로". 근거가 맞선다:
 * 검수 쪽 근거는 "화면에서 가장 밝은 게 나가는 문이면 안 된다"였고, 제품 쪽 근거는
 * **이 버튼의 실사용자가 아이가 아니라 부모**라는 것이다. 부모가 못 찾는 출구는
 * 갇힘(D7)을 막지 못한다. 후자가 이긴다 — 출구는 찾으라고 있는 것이다.
 *
 * 대신 "가장 밝은 것" 자리는 다른 것이 가져간다: 피날레의 **「한 번 더」**가 브랜드 코랄로
 * 크게 뜬다(GameStage A3). 나가는 문은 또렷하되, 제일 눈에 띄는 건 다시 노는 문이다.
 *
 * ## 배지 설계
 * - **또렷한 대비** — 종이색 배지 + 먹색 글자. 어두운 세계(동굴)·밝은 세계(소풍) 양쪽에서 읽힌다.
 * - **아이콘 + 글자** — 아이콘만으로는 "무슨 버튼인지"가 부모에게도 모호했다. 배지는 라벨을 갖는다.
 * - **히트박스 ≥ 44×44** — 접근성 이득은 그대로 유지(`min-h-11`).
 * - **아이콘은 lucide 단일 세트**(DESIGN.md §9 "직접 그린 SVG 폐기").
 * - **위치는 옛 8곳과 동일**(`right-3 top-10`) — 부모의 근육 기억을 지킨다.
 */
import { memo } from "react";
import { SkipForward } from "lucide-react";
import { gameStageCopy } from "./gameStageCopy";

type SkipButtonProps = {
  onSkip: () => void;
  /** 화면 글자의 언어 — 게임이 셸에서 받은 값을 그대로 내려 준다. 없으면 한국어. */
  language?: string;
};

export const SkipButton = memo(({ onSkip, language }: SkipButtonProps) => {
  /** 이 배지의 유일한 글자 — 표는 `gameStageCopy.ts`. */
  const copy = gameStageCopy(language);
  return (
    <button
      type="button"
      /**
       * [계측 2026-08-13] 이 버튼의 탭은 **조작이 아니다.**
       * `game_first_input`은 셸이 캡처 단계에서 잡는데(GameStage), 캡처는 `stopPropagation`을
       * 우회하므로 이 탭도 잡힌다. 건너뛰기는 "이 게임을 안 하겠다"이지 "조작을 시작했다"가
       * 아니라서, 세면 조작 개시율이 부풀고 지표가 거짓말을 한다. 그래서 표식을 단다.
       * ⚠️ aria-label 문자열로 거르지 않는다 — 카피가 바뀌면 조용히 새는 결합이다.
       */
      data-skip="1"
      // 게임 판이 pointerdown으로 탭을 먹으므로 전파를 끊는다(옛 8곳 공통 동작 유지).
      // ⚠️ dodge의 jumpOnly 슬롯은 화면 아무 데나 탭이 점프라, 이게 없으면 skip 탭이 점프로 샌다.
      onPointerDown={(e) => {
        e.stopPropagation();
        onSkip();
      }}
      aria-label={copy.skipAria}
      /**
       * ## 시연 구간에는 **같이 물러난다** (편집장 채택 2026-08-14 · 발견 2-3)
       *
       * 위 문단의 "출구는 또렷해야 한다"는 판정은 **플레이 구간**의 것이다. 진입 시연은
       * 세상을 일부러 눌러(dim 0.46 + blur) 시선을 장면에 붙드는 4초인데, 이 배지는 `z-40`이라
       * 그 스크림 **위**에 남아 화면에서 제일 밝은 것이 됐다(어두운 동굴 실측 2026-08-14).
       *
       * 그래서 시연 동안만 밝기를 내린다 — 사라지지는 않는다(부모가 그 4초에 나가려 할 수
       * 있다). 시연이 걷히면 원래 대비로 돌아오므로 "부모가 출구를 못 찾는다"는 재발하지 않는다.
       * 표식은 셸이 단다(`GameStage`의 `data-demo`) — 게임 8곳이 아니라 한 곳이다.
       */
      className="absolute right-3 top-10 z-40 inline-flex min-h-11 items-center gap-1.5
                 rounded-full px-3.5 py-2 text-sm font-bold
                 text-[hsl(var(--ink))] shadow-md transition-[transform,opacity] duration-300 active:scale-95
                 [[data-demo='on']_&]:opacity-40"
      style={{
        // 종이색 배지 + 먹색 테두리 — 어느 세계에 놓아도 배지로 또렷하게 읽힌다.
        backgroundColor: "hsl(var(--paper) / 0.94)",
        border: "1.5px solid hsl(var(--ink) / 0.16)",
      }}
    >
      {/* DESIGN.md §9 — 시스템 컨트롤 아이콘은 lucide 단일 세트, 스트로크 1.75~2 */}
      <SkipForward size={16} strokeWidth={2.25} aria-hidden />
      {copy.skip}
    </button>
  );
});

SkipButton.displayName = "SkipButton";
