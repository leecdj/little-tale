/**
 * [생성 대기 화면] 요정 대기 문구 — 후보 세트. 순수 데이터(React 의존 0).
 *
 * ## 지금 문구가 약한 이유 (편집장 판정 2026-08-03)
 * 화면은 좋은데 말이 약하다. 셋 다 같은 뿌리다:
 *   ① **한 문장이 수십 초 고정** — 이미지 생성은 수십 초인데 화면의 말은 안 변한다.
 *      아이는 같은 문장을 서른 번 읽는다. 대기가 길수록 말이 죽는다.
 *   ② **공정 보고** — "쓰고 있어요 / 그리는 중이에요"는 서버가 하는 일의 설명이지
 *      아이가 볼 **장면**이 아니다. 로딩 스피너에 자막을 붙인 것과 같다.
 *   ③ **요정이 안 보인다** — 문장은 요정을 부르는데 화면엔 얼굴과 진행 바뿐이라
 *      말과 그림이 서로 다른 것을 가리킨다.
 *
 * ## 그래서 구조가 바뀐다
 * "더 센 한 문장"이 아니라 **흐르는 여러 문장**이다. 앵커 한 줄(누구의 책인가)은 고정,
 * 그 아래 줄이 몇 초마다 바뀌며 요정의 작업을 중계한다. 대기 길이가 콘텐츠가 된다.
 *
 * ## 규칙
 * - 이모지 0 (DESIGN.md §9) · 4~8세 어휘 · 아이 이름은 **앵커에만**(현행과 동일 노출량).
 * - 포그라운드(첫 장면)와 백그라운드(나머지)의 줄이 다르다 — 같은 말을 두 단계에 쓰면
 *   진행이 멈춘 것처럼 읽힌다.
 */

export type FairyCopySetId = "current" | "atelier" | "awaken" | "spell";

export type FairyCopySet = {
  id: FairyCopySetId;
  label: string;
  /** 이 세트가 노리는 것 — 랩에서 고를 때 보이는 한 줄 */
  note: string;
  /** 앵커 문장. `{who}` 자리에 아이 이름(없으면 "우리 아이")이 들어간다 */
  anchor: string;
  /** 첫 장면 생성 중 흐르는 줄들 */
  foreground: readonly string[];
  /** 나머지 장면 생성 중 흐르는 줄들 */
  background: readonly string[];
};

/** 줄이 바뀌는 간격 — 읽고 한 박자 쉴 시간. 짧으면 깜빡임이 되고 길면 다시 정지가 된다. */
export const FAIRY_LINE_MS = 2800;

export const FAIRY_COPY_SETS: readonly FairyCopySet[] = [
  {
    id: "current",
    label: "현행",
    note: "한 문장 고정 + 단계 설명 한 줄. 비교 기준선.",
    anchor: "요정이 {who}의 동화책을 쓰고 있어요…",
    foreground: ["첫 장면을 그리는 중이에요"],
    background: ["나머지 이야기도 이어서 만들고 있어요"],
  },
  {
    id: "atelier",
    label: "A · 요정의 작업실",
    note: "요정이 지금 무엇을 하는지 중계한다. 4~8세가 머릿속에 그릴 수 있는 동작만 쓴다.",
    anchor: "요정이 {who}의 동화책을 만들고 있어요",
    foreground: [
      "은빛 잉크를 펼치고 있어요",
      "첫 장면에 색을 입히는 중이에요",
      "구름을 조금 더 폭신하게",
      "주인공 눈에 빛을 넣고 있어요",
    ],
    background: [
      "다음 장면의 하늘을 칠하는 중이에요",
      "숲에 나무를 한 그루 더 심어요",
      "마지막 장을 금빛 실로 묶고 있어요",
      "표지에 이름을 새기는 중이에요",
    ],
  },
  {
    id: "awaken",
    label: "B · 이야기가 깨어난다",
    note: "요정이 만드는 게 아니라 이야기가 스스로 자란다. 시점을 뒤집어 기다림을 성장으로 만든다.",
    anchor: "{who}의 이야기가 깨어나고 있어요",
    foreground: [
      "글자들이 자리를 찾고 있어요",
      "색이 종이에 스며들어요",
      "주인공이 숨을 쉬기 시작했어요",
      "첫 장면에 바람이 불어와요",
    ],
    background: [
      "이야기가 다음 장으로 걸어가요",
      "숲이 페이지 안에서 자라나요",
      "노을이 마지막 장에 내려앉아요",
      "이야기가 표지를 찾고 있어요",
    ],
  },
  {
    id: "spell",
    label: "C · 마법 주문",
    note: "가장 화려하다. 의성어와 마법 동작을 쓴다 — 셋 중 문장이 가장 길어 4~5세엔 한 박자 길 수 있다.",
    anchor: "{who}만의 동화책이 태어나는 중",
    foreground: [
      "반짝— 첫 장이 열렸어요",
      "요정이 별가루를 한 줌 뿌려요",
      "숲이 페이지 안에서 자라나요",
      "주인공이 눈을 떴어요",
    ],
    background: [
      "장면들이 하나씩 불을 켜요",
      "바람이 페이지를 넘겨줘요",
      "금빛 실이 마지막 장을 묶어요",
      "표지에 별 하나가 앉았어요",
    ],
  },
];

export function fairyCopySet(id: FairyCopySetId): FairyCopySet {
  return FAIRY_COPY_SETS.find((s) => s.id === id) ?? FAIRY_COPY_SETS[0];
}

export function fairyAnchor(set: FairyCopySet, who: string): string {
  return set.anchor.replace("{who}", who);
}

/**
 * 흐르는 줄 — 경과 시간에서 결정론으로 고른다(난수 X).
 * 줄 수보다 오래 기다리면 처음으로 돌아간다: 순환이 멈추면 화면이 다시 정지로 읽힌다.
 */
export function fairyLineAt(lines: readonly string[], tick: number): string {
  if (lines.length === 0) return "";
  return lines[((tick % lines.length) + lines.length) % lines.length];
}
