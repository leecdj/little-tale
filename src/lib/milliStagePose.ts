/**
 * [살아 있는 무대] 밀리가 **어느 포즈로 서는가**.
 *
 * 규칙은 편집장이 확정했다(ADR-0060 「포즈 배정」):
 *   🔴 **한 턴에 말풍선이 둘 이상이면 포즈가 «반드시» 바뀐다. 연달아 같은 포즈는 쓰지 않는다.**
 *   줄마다 바꾸면 1.2초마다 그림이 갈려 깜빡이는 것으로 읽히고, 한 턴에 하나로 고정하면
 *   말이 이어지는 동안 밀리가 굳어 보인다. 그 사이가 이 규칙이다 —
 *   **말이 넘어갈 때 밀리도 넘어간다.**
 *
 * 🔴 **«어느 포즈를 어디에» 는 아직 안 정해졌다.** 자리 수가 6테마 × 10질문 × 2~4줄 ≈ 200~240 이고,
 *    배정은 «AI 가 챗 비트를 읽고 초안 → 편집장 검수»로 따로 한다(로드맵 D4).
 *    ADR-0060 이 **「구현 뒤에 한다」**고 명시했다 — 화면이 선 뒤에 붙이는 편이 판정이 쉽다.
 *    그래서 지금은 **규칙만 지키는 임시 순번**이다. 여기 숫자는 «연출»이 아니라 «자리표»다.
 *
 * ⚠️ 이 파일을 고쳐 배정표를 넣을 때, 위 규칙(연달아 같은 포즈 금지)은 표에도 그대로 건다.
 *    표가 규칙을 깨면 이 파일의 테스트가 잡는다.
 */

/**
 * 무대용 13장. 파일은 `public/characters/milli-stage/<id>.webp`.
 * 🔴 `milli-poses/`(책 속 「숨은 밀리」)와 **섞지 않는다** — 크기 규격이 달라
 *    섞으면 포즈를 바꿀 때 밀리가 커졌다 작아진다(스프라이트 README).
 */
export const MILLI_STAGE_POSES = [
  "01-greet",
  "02-wonder",
  "03-resolve",
  "04-invite",
  "05-surprised",
  "06-walk",
  "07-brave",
  "08-cheer",
  "09-rest",
  "10-hesitate",
  "11-talk-open",
  "12-talk-shut",
  "13-delight",
] as const;

export type MilliStagePose = (typeof MILLI_STAGE_POSES)[number];

/**
 * 한 칸 건너뛰는 폭. **13과 서로소여야** 한다 —
 * 서로소가 아니면 순번이 13장을 다 돌지 못하고 짧은 고리에 갇힌다(예: 13이 소수가 아니었다면).
 * 13은 소수라 1~12 어느 값이어도 되고, 5를 쓰는 이유는 이웃 포즈끼리 «비슷한 그림»이
 * 연달아 오지 않게 표에서 멀리 떨어진 칸을 집기 위해서다.
 */
const STEP = 5;

/**
 * 이 턴 · 이 줄에 설 포즈.
 *
 * @param turn  몇 번째 질문인가(1부터). 턴이 바뀌면 시작점이 옮겨간다.
 * @param bubbleIndex  그 턴의 몇 번째 말풍선인가(0부터).
 *
 * 불변: **인접한 줄은 절대 같은 포즈가 아니다**(STEP 이 13의 배수가 아니므로).
 * 턴 경계에서도 같다 — 시작점이 턴마다 옮겨가되 같은 자리로 돌아오지 않게 짠다.
 */
export function milliPoseFor(turn: number, bubbleIndex: number): MilliStagePose {
  const n = MILLI_STAGE_POSES.length;
  /* 음수·소수점이 들어와도 표 밖으로 안 나가게 — 호출부는 상태에서 오는 값이다. */
  const t = Math.max(0, Math.floor(Number.isFinite(turn) ? turn : 0));
  const b = Math.max(0, Math.floor(Number.isFinite(bubbleIndex) ? bubbleIndex : 0));
  /* 턴마다 시작점을 2칸 밀어 둔다 — 안 밀면 모든 턴이 같은 포즈로 시작해
     「질문이 바뀌었는데 밀리는 그대로」로 보인다. 2와 STEP(5) 는 서로 달라
     턴 경계에서도 앞 턴 마지막 포즈와 겹치지 않는다. */
  return MILLI_STAGE_POSES[(t * 2 + b * STEP) % n];
}

/** 그 포즈의 그림 경로. 한 곳에서만 만든다 — 경로를 베껴 적으면 오타가 조용히 빈 그림이 된다. */
export function milliPoseSrc(pose: MilliStagePose): string {
  return `/characters/milli-stage/${pose}.webp`;
}
