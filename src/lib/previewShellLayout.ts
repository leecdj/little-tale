/**
 * PreviewStory 최상위 셸의 레이아웃 클래스 (순수).
 *
 * ## 왜 함수로 빼는가 — 조용히 8일간 살아있던 회귀
 * 2026-07-11: 완성 섹션(내 책장·공유·서베이)이 모바일에도 렌더되기 시작했다
 *             (`hasPaidDigital || !isMobile`).
 * 2026-07-22: "모바일 읽기 화면을 뷰포트에 고정"으로 셸에 `h-[100dvh] overflow-hidden`.
 * → 두 변경은 서로를 몰랐고, **결제한 모바일 사용자는 완성 섹션에 손이 닿지 않게 됐다.**
 *   카드는 DOM에 렌더되는데 스크롤이 차단돼(390×844 실측: scrollHeight 1683 / clientHeight 736)
 *   유일한 출구가 히스토리 back이었다. 타입도, 테스트도, 화면도 아무 소리를 내지 않았다.
 *
 * 인라인 삼항으로 두면 같은 사고가 또 난다. 규칙을 함수로 세우고 테스트로 잠근다.
 *
 * ## 규칙
 * - 데스크탑: 평범한 문서 스크롤(`min-h-screen`).
 * - 모바일 · 미결제: **뷰포트 고정** — 읽기·전환 구간의 스크롤 0을 지킨다(2026-07-22 의도).
 * - 모바일 · 결제 후: **스크롤 허용** — 완성 섹션이 책 아래에 있고, 그게 유일한 도달 경로다.
 * - 모바일 · 크게 보기(`immersive`): **다시 뷰포트 고정** — 아래 항목 참조.
 *
 * ⚠️ "스크롤을 열면 주소창 여닫힘으로 책이 흔들린다"는 걱정은 여기 소관이 아니다 —
 *    이미 치수 레이어가 막는다(PreviewStory `measureMobile`은 높이 변화를 무시하고
 *    가로폭이 40px 이상 바뀔 때만 재계산). 실측으로도 높이만 바꿨을 때 책은 371x640 불변.
 *
 * ## `immersive` — 위 회귀와 **같은 모양인데 왜 허용하나** (편집장 확정 2026-08-15)
 * 크게 보기는 "책만 남는 화면"이다. 그래서 완성 섹션을 **렌더에서 빼고**(PreviewStory) 여기서
 * 스크롤을 잠근다 — 밀어도 빈 화면이 안 나오게 하려면 둘이 한 쌍이어야 한다.
 *
 * 🔴 2026-07-11 사고와 갈리는 지점은 **출구**다. 그때는 잠긴 화면에서 나가는 길이 히스토리 back
 *    하나였다(=없었다). 지금은 책 위에 떠 있는 알약의 **축소 버튼**이 상시 보이고, 그것을 누르면
 *    `controlsHidden=false` → 이 플래그가 내려가 완성 섹션과 스크롤이 함께 돌아온다.
 *    ⚠️ 그 버튼을 지우거나 조건부로 만들면 **그 순간 2026-07-11이 재현된다** — 잠금의 근거가
 *    "항상 보이는 출구"이기 때문이다. 아래 회귀 테스트가 이 한 쌍을 잠근다.
 */
export type PreviewShellInput = {
  isMobile: boolean;
  hasPaidDigital: boolean;
  /** 크게 보기(읽기 몰입) — 책만 남기고 완성 섹션을 렌더에서 뺀 상태. 모바일에서만 의미가 있다. */
  immersive?: boolean;
};

export function previewShellLayoutClass({ isMobile, hasPaidDigital, immersive }: PreviewShellInput): string {
  if (!isMobile) return "min-h-screen";
  // 크게 보기 = 아래에 아무것도 없다(완성 섹션 미렌더) → 잠가야 "밀면 빈 화면"이 안 생긴다.
  if (immersive) return "h-[100dvh] overflow-hidden";
  // 결제 후에는 뷰포트를 잠그지 않는다 — 잠그면 완성 섹션이 화면 밖에 갇힌다.
  return hasPaidDigital ? "min-h-[100dvh]" : "h-[100dvh] overflow-hidden";
}

/** 셸이 사용자 스크롤을 막고 있나 — 테스트·진단용 술어(클래스 문자열 파싱을 한 곳에 가둔다). */
export function shellBlocksScroll(cls: string): boolean {
  return cls.includes("overflow-hidden");
}
