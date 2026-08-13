/**
 * [게임 문턱 · 시안] 포털 진입 연출 후보 — 이름과 설명만 갖는 순수 모듈(React·DOM 의존 0).
 *
 * ## 왜 목업이 아니라 제품 안에 두나
 * 전환 연출은 정지 이미지로 판정할 수 없다 — 실제 카드 그림·실제 게임·실제 소리가
 * 같이 굴러야 "예쁜가"가 나온다(`/play`·`/game-demo`가 같은 이유로 존재한다).
 * 그래서 다섯 시안을 **진짜 포털 위에 얹히는 레이어**로 만들고, `/lab`에서 갈아 끼운다.
 *
 * ## 계약
 * - `current`는 **아무것도 렌더하지 않는다.** 지금 라이브 경로가 한 픽셀도 안 바뀐다는 뜻이고,
 *   그것이 이 구조의 존재 이유다(런칭 전 실험이 제품 경로를 건드리면 안 된다).
 * - 나머지 넷도 **덧대기만 한다** — 파문·마스크·타이밍(PORTAL_MS 4초 2마디)에 손대지 않는다.
 *   포털이 게임 음악 다운비트와 맞물린 계약이라(`portalTiming.test.ts`) 길이는 불변이다.
 * - 시안이 채우는 곳은 **뜸 2초**다. 그 구간이 저역 페달뿐이라 소리로도 그림으로도 비어 있었다.
 */

export const PORTAL_VARIANTS = [
  "current",
  "window",
  "hero",
  "broken",
  "key",
  "paper",
] as const;

export type PortalVariant = (typeof PORTAL_VARIANTS)[number];

export type PortalVariantInfo = {
  id: PortalVariant;
  /** 랩에서 고르는 이름 */
  label: string;
  /** 한 줄 — 무엇이 보이는가 */
  what: string;
  /** 이 시안이 노리는 것 */
  why: string;
};

export const PORTAL_VARIANT_INFO: Record<PortalVariant, PortalVariantInfo> = {
  current: {
    id: "current",
    label: "구 연출 (빛)",
    what: "빛이 고이고 파문이 퍼진다. 뜸 2초는 저역 페달뿐이라 대부분의 기기에서 무음·정지로 읽혔다.",
    why: "2026-08-04 이전의 기본값. 되돌릴 곳이 필요해 남긴다 — GameStage의 portalVariant 기본값 한 줄이면 복귀한다.",
  },
  window: {
    id: "window",
    label: "① 카드가 창문이 된다",
    what: "탭한 카드 자리에 빛나는 창틀이 생기고, 그 틀이 화면 밖으로 열린다.",
    why: "아이가 고른 그림이 곧 들어갈 세계라는 인과를 눈으로 증명한다. 지금은 카드가 그냥 사라진다.",
  },
  hero: {
    id: "hero",
    label: "② 주인공이 먼저 들어간다",
    what: "아이가 만든 캐릭터가 실루엣으로 두 걸음 걸어가 빛 속으로 사라진다.",
    why: "게임이 딴 데가 아니라 이야기의 다음 장면이 된다. 아이가 자기 얼굴을 한 번 더 본다.",
  },
  broken: {
    id: "broken",
    label: "③ 세계가 잘못돼 있다",
    what: "드러나는 세계가 어둡고 채도 없는 상태로 먼저 보이고, 파문이 지나며 색이 돌아온다.",
    why: "셸 침묵(말은 챗이)을 지키면서 '왜 놀아야 하는지'를 준다 — 글이 아니라 상태로.",
  },
  key: {
    id: "key",
    label: "④ 조각이 열쇠가 된다",
    what: "이야기 조각이 위에서 날아와 포털 중심에 박히고, 그 자리에서 문이 열린다.",
    why: "책이 태어나는 장면과 같은 보석·같은 수렴 문법. 게임이 이야기를 여는 열쇠가 된다.",
  },
  paper: {
    id: "paper",
    label: "⑤ 종이가 접힌다 [확정 · 현재 기본]",
    what: "종이 한 장이 넘어와 화면을 덮고, 문이 열리는 순간 반대로 넘어가며 세계가 남는다. 빛 띠·고인 빛·불티는 이 판에서 꺼진다 — 소리도 저역 페달 대신 종이 결·접힘·펼침이 뜸 2초를 채운다.",
    why: "'마법 빛'은 아이 앱의 공용 관습이다. 종이는 이 제품만의 물성이고 미리보기 책과 이어진다 — 게임이 책 속의 한 장면이 된다. 편집장 확정 2026-08-04.",
  },
};

/**
 * 제품 기본 문턱 연출 — **되돌리기는 이 한 줄**이다(편집장 확정 2026-08-04: 종이).
 * `GameStage`의 기본 prop과 `/lab`의 기본 선택이 모두 이 값을 읽는다 — 두 곳이 갈리면
 * "랩에서 본 것 ≠ 아이가 볼 것"이 된다.
 */
export const DEFAULT_PORTAL_VARIANT: PortalVariant = "paper";

export function isPortalVariant(v: string | null | undefined): v is PortalVariant {
  return !!v && (PORTAL_VARIANTS as readonly string[]).includes(v);
}

/**
 * **넘어가는 종이의 색 — 게임 진입에서 아이가 보는 가장 큰 면.**
 *
 * ## 왜 여기로 뺐나 (편집장 2026-08-13: "그거 색이 조절이 안 되네")
 * 이 색은 `PortalVariantFx.tsx` 안에 **하드코딩된 hsl 리터럴**이었다. 그래서
 * `--background`·`--peach` 같은 토큰을 아무리 바꿔도 **이 판만 안 움직였다** —
 * 편집장이 "여전히 밝은데"를 세 번 말하는 동안 나는 계속 다른 레이어를 고치고 있었다.
 * 원인은 취향 차이가 아니라 **이 색이 어떤 토큰도 안 읽는다**는 사실이었다.
 *
 * 이제 **이 상수 한 줄이 그 색이다.** 바꾸고 싶으면 여기만 고친다.
 *
 * ## 색 선택 (편집장 3회 판정: "너무 연해" / "진한 주황으로" / "일관성")
 * 가장자리 `--peach`(18 85% 72%) → 가운데 `--primary`(12 80% 62%, 브랜드 코랄) → 다시 peach.
 * 118°(왼쪽 아래 → 오른쪽 위) 대각선이라 종이가 넘어가는 방향과 결이 같다.
 * 무대 바닥도 `--peach`라, 종이가 넘어간 뒤 드러나는 면과 **온도가 이어진다**.
 *
 * ## 농도 — `PAPER_TINT`(편집장 2026-08-13: "색 바꾼 거는 조금만 더 연하게, 20%만")
 * 코랄·peach에 종이색(`--paper`)을 **20% 섞는다.** 알파를 낮추는 방식은 안 쓴다 —
 * 이 판 뒤가 이미 peach(무대 바닥)라 알파를 내려도 peach와 섞일 뿐 **거의 안 연해진다**
 * (0.92→0.74로 내려도 G값이 8밖에 안 움직인다. 실측 계산 2026-08-13).
 * 흰 종이색을 섞어야 실제로 연해진다.
 *
 * **연하게/진하게는 이 숫자 하나다** — 올리면 연해지고, 0이면 원래 코랄이다.
 * `color-mix` 선례: `AppendixDemo`·`AppendixStage`(조각 색 혼합).
 *
 * ⚠️ **토큰만 쓴다**(DESIGN.md — 하드코딩 hex/hsl 금지). 이 계약은
 *    `portalPaperTokens.test.ts`가 지킨다 — 다시 리터럴로 돌아가면 조절 불가 상태가 재발한다.
 */
export const PAPER_TINT = "20%";

/** 종이색을 `PAPER_TINT`만큼 섞어 연하게 — 두 정지점에 같은 규칙을 적용한다 */
const softened = (token: string) => `color-mix(in srgb, hsl(var(--paper)) ${PAPER_TINT}, hsl(var(${token})))`;

export const PORTAL_PAPER_GRADIENT = `linear-gradient(118deg, ${softened("--peach")}, ${softened("--primary")} 55%, ${softened("--peach")})`;
