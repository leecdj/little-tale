/**
 * previewTeaserScene.ts — 티저(미리보기) **그림 지시서** 결정론 저작본. LLM 미사용.
 *
 * 배경: 티저 글(summaryStoryText)은 이미 결정론(previewTeaserProse)인데, 그림 지시서
 *   (sceneSpec/sceneDescription)만 gpt-4o가 만들고 있었다 — 책 1권당 유일하게 남은 텍스트 LLM 콜.
 *   T7(장면 고정 컬럼 48 에피소드)과 buildSceneSpecForPage가 갖춰지면서 이 마지막 조각도
 *   결정론으로 대체 가능해졌다(비용 실사 2026-07-30 진단 ②).
 *
 * 설계 — **신규 저작 0**:
 *   - beat = 이미 저작된 티저 산문의 **첫 문장**. 티저 4문장 구조는 ①무대에서 노는 주인공
 *     ②"그때…" 곤경(대사) ③결심 ④유도 질문인데, 그림에 안전한 것은 ①뿐이다:
 *     ②는 아직 초상이 없는 생물(요정·아기 토끼…)을 서술해 참조 없는 인물 창작을 부르고
 *     (previewSceneSpec의 hero-단독 게이트가 존재하는 바로 그 이유), ④는 독자에게 던지는
 *     질문이라 장면이 아니다. 후크는 카드의 글이 지고, 그림은 "무대에서 노는 내 주인공"을 준다.
 *   - scenery/props = T7 컬럼의 **p2(놀이)** — 첫 문장이 서술하는 바로 그 장면이고,
 *     책 p2와 같은 무대·소품 락을 공유해 티저와 본편이 시각적으로 이어진다.
 *   - cast = hero 단독(helper/helpee 이름 미전달) — p2는 HELPER_PAGES·HELPEE_PAGES 밖이라
 *     구조적으로도 hero 단독이며, normalizePreviewSceneSpec의 hero-단독 계약과 정합.
 *
 * 미저작 키·레거시(goalOptionId 없음)는 null → 호출부가 현행 LLM 폴백(무회귀).
 */
import { epGoalIdx } from "./companionPalette.ts";
import { deterministicTeaserProse } from "./previewTeaserProse.ts";
import { sceneColumnsFor } from "./companionSceneColumns.ts";
import { buildSceneSpecForPage, type SceneSpec } from "./companionSceneSpec.ts";

/** 티저 그림 장면의 페이지 앵커 = 책 p2(놀이). EMOTIONS[1]과 같은 무드를 쓴다. */
const TEASER_PAGE = 2;
const TEASER_EMOTION = "joyful";

const normSeed = (variationSeed: number): number => ((Math.trunc(variationSeed) % 4) + 4) % 4;

/** 첫 문장만 — 종결 어미(…요./…다.) 기준. 못 자르면 전체를 쓰지 않고 null(안전측 폴백). */
function firstSentence(prose: string): string | null {
  const m = prose.match(/^[^.!?]*[.!?]/);
  const s = m?.[0]?.trim();
  return s && s.length >= 8 ? s : null;
}

/** sceneSpec이 기각될 때를 대비한 산문 폴백(프런트 계약상 비면 티저 전체가 실패한다). */
function buildSceneDescription(heroName: string, scenery?: string, props?: string[]): string {
  const parts = [
    `Exactly one protagonist: ${heroName}, matching the reference portrait — no other characters anywhere.`,
    scenery ? `Setting: ${scenery}.` : "",
    props?.length ? `Fixed props (same official design every time): ${props.join("; ")}.` : "",
    "The protagonist is playing happily in this setting, full-bleed 1:1 square storybook illustration,",
    "environmental background reaching all four edges, no text or letters anywhere.",
  ];
  return parts.filter(Boolean).join(" ");
}

/**
 * 결정론 티저 장면(sceneSpec + sceneDescription) or null(미저작 → 호출부 LLM 폴백).
 * @param goalOptionId Q3에서 아이가 고른 목표 카드 id — 없으면 레거시 세션이라 null.
 * @param background deriveGameState로 Q1 역파생된 무대(호출부가 이미 계산해 setting으로 응답).
 */
export function deterministicTeaserScene(input: {
  theme: string;
  variationSeed: number;
  goalOptionId: string | undefined;
  heroName: string;
  background: string;
}): { sceneSpec: SceneSpec; sceneDescription: string } | null {
  const { theme, variationSeed, goalOptionId, heroName, background } = input;
  if (!goalOptionId) return null;

  // 글과 같은 소스를 쓴다 — 티저 산문이 미저작인 조합은 그림도 결정론화하지 않는다(짝 유지).
  const prose = deterministicTeaserProse({ theme, variationSeed, goalOptionId, heroName });
  if (!prose) return null;
  const beat = firstSentence(prose);
  if (!beat) return null;

  const seed = normSeed(variationSeed);
  const branch = epGoalIdx(theme, seed, goalOptionId);
  const cols = sceneColumnsFor(theme, seed, branch)?.[TEASER_PAGE];

  const sceneSpec = buildSceneSpecForPage(TEASER_PAGE, {
    beat,
    emotion: TEASER_EMOTION,
    background,
    heroName,
    // helperName/helpeeName 미전달 = hero 단독 cast (hero-단독 게이트 계약)
    scenery: cols?.scenery,
    props: cols?.props,
  });

  return { sceneSpec, sceneDescription: buildSceneDescription(heroName, cols?.scenery, cols?.props) };
}
