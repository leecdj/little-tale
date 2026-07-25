/**
 * [게임 셸] 건너뛰기 — 갇히지 않을 출구. 있되, 눈에 띄지 않는다.
 *
 * ## 왜 공통 컴포넌트인가 (검수 2026-07-25 · 치명 2)
 * 같은 마크업이 게임 8곳에 복사돼 있었다(`right-3 top-10 · paper/0.85 pill · text-sm`).
 * 한 곳을 고쳐도 나머지 일곱이 안 따라오는 구조라, 먼저 하나로 합친다.
 *
 * ## 무엇이 문제였나
 * 실측 **98.5 × 36px** — WCAG 최소 터치 타깃(44×44)에 못 미치는데,
 * **시각적으로는 화면에서 가장 강한 요소**였다(흰 알약·굵은 한글·오른쪽 위 고정).
 * 라이브 슬롯 6장을 찍어 보니 전부 그랬다. 4~8세 아이가 게임을 켰을 때
 * 눈이 가장 먼저 가는 곳이 **나가는 문**이었다.
 *
 * 게다가 프리리더에게 **한글 텍스트**다. 셸은 바로 이 이유로 "계속" 버튼을 이미 없앴다
 * ("'계속' 버튼을 읽고 눌러야 하는 건 프리리더에게 문턱" — GameStage.tsx). 같은 논리가
 * 여기엔 적용되지 않았다.
 *
 * ## 어떻게 고치나 — 세 가지를 분리한다
 * 1. **히트박스 ≥ 44×44** — 접근성은 오히려 키운다(누르려는 사람은 쉽게).
 * 2. **시각 무게는 낮춘다** — 아이콘만(lucide, DESIGN.md §9 "직접 그린 SVG 폐기"),
 *    배경·글자 대비를 배경 수준으로. 찾으면 보이고, 안 찾으면 안 보인다.
 * 3. **3초 뒤에 나타난다** — 첫인상 3초는 게임 세계가 독점한다(game-design:
 *    "첫 3초 안에 시각적 와"). 갇힘 방지는 그 뒤에 해도 늦지 않다.
 *
 * ⚠️ 없애지는 않는다 — D7(갇힘)은 실제 위험이고, 이 버튼은 주로 **부모의** 출구다.
 */
import { memo, useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { SkipForward } from "lucide-react";

/** 게임 세계가 첫인상을 독점하는 시간(ms). 이 뒤에 출구가 조용히 나타난다 */
export const SKIP_REVEAL_MS = 3000;

type SkipButtonProps = {
  onSkip: () => void;
};

export const SkipButton = memo(({ onSkip }: SkipButtonProps) => {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setShown(true), SKIP_REVEAL_MS);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <button
      type="button"
      // 게임 판이 pointerdown으로 탭을 먹으므로 전파를 끊는다(옛 8곳 공통 동작 유지)
      onPointerDown={(e) => {
        e.stopPropagation();
        onSkip();
      }}
      // 프리리더가 읽을 글자가 없으므로 이름은 보조기술에만 준다
      aria-label="게임 건너뛰고 이야기로 돌아가기"
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      // 히트박스는 44×44 이상(접근성) — 안의 아이콘만 작고 옅다.
      // 위치는 옛 8곳과 동일(right-3 top-10)이라 부모의 근육 기억이 유지된다.
      className="absolute right-3 top-10 z-40 grid h-11 w-11 place-items-center rounded-full
                 text-[hsl(var(--paper))] transition-opacity duration-500
                 hover:opacity-90 focus-visible:opacity-100"
      style={{
        // 배경은 거의 없다 — 어두운 세계(동굴)·밝은 세계(소풍) 양쪽에서 읽히도록
        // 먹색 옅은 원 + 종이색 아이콘. 대비는 "찾으면 보이는" 수준으로 낮춘다.
        backgroundColor: "hsl(var(--ink) / 0.22)",
        opacity: shown ? 0.4 : 0,
        pointerEvents: shown ? "auto" : "none",
        transitionDuration: reduced ? "0ms" : undefined,
      }}
    >
      {/* DESIGN.md §9 — 시스템 컨트롤 아이콘은 lucide 단일 세트, 스트로크 1.75~2 */}
      <SkipForward size={18} strokeWidth={2} aria-hidden />
    </button>
  );
});

SkipButton.displayName = "SkipButton";
