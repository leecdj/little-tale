/**
 * heroSafeArea — 장식 테두리가 있는 액자에서 **캐릭터가 테두리를 넘지 않게** 한다.
 *
 * 편집장 2026-10-02: 「캐릭터가 토끼처럼 긴 경우도 있잖아 그럴때도 안 짤리도록」.
 *
 * ## 왜 필요한가
 * `heroRectInFrame` 은 캐릭터를 **원판에 있던 자리 그대로** 놓는다(2026-08-31 결정). 그 자리는
 * 원판의 세로 약 **8%~92%** 다(2026-10-02 실측: 서 있는 토끼 6장, 가장 큰 것이 85% 높이).
 * 그런데 우표·엽서 액자는 가장자리에 톱니·금선 같은 **장식이 산다.** 장식이 안쪽 10% 를 쓰면
 * 긴 귀가 그 위로 올라타 「테두리를 뚫은 것」처럼 보인다 — 잘린 것은 아니지만 망가져 보인다.
 *
 * ## 무엇을 하고 무엇을 안 하나
 * - **줄이기만 한다.** 안전칸보다 작은 캐릭터는 **건드리지 않는다**(배율 1). 키우면 2026-08-31
 *   결정(「그냥 캐릭터 그 자체로 두자」)을 정면으로 어긴다 — 그 결정이 막은 것은 «늘리기»다.
 * - 줄일 때도 **가로세로 같은 비율**로 줄이고 안전칸 안에서 **가운데 아래**에 세운다.
 *   가운데에 두면 발이 뜬다 — 서 있는 그림이므로 바닥을 맞춘다.
 *
 * ## 🔴 잘림이 **구조적으로 불가능**해야 한다
 * 이 함수가 돌려준 사각형은 정의상 안전칸 안에 들어간다. 그래서 액자는 `overflow:hidden` 을
 * 유지해도 되고, 장식은 안전칸 **밖**에만 그리면 된다 — 둘이 겹칠 방법이 없다.
 */

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * 안전칸 — 액자가 「여기까지는 그림이 와도 된다」고 선언하는 사각형(0~1).
 * 장식(톱니·금선)은 이 **바깥**에만 그린다.
 */
export interface SafeArea {
  /** 네 변의 여백(0~1). 예: 0.08 = 각 변 8% */
  inset: number;
  /** 아래만 더 비우고 싶을 때(띠·캡션 자리). 없으면 `inset` 과 같다. */
  bottomInset?: number;
}

export function heroRectInSafeArea(rect: Rect, safe: SafeArea): Rect {
  const i = Math.min(0.45, Math.max(0, safe.inset));
  const b = Math.min(0.9, Math.max(0, safe.bottomInset ?? i));
  const areaLeft = i;
  const areaTop = i;
  const areaW = Math.max(0.01, 1 - i * 2);
  const areaH = Math.max(0.01, 1 - i - b);

  // 이미 들어가면 **손대지 않는다** — 1보다 큰 배율은 쓰지 않는다.
  const scale = Math.min(1, areaW / rect.width, areaH / rect.height);
  const width = rect.width * scale;
  const height = rect.height * scale;

  // 가로는 안전칸 가운데, 세로는 **바닥 맞춤**(서 있는 그림이라 발이 뜨면 안 된다).
  return {
    left: areaLeft + (areaW - width) / 2,
    top: areaTop + (areaH - height),
    width,
    height,
  };
}
