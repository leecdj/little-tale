/**
 * companionSceneSpec.ts — 이미지 장면 구조화(SceneSpec) 순수 조립기.
 * spec: docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md
 * beat(산문·검수용)와 병렬 방출 — 이미지 경로만 이걸 소비. import 0(순수 함수).
 */

export type SceneCastRef = "hero" | "helper" | "helpee";
export type SceneCastMember = { ref: SceneCastRef; name: string; expression: string; action?: string };
export type SceneCrowd = "none" | "distant-few";
export type SceneSpec = {
  version: 1;
  /** 등장인물 단일 소스 — 여기 없으면 그리지 않는다 */
  cast: SceneCastMember[];
  /** 장면 서술 — 인용부·연출지시 괄호·메타라벨 제거본 */
  action: string;
  place?: string;
  crowd: SceneCrowd;
  /** 페이지 무드 = companionBook EMOTIONS[i] */
  emotion: string;
};

/** 인용부호(글자 오염원)·연출지시 괄호·메타라벨 제거. 내용은 유지. */
export function sceneSafe(text: string): string {
  let s = text ?? "";
  // 연출지시 괄호 — 안쪽부터 반복 제거해 중첩을 해소한 뒤, 닫히지 않은 괄호는 끝까지 제거.
  // (반드시 위기라벨 제거보다 먼저: 괄호 안에 !?. 가 섞여 있으면 아래 문장경계 매칭이 오작동한다)
  let prev: string;
  do {
    prev = s;
    s = s.replace(/\([^()]*\)/g, "");
  } while (s !== prev);
  s = s.replace(/\([^)]*$/g, "");
  // 위기 메타라벨 — 문장 경계까지만 제거(라벨 뒤 서사는 보존)
  s = s.replace(/(첫|두) 번째\s*위기:[^.!?]*[.!?]?/g, "");
  // 인용부호(글자 오염원) — 스트레이트 " 및 커브드 “ ” „ ‟ 전부
  s = s.replace(/["“”„‟]/g, "");
  return s.replace(/\s+/g, " ").trim();
}

// ── v2 20p 캐스트 프리셋 (스펙 §설계2 — helpee 열은 PR#234 실등장 대조표와 일치) ──
const HELPER_PAGES = new Set([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
const HELPEE_PAGES_DEFAULT = [3, 4, 5, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20];
const CROWD_BY_PAGE: Partial<Record<number, SceneCrowd>> = { 17: "distant-few" };

// 역할별 표정 규칙 (hero는 EMOTIONS[i] 그대로)
const HELPEE_EXPRESSION_BY_PAGE: Record<number, string> = {
  3: "sad", 4: "sad", 5: "hopeful", 10: "worried", 11: "scared", 12: "scared",
  13: "relieved", 14: "hopeful", 15: "determined", 16: "joyful", 17: "joyful",
  18: "joyful", 20: "peaceful",
};
const HELPER_EXPRESSION_BY_PAGE: Record<number, string> = { 11: "surprised", 12: "worried", 13: "determined" };

export function buildSceneSpecForPage(page: number, opts: {
  beat: string;
  emotion: string;
  background: string;
  heroName: string;
  helperName?: string;
  helpeeName?: string;
  /** goal별 등장 페이지 override(팔레트 helpee.pages) — 없으면 프리셋 */
  helpeePages?: number[];
}): SceneSpec {
  const cast: SceneCastMember[] = [{ ref: "hero", name: opts.heroName, expression: opts.emotion }];
  if (opts.helperName && HELPER_PAGES.has(page)) {
    cast.push({ ref: "helper", name: opts.helperName, expression: HELPER_EXPRESSION_BY_PAGE[page] ?? "cheerful" });
  }
  const helpeePages = opts.helpeePages?.length ? opts.helpeePages : HELPEE_PAGES_DEFAULT;
  if (opts.helpeeName && helpeePages.includes(page)) {
    cast.push({ ref: "helpee", name: opts.helpeeName, expression: HELPEE_EXPRESSION_BY_PAGE[page] ?? opts.emotion });
  }
  return {
    version: 1,
    cast,
    action: sceneSafe(opts.beat),
    place: opts.background,
    crowd: CROWD_BY_PAGE[page] ?? "none",
    emotion: opts.emotion,
  };
}
