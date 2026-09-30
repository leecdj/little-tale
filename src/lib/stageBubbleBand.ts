/**
 * [살아 있는 무대] 말풍선 띠의 **나이 규칙** — ADR-0060 「움직임의 계약」.
 *
 * 계약: 새 줄이 아래에 서고, 지난 줄은 **위로 작아지며** 남는다(scale .9 → .81 → .74).
 * 왼쪽 끝은 항상 같은 자리다(`transform-origin: 0 50%`) — 가운데를 기준으로 줄이면
 * 줄마다 왼쪽 여백이 달라져 «흔들리는 것»으로 읽힌다.
 *
 * 🔴 순수 함수로 뺀 이유: 같은 개편에서 «화면 컴포넌트 안에 박힌 판정»이 두 번 검수 FAIL을
 *    냈다(조각 착지 좌표 · Q9 조기 피날레). typecheck 와 기존 테스트는 둘 다 초록이었다.
 *    판정을 함수로 빼면 단위 테스트가 그 판정 자체를 잡는다.
 */

/**
 * 띠에 살아 있는 줄 수의 상한. 넘치면 **가장 오래된 줄이 위로 사라진다** —
 * 안 그러면 말풍선이 위로 무한히 자라 보드를 덮는다(ADR-0060).
 * 폰이 데스크톱보다 적은 이유는 높이가 아니라 **띠의 높이**다(폰 844 안에서 보드·밀리·카드가 같이 산다).
 */
export const BAND_MAX_PHONE = 3;
export const BAND_MAX_DESKTOP = 4;

export interface BandLine<T> {
  item: T;
  /** 0 = 방금 나온 줄(가장 아래·가장 큼). 커질수록 위로 작아진다. */
  age: number;
  /** 🔴 데스크톱에만 사는 줄 — 폰 상한을 넘겼다. DOM 에는 두고 CSS 로 감춘다. */
  desktopOnly: boolean;
}

/**
 * 버블 배열(오래된 것 → 새것)을 띠의 줄들로. 꼬리 `BAND_MAX_DESKTOP` 개만 살린다.
 *
 * ⚠️ 꼬리를 자르는 것은 **화면**뿐이다 — 낭독·시퀀서는 `sayBubbles` 전체로 돈다.
 *    여기서 자른 것이 소리에 영향을 주면 아이가 못 들은 말이 생긴다.
 */
export function bandLines<T>(bubbles: readonly T[]): BandLine<T>[] {
  const tail = bubbles.slice(-BAND_MAX_DESKTOP);
  return tail.map((item, i) => {
    const age = tail.length - 1 - i;
    return { item, age, desktopOnly: age >= BAND_MAX_PHONE };
  });
}

/**
 * 첨자 = 나이. 0·1·2 는 **편집장이 고른 시안의 값 그대로**다
 * (`.ln[data-age="1"] {opacity:.68; scale(.9)}` · `[data-age="2"] {opacity:.42; scale(.81)}`).
 *
 * ⚠️ 나이 3 (`0.74` / `0.26`) 은 **시안에 없다.** 시안은 폰(3줄) 기준이고 데스크톱 4줄은
 *    ADR-0060 표에만 있다. 그래서 앞 세 단계의 등비를 한 칸 연장해 내가 채운 값이다 —
 *    편집장이 고른 값이 아니므로 **이 한 줄만은 판정 대상**이다. 나머지는 손대지 않는다.
 */
const AGE_SCALE = [1, 0.9, 0.81, 0.74] as const;
const AGE_OPACITY = [1, 0.68, 0.42, 0.26] as const;

/**
 * 그 나이의 줄이 받는 변형. 상한을 넘는 나이는 마지막 값으로 고정한다(끝없이 작아지지 않는다).
 * 🔴 `transformOrigin` 을 빼면 줄이 가운데를 기준으로 줄어 **왼쪽 끝이 매 줄 달라진다.**
 */
export function bandLineStyle(age: number): {
  transform: string;
  opacity: number;
  transformOrigin: string;
} {
  const i = Math.min(Math.max(age, 0), AGE_SCALE.length - 1);
  return {
    transform: `scale(${AGE_SCALE[i]})`,
    opacity: AGE_OPACITY[i],
    transformOrigin: "0 50%",
  };
}
