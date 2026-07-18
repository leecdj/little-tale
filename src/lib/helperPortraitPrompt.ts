import type { CharacterWorldType } from "@/lib/bookTypes";

/**
 * [helper 세계관 2026-07-18] 조력자 초상에 주인공 세계관을 실어 보내기 위한 입력.
 * 실측 결함: family animal world(주인공=토끼)에서 helper "엄마"가 **사람으로** 렌더됐다.
 * 원인은 페이지가 아니라 **초상**이다 — 이 프롬프트가 세계관을 아예 몰랐다.
 * (BACKLOG "C3.5 world 이미지 앵커 미배선"의 구체적 발현.)
 */
export type HelperWorldContext = {
  /** 주인공 세계관. 'human'이면 사람형 조력자가 사람인 게 맞으므로 아무것도 걸지 않는다(회귀 0). */
  world?: CharacterWorldType;
  /** 주인공 종(한국어, 예: "토끼") — kin 분기에서 "주인공과 같은 X"로 박힌다. */
  heroSpeciesKo?: string;
  /**
   * 사람 형상을 전제한 조력자인지(팔레트 `humanForm`).
   * - "kin"  = 가족이라 **주인공과 같은 종**이어야 한다(토끼 주인공 → 토끼 엄마).
   * - "peer" = 가족이 아니라 종은 자유지만 **같은 세계의 존재**여야 한다(토끼 마을에 사람 선생님은 없다).
   * 없으면(동물 조력자 등) 세계관과 무관하게 그대로 그린다.
   */
  humanForm?: "kin" | "peer";
};

/**
 * 초상 프롬프트 본문 조립 — 순수 함수라 테스트로 계약을 고정한다.
 * ⚠️ 표정 중립 지시(eaba39e)는 어느 분기에서도 빠지면 안 된다.
 */
export function buildHelperPortraitDescription(
  helperName: string,
  helperTrait: string,
  w?: HelperWorldContext,
): string {
  // [표정 중립 2026-07-18] 초상은 **정체 참조**지 무드 참조가 아니다. 이름·trait에 감정이
  //   섞여 있으면(예: "속상한 친구") 초상이 그 표정으로 굳고, 참조가 붙는 전 페이지에서
  //   같은 얼굴이 나와 페이지별 표정 지시를 덮는다.
  //   파일럿 실측: helpee 이름이 중립("새 친구")인 A권은 표정이 정상 변화했고,
  //   감정을 품은 B권("속상한 친구")은 relieved/hopeful 페이지에서도 침울하게 고정됐다.
  const base = `동화 속 조력자 캐릭터: ${helperName} — ${helperTrait}. 주인공이 아닌 귀여운 동행 캐릭터로, 전신·정면·흰 배경. 표정은 감정이 드러나지 않는 편안한 중립 표정으로 그린다(이름이나 설명에 감정이 담겨 있어도 슬픔·울음·화남을 얼굴에 넣지 말 것) — 이 그림은 외형 참조용이며 표정은 페이지마다 따로 지정된다.`;
  // 사람형이 아니거나(동물 조력자) 주인공이 사람이면 현행 그대로 — 불필요한 지시를 얹지 않는다.
  if (!w?.humanForm || !w.world || w.world === "human" || w.world === "custom") return base;
  // kin은 종까지 따라가지만, 종을 모르면 **지어내지 않고** peer와 같은 수준으로 내려간다.
  const sameSpecies = w.humanForm === "kin" && w.heroSpeciesKo;
  const worldNote = sameSpecies
    ? `이 이야기의 주인공은 사람이 아니라 ${w.heroSpeciesKo}다. 이 조력자는 주인공의 가족이므로 **주인공과 같은 ${w.heroSpeciesKo}**로 그린다 — 사람으로 그리지 말 것(사람 얼굴·사람 손발 금지). 이름이 사람 호칭(엄마·아빠·할머니)이어도 종은 ${w.heroSpeciesKo}다. 다만 이름이 어른 호칭이면 아이가 아니라 **어른 체구**로 그린다(주인공 아이보다 크고, 어른스러운 옷차림).`
    : `이 이야기의 주인공은 사람이 아니다. 이 조력자도 사람으로 그리지 말 것(사람 얼굴·사람 손발 금지) — 이름이 사람 호칭이어도 그 세계에 어울리는 동물로 그린다.`;
  // ⚠️ 세계관 문장이 붙으면 모델이 "그 세계"를 장면으로 읽고 **동행 캐릭터를 하나 더 그린다**
  //   (실측: peer 초상에 요청 없던 파랑새가 어깨에 추가됨). 1인물 잠금을 항상 쌍으로 건다.
  //   base에 넣지 않는 이유 = 세계관 문장 없는 경로(helpee 등)의 문구를 바꾸지 않기 위해(회귀 0).
  const soloLock = `이 그림에 그려지는 캐릭터는 ${helperName} **단 하나뿐이다** — 다른 동물·새·아이·동행 캐릭터를 추가로 그리지 말 것.`;
  return `${base} ${worldNote} ${soloLock}`;
}
