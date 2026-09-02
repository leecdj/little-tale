/**
 * objectShotArt.ts — **미리 구운 사물 샷을 고른다** (2026-09-02 · 편집장 「API 비용 아끼려면」).
 *
 * ## 왜 이 자리인가
 *
 * 사물 샷(10장 책의 p2·p8 중 `focus`가 저작된 쪽)에는 **아이 것이 하나도 없다** — 캐릭터도
 * 이름도 선택의 결과도 화면에 없다. 그래서 (테마·시드·분기·쪽·화풍)만 알면 그림이 정해지고,
 * 미리 구워 둔 것을 그대로 쓸 수 있다. 같은 책을 만든 두 아이는 이미 같은 무대·같은 소품·
 * 같은 본문을 보므로, 이 쪽을 얼려도 «내가 만든 책»에서 잃는 것이 없다.
 *
 * 🔴 **비용보다 품질이 앞선다.** 지금까지는 아이마다 그 자리에서 구웠고, 그래서 아이마다
 * 주사위를 던졌다 — 같은 프롬프트로도 어떤 롤은 여름 배경에 사진 같은 그림이 나온다(실측).
 * 미리 구우면 사람이 한 번 보고 확정한 것만 나간다. 힌트 카드·부록 그림이 이미 그 방식이다.
 *
 * ## 안전 — «없으면 지금처럼 굽는다»
 *
 * `OBJECT_SHOT_FILES`(생성물)에 **있는 것만** 바꾼다. 없으면 `null`을 돌려주고 호출부는
 * 현행 경로로 간다. 그래서 저작이 늘었는데 아직 안 구운 쪽, 파일이 지워진 쪽 어디서도
 * **404가 구조적으로 안 난다** — 최악이 «전과 같음»이다.
 */
import { CHARACTER_VISUAL_STYLE_VARIANTS } from "./bookTypes.ts";
import { OBJECT_SHOT_FILES } from "./objectShotManifest.ts";
import { FREE_PREVIEW_PAGES } from "./storyConstants.ts";

const AVAILABLE = new Set(OBJECT_SHOT_FILES);

/**
 * 화면이 아는 최소한의 장면 정보 — Edge가 실어 보낸 sceneSpec에서 온다.
 *
 * 🔴 **쪽 번호는 여기 없다.** `buildSceneSpecForPage`는 `page`를 반환값에 넣지 않는다 —
 *    쪽 번호는 언제나 sceneSpec의 **형제 필드**(`{ page, ..., sceneSpec }`)로 다닌다.
 *    처음에 이걸 확인하지 않고 「Edge가 처음부터 실어 보내던 값」이라고 적었다가
 *    **기능이 통째로 안 도는 상태**를 만들었다(검수 2026-09-02가 실행으로 잡았다).
 *    그래서 쪽은 **호출부가 따로 넘긴다** — 호출부는 언제나 알고 있다.
 */
export type ObjectShotKey = {
  shot?: string;
  theme?: string;
  seed?: number;
  branch?: number;
};

/**
 * 그 책의 `artStyle` 문자열 → 화풍 번호. 못 찾으면 `null`.
 *
 * 🔴 `indexOf`가 아니라 **접두 대조**다. 화풍 문자열은 여러 벌 저작돼 있고 뒤쪽 줄이
 * 개정되기도 하는데(실사고 2026-09-02: 크레용 판에 한 줄이 더 붙어 있었다), 그때 완전 일치를
 * 요구하면 **조용히 `null`이 되어 미리 구운 그림이 통째로 안 쓰인다** — 아무도 못 본다.
 * 첫 줄(「3D cute CGI character.」 등)이 그 화풍의 정체이므로 그것으로 가른다.
 */
export function styleIndexOf(artStyle: string | undefined): number | null {
  if (!artStyle) return null;
  const head = artStyle.split("\n")[0]?.trim();
  if (!head) return null;
  const i = CHARACTER_VISUAL_STYLE_VARIANTS.findIndex((v) => v.split("\n")[0]?.trim() === head);
  return i >= 0 ? i : null;
}

/**
 * 미리 구운 그림의 경로. 바꿀 수 없으면 `null`(호출부는 지금처럼 굽는다).
 *
 * 바꾸는 조건 넷이 **모두** 맞아야 한다 — 하나라도 모르면 안 바꾼다:
 *   ① 그 쪽이 사물 샷이다(`shot === "object"`)  ② 테마·시드·분기·쪽을 안다
 *   ③ 그 책의 화풍 번호를 안다                   ④ 그 파일이 실제로 구워져 있다
 *   ⑤ **무료 구간이다** — 유료 쪽은 결제 게이트를 지나야 한다(아래 주석)
 */
export function objectShotSrc(
  spec: ObjectShotKey | undefined,
  page: number | undefined,
  artStyle: string | undefined,
): string | null {
  if (!spec || spec.shot !== "object") return null;
  if (typeof page !== "number" || !Number.isInteger(page)) return null;
  /* 🔴 **유료 쪽은 바꾸지 않는다**(검수 2026-09-02). 미리 구운 그림은 `/assets/`에서 인증 없이
     받아진다 — 무료 구간(p1~p3)은 원래 그렇게 나가니 손해가 없지만, 유료 쪽까지 그러면
     `generate-images`가 지키던 결제 게이트(storyId + 소유권 + paid)를 **정적 자산이 우회한다.**
     조합이 적어 URL을 훑으면 유료 그림을 그대로 받을 수 있고, 이 리포는 정확히 그 종류의 사고
     (스토리 id가 범용 게이트 토큰이 된 건)를 겪은 적이 있다. 되돌리기도 어렵다 —
     한 번 나가면 이미 긁힌 것은 되돌릴 수 없다.
     ⇒ 유료 쪽(p8)의 그림은 **구워는 두되 쓰지 않는다.** 켜려면 편집장 결정이 먼저다. */
  if (page > FREE_PREVIEW_PAGES) return null;
  const { theme, seed, branch } = spec;
  if (typeof theme !== "string" || !theme) return null;
  if (typeof seed !== "number" || typeof branch !== "number") return null;
  if (branch !== 0 && branch !== 1) return null;
  const style = styleIndexOf(artStyle);
  if (style === null) return null;
  const stem = `${theme}-s${seed}${branch === 0 ? "A" : "B"}-p${page}-st${style}`;
  return AVAILABLE.has(stem) ? `/assets/object-shots/${stem}.webp` : null;
}
