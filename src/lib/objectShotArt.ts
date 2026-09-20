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
/**
 * **구판 첫 줄 → 화풍 번호.** 화풍 문자열을 다시 쓸 때(2026-09-16 재질 앵커 수정) 남긴 다리.
 *
 * 🔴 없으면 **이미 DB에 있는 책들이 조용히 미리 구운 그림을 잃는다.** 그 책들의
 *    `story_bible.visualAnchor.artStyle`은 구 문자열 그대로라 새 목록과 대조하면 `null`이 되고,
 *    그러면 아무 데서도 404가 안 나면서 사물 샷이 **아이마다 그 자리에서 구워진다**(주사위).
 *    이 파일 머리말이 경계하는 「아무도 못 보는 실패」가 정확히 그 모양이다.
 *
 * 크레용(2번)은 첫 줄을 그대로 뒀으므로 여기 없다 — 있으면 같은 값을 두 벌 들고 있게 된다.
 * 🔴 이 표는 **늘어나기만 한다.** 화풍 문장을 또 고치면 그때의 구 첫 줄을 여기 더한다.
 */
const LEGACY_STYLE_HEADS: Readonly<Record<string, number>> = {
  "3D cute CGI character.": 0,
  "2D anime chibi character.": 1,
};

export function styleIndexOf(artStyle: string | undefined): number | null {
  if (!artStyle) return null;
  const head = artStyle.split("\n")[0]?.trim();
  if (!head) return null;
  const i = CHARACTER_VISUAL_STYLE_VARIANTS.findIndex((v) => v.split("\n")[0]?.trim() === head);
  if (i >= 0) return i;
  const legacy = LEGACY_STYLE_HEADS[head];
  return typeof legacy === "number" ? legacy : null;
}

/**
 * 미리 구운 그림의 경로. 바꿀 수 없으면 `null`(호출부는 지금처럼 굽는다).
 *
 * 바꾸는 조건 넷이 **모두** 맞아야 한다 — 하나라도 모르면 안 바꾼다:
 *   ① 그 쪽이 사물 샷이다(`shot === "object"`)  ② 테마·시드·분기·쪽을 안다
 *   ③ 그 책의 화풍 번호를 안다                   ④ 그 파일이 실제로 구워져 있다
 *
 * 🔴 쪽으로 가르지 않는다(무료/유료) — 근거는 아래 본문 주석과 ADR-0051.
 */
export function objectShotSrc(
  spec: ObjectShotKey | undefined,
  page: number | undefined,
  artStyle: string | undefined,
): string | null {
  if (!spec || spec.shot !== "object") return null;
  if (typeof page !== "number" || !Number.isInteger(page)) return null;
  /**
   * 🔴 **쪽으로 가르지 않는다** — 편집장 판정 2026-09-02(ADR-0051).
   *
   * 한때 「무료 구간(p1~p3)만 바꾼다」로 두었다. 근거는 «미리 구운 그림은 `/assets/`에서 인증 없이
   * 받아지니 유료 쪽은 결제 게이트를 우회한다»였고, 그건 **지금 모델에서만** 성립한다.
   * ADR-0049가 켜지면 무료 미리보기 3장이 폐지돼 **책의 모든 쪽이 결제 뒤**가 되므로, 그 분기는
   * 그 날 뜻을 잃는다 — 그리고 화면에 안 나오는 갈래라 **눈으로도 안 걸린다.**
   *
   * 편집장 판정: **지금 유저가 0이고 유저는 켜는 날 온다.** 그러니 오늘의 모델에 맞춰 가르면
   * 낡을 코드를 미리 쓰는 것이다. ⇒ **모든 쪽에서 쓴다.**
   * 감수하는 것: URL을 훑으면 미리 구운 그림을 결제 없이 받을 수 있다. 새는 것은
   * **글자도 인물도 이야기도 없는 «사물 그림» 한 장**이고, 아이 캐릭터·이름·선택은 애초에 없다.
   * 견주는 것: 가르면 켜는 날 **모든 아이가 다시 주사위를 던진다**(같은 프롬프트로도 여름 배경·
   * 사진 같은 그림이 나온 편차를 실측했다). 근거·대안은 ADR-0051.
   */
  const { theme, seed, branch } = spec;
  if (typeof theme !== "string" || !theme) return null;
  if (typeof seed !== "number" || typeof branch !== "number") return null;
  if (branch !== 0 && branch !== 1) return null;
  const style = styleIndexOf(artStyle);
  if (style === null) return null;
  const stem = `${theme}-s${seed}${branch === 0 ? "A" : "B"}-p${page}-st${style}`;
  return AVAILABLE.has(stem) ? `/assets/object-shots/${stem}.webp` : null;
}
