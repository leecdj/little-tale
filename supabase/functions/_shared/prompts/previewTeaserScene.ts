/**
 * previewTeaserScene.ts — 티저(미리보기) **그림 지시서** 결정론 저작본. LLM 미사용.
 *
 * 배경: 티저 글(summaryStoryText)은 이미 결정론(previewTeaserProse)인데, 그림 지시서
 *   (sceneSpec/sceneDescription)만 gpt-4o가 만들고 있었다 — 책 1권당 유일하게 남은 텍스트 LLM 콜.
 *   T7(장면 고정 컬럼 48 에피소드)과 buildSceneSpecForPage가 갖춰지면서 이 마지막 조각도
 *   결정론으로 대체 가능해졌다(비용 실사 2026-07-30 진단 ②).
 *
 * 설계 — **신규 저작 0**:
 *   - beat = 저작된 **무대 도입 문장**(`teaserStageBeat`). 옛 티저 4문장 구조는 ①무대에서 노는
 *     주인공 ②"그때…" 곤경(대사) ③결심 ④유도 질문인데, 그림에 안전한 것은 ①뿐이었다:
 *     ②는 아직 초상이 없는 생물(요정·아기 토끼…)을 서술해 참조 없는 인물 창작을 부르고
 *     (previewSceneSpec의 hero-단독 게이트가 존재하는 바로 그 이유), ④는 독자에게 던지는
 *     질문이라 장면이 아니다. 후크는 카드의 글이 지고, 그림은 "무대에서 노는 내 주인공"을 준다.
 *     ⚠️ [짧은 티저 2026-08-05] 아이가 읽는 산문이 2문장으로 줄면서 ①문장은 화면에서 사라졌다.
 *     그래도 **그림은 그대로 둔다** — ①문장 24개가 `previewTeaserProse.STAGE_OPENINGS`에 원문
 *     그대로 남아 `teaserStageBeat()`로 들어온다. 여기서 산문을 잘라 쓰던 `firstSentence`를
 *     걷어낸 이유이자, 48조합 바이트 동일이 성립하는 지점이다.
 *   - scenery/props = T7 컬럼의 **p2(놀이)** — 첫 문장이 서술하는 바로 그 장면이고,
 *     책 p2와 같은 무대·소품 락을 공유해 티저와 본편이 시각적으로 이어진다.
 *   - cast = hero 단독(helper/helpee 이름 미전달) — p2는 HELPER_PAGES·HELPEE_PAGES 밖이라
 *     구조적으로도 hero 단독이며, normalizePreviewSceneSpec의 hero-단독 계약과 정합.
 *
 * [표지=목표 반영 2026-08-01] 위 설계엔 구멍이 있었다 — ①번 문장은 목표가 정해지기 **전**의
 * 장면이라, 아이가 Q3에서 무엇을 골랐든 그림이 같았다(실측: 목표 A/B 24쌍 전부 바이트 동일).
 * 그런데 이 그림은 곧 미리보기 책의 **표지**다. 그래서 `companionCoverArt.ts` 저작 테이블로
 * 목표를 그림에 싣는다 — beat는 ①로 그대로 두고(안전) **무엇이 더해지는지만** 목표가 정한다:
 *   - `prop`   → 목표 상징물을 props에 추가. cast는 hero 단독 유지 = 위 계약 그대로.
 *   - `helpee` → cast에 조연 추가. **`allowHelpee`가 true일 때만**(참조 초상 첨부가 전제).
 *     기본 false라 현재는 조연 목표도 hero 단독으로 나간다 — 아래 파라미터 주석 참조.
 *
 * 미저작 키·레거시(goalOptionId 없음)는 null → 호출부가 현행 LLM 폴백(무회귀).
 */
import { epGoalIdx, optionById } from "./companionPalette.ts";
import { deterministicTeaserProse, teaserStageBeat } from "./previewTeaserProse.ts";
import { sceneColumnsFor } from "./companionSceneColumns.ts";
import { pageWithRole } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { buildSceneSpecForPage, SUBJECT_LOCK_NOTE, type SceneSpec } from "./companionSceneSpec.ts";
import { coverArtFor } from "./companionCoverArt.ts";
import { coverCrisisFor, type CoverCrisisScene } from "./companionCoverCrisis.ts";
import { subNameTokens } from "./companionTemplates.ts";

/** 티저 그림 장면의 페이지 앵커 = 책의 **놀이 쪽**. 그 쪽 무드(joyful)를 함께 쓴다. */
/* 🔴 [10장 2026-09-01] 벌거벗은 2였다. 티저의 앵커는 «쪽 번호»가 아니라 «놀이 쪽»이다 —
   15장에선 놀이가 p2지만 **10장에선 p1**(역할표 `무대+놀이`)이라 그대로 두면 티저가
   엉뚱한 쪽의 무대를 집는다. 앵커 상수 파생화(슬라이스 8)와 같은 자리, 같은 처방. */
const TEASER_PAGE = pageWithRole(/놀이/, STORYBOOK_PAGE_COUNT);
const TEASER_EMOTION = "joyful";
/**
 * 표지에 조연이 설 때의 표정 — **명시하지 않으면 주인공과 같은 joyful로 폴백한다.**
 * `HELPEE_EXPRESSION_BY_PAGE`는 p3부터 저작돼 있어 표지 앵커(p2)엔 프리셋이 없기 때문이다.
 * 그런데 조연 목표는 거의 다 "도와주기·구출·웃게 하기"다 — 표지에서 그 조연이 이미 활짝
 * 웃고 있으면 "내가 도와주기로 한 아이"라는 서사가 죽는다.
 * `sad`가 아니라 `hopeful`인 이유: 표지는 4~8세가 가장 먼저 보는 그림이라 슬픔을 전면에
 * 놓지 않는다. "도움이 필요하지만 기대에 찬" 얼굴이 목표를 말하면서도 밝다.
 */
const TEASER_HELPEE_EXPRESSION = "hopeful";

const normSeed = (variationSeed: number): number => ((Math.trunc(variationSeed) % 4) + 4) % 4;

/** sceneSpec이 기각될 때를 대비한 산문 폴백(프런트 계약상 비면 티저 전체가 실패한다).
 *  ⚠️ helpeeName이 있으면 "주인공 단독" 문장을 쓰면 안 된다 — 폴백이 cast를 부정해버린다. */
function buildSceneDescription(
  heroName: string, scenery?: string, props?: string[], helpeeName?: string,
): string {
  const parts = [
    helpeeName
      ? `Exactly two characters: ${heroName} and ${helpeeName}, each matching their attached reference portrait — no other characters anywhere.`
      : `Exactly one protagonist: ${heroName}, matching the reference portrait — no other characters anywhere.`,
    scenery ? `Setting: ${scenery}.` : "",
    props?.length ? `Fixed props (same official design every time): ${props.join("; ")}.` : "",
    helpeeName
      ? `${heroName} is in this setting with ${helpeeName} close by, full-bleed 1:1 square storybook illustration,`
      : "The protagonist is playing happily in this setting, full-bleed 1:1 square storybook illustration,",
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
  /**
   * 조연을 표지에 세워도 되는가 = **참조 초상을 첨부할 수 있는가**. 기본 false.
   *
   * 왜 플래그인가: 참조 없이 조연을 그리면 텍스트 명세만 남는데, 실측(2026-08-01)에서
   * 그 경우 시그니처가 통째로 사라졌다(아기 토끼의 하늘색 스카프 소실). 표지는 본편 20p와
   * 같은 인물이어야 하므로 **참조 첨부 없이는 조연을 켜면 안 된다.**
   * 첨부에 필요한 조연 초상 선생성은 현재 Q8 이후에 시작되는데(PORTRAIT_PREFETCH_AFTER_QUESTION)
   * 표지는 Q4 직후에 만들어진다 — 그 타이밍을 앞당기는 배선이 서기 전까지 이 값은 false다.
   * false면 조연 목표도 현행대로 hero 단독으로 그려진다(무회귀).
   */
  allowHelpee?: boolean;
}): { sceneSpec: SceneSpec; sceneDescription: string; helpeeName?: string } | null {
  const { theme, variationSeed, goalOptionId, heroName, background, allowHelpee } = input;
  if (!goalOptionId) return null;

  // 글과 같은 소스를 쓴다 — 티저 산문이 미저작인 조합은 그림도 결정론화하지 않는다(짝 유지).
  const prose = deterministicTeaserProse({ theme, variationSeed, goalOptionId, heroName });
  if (!prose) return null;
  const beat = teaserStageBeat({ theme, variationSeed, heroName });
  if (!beat) return null;

  const seed = normSeed(variationSeed);
  const branch = epGoalIdx(theme, seed, goalOptionId);
  const cols = sceneColumnsFor(theme, seed, branch, STORYBOOK_PAGE_COUNT)?.[TEASER_PAGE];

  // [곤경 표지 2026-08-02] 표지 = 곤경/계기의 순간(편집장 확정). 저작이 있으면 이 경로가
  //   우선하고, 조연이 필요한데 초상이 없으면(allowHelpee=false) 아래 현행 놀이 경로로
  //   폴백한다 — "참조 없는 조연 금지" 금지선은 그대로다.
  const crisisScene = buildCrisisScene({
    crisis: coverCrisisFor(theme, seed, branch as 0 | 1),
    goalOptionId, heroName, background, allowHelpee,
    scenery: cols?.scenery, baseProps: cols?.props,
  });
  if (crisisScene) return crisisScene;

  // [표지=목표 반영 2026-08-01] 아이가 고른 목표를 그림에 싣는다. 두 경로는 배타다.
  //   prop  = 목표 상징물만 얹는다(hero 단독 유지 · 이미지 순증 0)
  //   helpee= 목표가 생물 그 자체 → 조연을 표지에 세운다. **참조 초상 첨부가 전제**다
  //           (텍스트 명세만으로는 시그니처가 사라진다 — 실측). helpeeName을 돌려주는 이유.
  //   미등재= 현행 그대로(hero 단독·무소품) — 무회귀.
  const cover = coverArtFor(goalOptionId);
  const goalOpt = optionById(goalOptionId) as { helpee?: { name?: string } } | undefined;
  const helpeeName = cover?.helpee && allowHelpee ? goalOpt?.helpee?.name : undefined;
  const props = cover?.prop ? [...(cols?.props ?? []), cover.prop] : cols?.props;

  const sceneSpec = buildSceneSpecForPage(TEASER_PAGE, {
    beat,
    emotion: TEASER_EMOTION,
    background,
    heroName,
    // helperName은 여전히 미전달 — 동료는 Q4에 정해지고 표지는 Q4 직후라 확정 전이다.
    ...(helpeeName
      ? {
          helpeeName,
          helpeePages: [TEASER_PAGE],
          helpeeExpressions: { [TEASER_PAGE]: TEASER_HELPEE_EXPRESSION },
        }
      : {}),
    scenery: cols?.scenery,
    props,
  });

  return {
    sceneSpec,
    sceneDescription: buildSceneDescription(heroName, cols?.scenery, props, helpeeName),
    ...(helpeeName ? { helpeeName } : {}),
  };
}

// ── [곤경 표지 2026-08-02] 곤경 장면 조립 ──

/** 곤경 장면의 sceneSpec 기각 대비 산문 폴백 — 저작된 EN 행동으로 같은 순간을 서술한다
 *  (현행 buildSceneDescription의 "playing happily"는 곤경 장면과 모순이라 재사용 불가). */
function buildCrisisSceneDescription(
  heroName: string, crisis: CoverCrisisScene, helpeeName: string | undefined,
  scenery: string | undefined, props: string[] | undefined,
): string {
  const helpeeAction = crisis.helpee ? `${helpeeName} ${crisis.helpee.action}.` : "";
  const parts = [
    helpeeName
      ? `Exactly two characters: ${heroName} and ${helpeeName}, each matching their attached reference portrait — no other characters anywhere.`
      : `Exactly one protagonist: ${heroName}, matching the reference portrait — no other characters anywhere.`,
    helpeeAction,
    `${heroName} ${crisis.heroAction}.`,
    scenery ? `Setting: ${scenery}.` : "",
    props?.length ? `Fixed props (same official design every time): ${props.join("; ")}.` : "",
    "Full-bleed 1:1 square storybook illustration, environmental background reaching all four edges, no text or letters anywhere.",
  ];
  return parts.filter(Boolean).join(" ");
}

/**
 * 곤경 장면 조립 — 못 쓰는 조건이면 null(호출부가 현행 놀이+coverArt 경로로 폴백):
 *   ① 미저작(crisis 없음) ② 조연 필요 + 초상 미확보(allowHelpee=false)
 *   ③ palette 조연인데 팔레트에 helpee 정의가 없음(저작-팔레트 불일치 = 안전측 폴백)
 */
function buildCrisisScene(input: {
  crisis: CoverCrisisScene | null;
  goalOptionId: string;
  heroName: string;
  background: string;
  allowHelpee?: boolean;
  scenery?: string;
  baseProps?: string[];
}): { sceneSpec: SceneSpec; sceneDescription: string; helpeeName?: string } | null {
  const { crisis, goalOptionId, heroName, background, allowHelpee, scenery, baseProps } = input;
  if (!crisis) return null;

  let helpeeName: string | undefined;
  if (crisis.helpee) {
    if (!allowHelpee) return null; // 초상 없이 조연 금지 — 현행 경로 폴백(무회귀)
    helpeeName = crisis.helpee.kind === "cover-only"
      ? crisis.helpee.name
      : (optionById(goalOptionId) as { helpee?: { name?: string } } | undefined)?.helpee?.name?.trim() || undefined;
    if (!helpeeName) return null; // ③ 저작-팔레트 불일치
  }

  const cast: SceneSpec["cast"] = [
    { ref: "hero", name: heroName, expression: crisis.heroExpression, action: crisis.heroAction },
  ];
  if (crisis.helpee && helpeeName) {
    cast.push({
      ref: "helpee",
      name: helpeeName,
      expression: crisis.helpee.expression,
      // 본편 p11과 같은 주체 잠금 — 조연의 울음·끼임이 주인공에게 옮겨 그려지는 것을 막는다.
      action: `${crisis.helpee.action} — ${SUBJECT_LOCK_NOTE}`,
    });
  }

  const cover = coverArtFor(goalOptionId);
  const props = [
    ...(baseProps ?? []),
    ...(crisis.useCoverProp && cover?.prop ? [cover.prop] : []),
    ...(crisis.extraProps ?? []),
  ];

  const sceneSpec: SceneSpec = {
    version: 1,
    cast,
    action: subNameTokens(crisis.action, "", heroName),
    place: background,
    crowd: "none",
    emotion: crisis.emotion,
    ...(scenery ? { scenery } : {}),
    ...(props.length ? { props } : {}),
  };

  return {
    sceneSpec,
    sceneDescription: buildCrisisSceneDescription(heroName, crisis, helpeeName, scenery, props),
    ...(helpeeName ? { helpeeName } : {}),
  };
}
