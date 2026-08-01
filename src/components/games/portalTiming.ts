/**
 * [게임 여정] 포털(빛의 파문)의 시간·기하 — React·DOM 의존 0의 순수 모듈.
 *
 * ## 왜 별도 파일인가
 * `PORTAL_MS`가 `gameMusic`의 한 마디와 같다는 것이 이 연출 전체의 근거다(스펙 §2.3).
 * 그 등식을 테스트로 고정하려면 `node --test`가 import할 수 있어야 하는데,
 * `GameStage.tsx`는 `motion/react`를 끌고 와 테스트 러너에서 로드되지 않는다.
 *
 * ## 왜 4000ms인가 (감이 아니다)
 * `gameMusic`은 BPM 120이라 BAR = 2.0s. 포털이 마디의 정수배여야 파문이 화면 끝에
 * 닿는 순간이 게임 BGM 첫 마디 다운비트와 같은 시각이 된다. 1900ms는 마디에서
 * 100ms 어긋나고 2500ms·3000ms는 1.25·1.5마디라 첫 박이 도착과 안 맞는다 —
 * **마디 격자를 벗어나는 값은 쓰지 않는다.**
 *
 * 2000ms(1마디)에서 4000ms(2마디)로 넓힌 이유는 "더 천천히"가 아니다.
 * 늘어난 1마디는 **아이의 차례**다(§PORTAL_GATE_MS) — 문이 열리기를 기다리는 게 아니라
 * 아이가 문을 미는 구간이다. 길이만 늘리면 그냥 죽은 시간이 된다.
 * 게임은 책 한 권에 1회뿐이라(24슬롯 전부 `afterQuestion: 5`) 총 비용은 +2초다.
 */

/** 포털 총 길이 = gameMusic BAR(2.0s) × 2마디. 이 등식은 portalTiming.test.ts가 지킨다 */
export const PORTAL_MS = 4000;

/**
 * 뜸(anticipation) = 1마디(4박). 카드가 숨을 들이켜 사라지고, 그 자리에 빛이 고인 채
 * 아이의 손을 기다리는 구간 전체.
 * "급작스럽다"를 없애는 것은 총 길이가 아니라 이 예비동작이다(사용자 판정 2026-07-25).
 * 챗 BGM이 물러나는 구간이기도 하다 — 이 창 안에 0이 되어야 겹침이 사라진다.
 *
 * ⚠️ 아이가 탭하면 파문은 이 시각보다 **일찍** 시작한다(PORTAL_GATE_MS 이후).
 *    그래서 이 값은 "파문 시작 시각"이 아니라 **자동 경로의 상한**이다.
 */
export const PORTAL_POOL_MS = 2000;

/**
 * 파문(spread) = 1마디(4박) — **자동 경로 기준**.
 * 아이가 일찍 밀면 파문은 그만큼 길어진다(최대 3000ms = 6박). 도착 시각은 언제나 PORTAL_MS다.
 */
export const PORTAL_SPREAD_MS = PORTAL_MS - PORTAL_POOL_MS;

/**
 * **문이 아이의 손을 기다리기 시작하는 시각.**
 *
 * 카드가 완전히 사라진 뒤(CARD_EXIT_END_MS)여야 한다 — 카드가 남아 있는데 탭을 받으면
 * "카드를 또 눌렀다"로 읽힌다. 이 시각부터 PORTAL_POOL_MS까지가 대기 창이고,
 * 그 안에 탭이 없으면 자동으로 열린다(기다림을 벌하지 않는다 — ADR-0015).
 */
export const PORTAL_GATE_MS = 1000;

/**
 * 8분음표 격자(BPM 120에서 250ms). 아이의 탭은 이 격자로 올림된다 —
 * 손가락은 박자를 못 맞추지만 **문은 언제나 박자에 맞춰 열린다.**
 * 파문 길이가 이 격자의 정수배라 상행 음표가 딱 떨어진다(portalIntro).
 */
export const PORTAL_SNAP_MS = 250;

/**
 * 탭 시각(포털 시작 후 경과 ms) → 파문이 실제로 시작하는 시각.
 * 대기 창 [PORTAL_GATE_MS, PORTAL_POOL_MS]로 자르고 8분음표 격자로 **올림**한다.
 * 올림이라 아이의 탭보다 먼저 열리는 일은 없다(누르기 전에 열리면 인과가 뒤집힌다).
 */
export function snapSpreadStart(elapsedMs: number): number {
  const clamped = Math.min(PORTAL_POOL_MS, Math.max(PORTAL_GATE_MS, elapsedMs));
  return Math.min(PORTAL_POOL_MS, Math.ceil(clamped / PORTAL_SNAP_MS) * PORTAL_SNAP_MS);
}

/** reduced-motion 문턱 — 연출 없이 입력만 잠시 막는다(현행 유지) */
export const PORTAL_REDUCED_MS = 450;

/** 키프레임 times에 그대로 넣는 뜸 비율(0~1) */
export function poolFraction(): number {
  return PORTAL_POOL_MS / PORTAL_MS;
}

/**
 * 파문 기하 — **마스크 구멍**과 그 가장자리를 타는 **밝은 띠**.
 *
 * ⚠️ clip-path 3층 구성(구 RIPPLE_RADII)은 폐기됐다. clip-path는 요소를 원 **안에만**
 *    보이게 하지 구멍을 뚫지 않아서, 실제로는 게임이 처음부터 노출되고 빛이 그것을
 *    덮어가는 정반대 그림이 나왔다(2026-07-25 브라우저 확증).
 *    덮개에 마스크로 구멍을 내야 "원점에서 게임이 드러난다"가 된다.
 */
/**
 * 카드 퇴장 키프레임 시각(0~1, PORTAL_MS 기준).
 *
 * ## 왜 상수로 빼는가 — 겹침 사고 (사용자 판정 2026-07-26)
 * "게임 배경이랑 카드랑 겹쳐서 나오는 구간이 있더라. 카드가 깔끔하게 사라지고
 *  게임 세상이 보여야 하는데."
 *
 * 옛 값은 카드 opacity가 `[0, 0.175, 0.25, 0.53]`에서 1→1→1→0이었다. 즉 카드는
 * **500ms~1060ms**에 걸쳐 사라지는데, 구멍(hole)은 **500ms부터** 열린다.
 * 겹침 창 **560ms** 동안 드러난 게임 위에 반투명 카드가 얹혔다.
 *
 * ## 계약
 * **카드는 구멍이 열리기 전에 완전히 사라진다.** 즉 마지막 키프레임 ≤ poolFraction().
 * 파문의 서사(카드가 빛을 머금다 → 그 자리에서 세계가 열림)도 이쪽이 더 맞다 —
 * 카드가 빛으로 변해 사라진 **다음** 그 점에서 세상이 피어난다.
 * 모션 원칙 "exit faster than enter"와도 일치한다.
 *
 * ## 왜 poolFraction에 매달지 않는가 (4초 전환 2026-08-02)
 * 옛 times는 `[0,.5,.82,1] × poolFraction`이라 **뜸이 길어지면 카드도 같이 늘어졌다** —
 * 뜸이 2000ms가 되면 카드가 2초에 걸쳐 사라지고, 소멸과 구멍 열림이 **동시**가 되어
 * 여유가 0이 된다(옛 구성도 여유 0이었다: 둘 다 0.25).
 * 이제 카드는 **절대 시각**에 묶인다 — 박1에 숨을 들이켜고 박2에 사라진다.
 * 뜸이 얼마가 되든 카드는 1000ms에 끝나고, 구멍은 빨라야 1000ms(PORTAL_GATE_MS)에 열린다.
 *
 * ⚠️ 이 불변식은 `portalTiming.test.ts`가 지킨다. 값을 만질 때 테스트를 같이 본다.
 */

/**
 * **이야기 화면이 빛에 삼켜지는 구간 = 박1.**
 *
 * ## 왜 필요한가 (2026-08-02)
 * 이 연출은 도착의 흰 플래시를 없앴지만(ADR-0016 개정) **출발의 하드컷은 남아 있었다.**
 * 게임 오버레이가 `fixed inset-0 z-50` + 불투명 배경이라, 아이가 카드를 탭한 **그 프레임에**
 * 이야기 화면이 통째로 사라졌다 — 문턱을 넘는 연출이 정작 시작에서 화면을 잘라내고 있었다.
 *
 * 그래서 박1 동안 덮개가 **카드 자리에서 자라나** 이야기를 덮는다. 파문의 정확한 역방향이다:
 * 빛이 카드에서 번져 이야기를 삼키고 → 같은 점에서 다시 열려 놀이가 된다.
 * 마스크 기하는 파문과 같은 것을 쓴다(안팎만 뒤집는다) — 새 기법을 들이지 않는다.
 */
export const PORTAL_CLOSE_MS = 500;

/**
 * 카드가 숨을 들이켜는 구간의 끝 = 박1.
 * ⚠️ 삼킴과 같은 박이어야 한다 — 카드는 이야기가 덮이는 동안 **끝까지 보이는 유일한 것**이고,
 *    그래서 "이 카드가 문이 된다"가 읽힌다. 어긋나면 카드가 먼저 사라져 문의 주인이 없어진다.
 */
export const CARD_BREATH_MS = PORTAL_CLOSE_MS;
/** 카드가 완전히 사라지는 시각 = 박2의 끝. PORTAL_GATE_MS보다 앞서야 한다 */
export const CARD_EXIT_END_MS = 1000;

export const CARD_EXIT = {
  /** 키프레임 시각(0~1) — 마지막이 곧 "카드가 완전히 사라지는 순간" */
  times: [
    0,
    CARD_BREATH_MS,
    CARD_BREATH_MS + (CARD_EXIT_END_MS - CARD_BREATH_MS) * 0.5,
    CARD_EXIT_END_MS,
  ].map((ms) => ms / PORTAL_MS) as [number, number, number, number],
  /** 불투명도 — 뜸 동안 버티다 마지막 구간에 빠르게 빠진다 */
  opacity: [1, 1, 0.7, 0] as [number, number, number, number],
  /** 숨 들이켜기 → 살짝 오므라들며 빛으로 */
  scale: [1, 1.06, 1.03, 0.98] as [number, number, number, number],
};

export const RIPPLE = {
  /**
   * 마스크 구멍 반지름 [시작%, 끝%].
   *
   * ⚠️ radial-gradient에서 **100%가 곧 원점→가장 먼 모서리**다(기본 farthest-corner).
   *    즉 구멍이 100%에 닿으면 이미 전체가 드러난 상태다 — 그 위로 더 키우면
   *    화면 밖 이동이라 아무도 못 본다. 예전 값 155는 파문을 포털의 58% 지점에서
   *    끝내버려, 그림은 1.16초에 도착하고 음악은 2.0초에 오는 842ms 구멍을 만들었다
   *    (2026-07-25 실측). 끝값은 100을 살짝만 넘긴다 — feather가 걷힐 여유.
   * 시작은 -feather: 그래야 t=0에 덮개가 **완전히** 불투명하다(0이면 원점에 구멍이 남는다).
   */
  hole: [-5, 106] as [number, number],
  /** 구멍 가장자리 페더(%p) — 딱딱한 경계를 없앤다 */
  feather: 5,
  /** 밝은 띠의 구멍 반지름 대비 오프셋(%p). inner<peak<outer<fade */
  ring: { inner: -2, peak: 4, outer: 16, fade: 24 },
};
