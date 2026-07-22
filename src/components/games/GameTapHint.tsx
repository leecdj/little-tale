/**
 * [게임 온보딩 공통] 탭 힌트 손 — "이렇게 톡 누르는 거야"를 텍스트 없이 보여준다.
 * 모든 미니게임 공통(rhythm·dodge·sparkle…): AI가 첫 사이클을 시연할 때 이 손이
 * 대상 위에서 검지로 아래를 가리키다 정점(phase→1)에 톡 누른다. 2번째부턴 안 나온다.
 *
 * ⚠️ 이모지 금지(DESIGN.md) — SVG 하얀 손. 초기 버전 👇 이모지는 "안 이쁨"·"안녕 흔들기"로
 *    읽혀 폐기(사용자 판정 2026-07-22). 검지 톡 포즈 = 4~8세에게 가장 명확한 "여기 눌러".
 */
type GameTapHintProps = {
  /** 손이 가리킬 화면 위치(% — 부모 컨테이너 기준, bottom-left) */
  xPct: number;
  yPct: number;
  /** 0=대기 … 1=지금 누름. 정점 부근에서 press 모션 */
  phase: number;
  /** 모션 감소 선호 시 press 바운스 생략(힌트 자체는 표시) */
  reduced?: boolean;
};

export function GameTapHint({ xPct, yPct, phase, reduced }: GameTapHintProps) {
  // 페이드: 초반 나타남 → 정점 직후 사라짐(다음 발판엔 아이가 직접)
  const opacity = phase < 0.55 ? Math.min(1, phase / 0.55) : phase > 0.95 ? Math.max(0, (1 - phase) * 20) : 1;
  // press: 정점 임박에 아래로 콕 + 살짝 축소 (누르는 시늉)
  const press = !reduced && phase > 0.88 ? (phase - 0.88) / 0.12 : 0; // 0..1
  const pressPx = press * 10;
  const scale = 1 - press * 0.12;
  return (
    <div
      data-taphint
      className="pointer-events-none absolute z-30"
      style={{
        left: `${xPct}%`,
        bottom: `${yPct}%`,
        opacity,
        transform: `translateX(-50%) translateY(${pressPx}px) scale(${scale})`,
        filter: "drop-shadow(0 2px 5px hsl(220 20% 10% / 0.45))",
      }}
    >
      {/* 검지로 아래를 딱 가리키는 하얀 손 — 톡 (검지가 중앙 수직으로 가장 길게) */}
      <svg width="44" height="68" viewBox="0 0 44 68" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g stroke="hsl(210 15% 80%)" strokeWidth="1.5" strokeLinejoin="round">
          {/* 주먹(쥔 손) — 위쪽 */}
          <rect x="9" y="3" width="28" height="25" rx="11" fill="white" />
          {/* 엄지 — 오른쪽 곁 */}
          <ellipse cx="36" cy="20" rx="6" ry="8.5" fill="white" transform="rotate(32 36 20)" />
          {/* 검지 — 중앙에서 아래로 곧게 뻗어 가리킴 (가장 긴 요소 = 아래 지시) */}
          <rect x="15" y="16" width="14" height="50" rx="7" fill="white" />
        </g>
      </svg>
    </div>
  );
}
