/**
 * companionSceneSpec.ts — 이미지 장면 구조화(SceneSpec) 순수 조립기.
 * spec: docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md
 * beat(산문·검수용)와 병렬 방출 — 이미지 경로만 이걸 소비. import 0(순수 함수).
 */

// 단일 소스: 이 리터럴 배열에서 런타임 Set(검증용)과 유니온 타입(컴파일러 강제)을 둘 다 파생시킨다 —
// 새 ref/crowd 추가 시 여기 한 곳만 고치면 타입과 검증기가 함께 갱신된다(손복제 드리프트 방지).
const CAST_REF_VALUES = ["hero", "helper", "helpee"] as const;
export type SceneCastRef = (typeof CAST_REF_VALUES)[number];
/** isValidSceneCastMember의 ref 화이트리스트 — CAST_REF_VALUES에서 파생 */
export const SCENE_CAST_REFS: ReadonlySet<SceneCastRef> = new Set(CAST_REF_VALUES);

export type SceneCastMember = { ref: SceneCastRef; name: string; expression: string; action?: string };

const CROWD_VALUES = ["none", "distant-few"] as const;
export type SceneCrowd = (typeof CROWD_VALUES)[number];
/** isValidSceneSpec의 crowd 화이트리스트 — CROWD_VALUES에서 파생 */
export const SCENE_CROWDS: ReadonlySet<SceneCrowd> = new Set(CROWD_VALUES);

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
  /** [T7 결정론 컬럼] 배경 고정 디스크립션(EN) — 에피소드 저작 테이블(companionSceneColumns.ts)에서만 옴.
   *  없으면 현행 place-only 프롬프트(무회귀). */
  scenery?: string;
  /** [T7 결정론 컬럼] 소품 고정 디스크립션(EN) — "이름 — 공식 디자인" 줄 목록. 없으면 현행(무회귀). */
  props?: string[];
};

// ── wire-boundary 검증: generate-images/index.ts가 브라우저 제공 JSON(sceneSpec)을
//    이 프롬프트 파이프라인에 들여보내기 전에 형태를 강제하는 게이트. All-or-nothing:
//    하나라도 어기면 false → 호출측(index.ts의 safeSceneSpec)이 undefined로 폴백해
//    기존 산문 "SCENE FOR THIS PAGE" 경로를 탄다(현행 sceneSpec 미전달 요청과 동일 취급).
//    개별 cast 멤버를 고쳐서 통과시키지 않는다 — 부분 수리된 cast는 책의 실제 내용과
//    어긋나며, 이는 산문 폴백보다 더 나쁘다.
/** cast 멤버 하나가 SceneCastMember 형태를 만족하는지. name은 공백만으로는 유효하지 않다
 *  (trim 후 길이 검사 — "  " 같은 공백뿐인 이름이 프롬프트에 그대로 삽입되는 것을 막는다). */
export function isValidSceneCastMember(member: unknown): boolean {
  if (!member || typeof member !== "object") return false;
  const m = member as { ref?: unknown; name?: unknown; expression?: unknown; action?: unknown };
  return (
    typeof m.ref === "string" && SCENE_CAST_REFS.has(m.ref as SceneCastRef) &&
    typeof m.name === "string" && m.name.trim().length > 0 &&
    typeof m.expression === "string" &&
    (m.action === undefined || typeof m.action === "string")
  );
}

/** sceneSpec(브라우저 제공, unknown) 전체가 SceneSpec 형태를 만족하는지. */
export function isValidSceneSpec(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const s = input as {
    version?: unknown;
    cast?: unknown;
    action?: unknown;
    place?: unknown;
    crowd?: unknown;
    emotion?: unknown;
    scenery?: unknown;
    props?: unknown;
  };
  return (
    s.version === 1 &&
    Array.isArray(s.cast) && s.cast.length > 0 && s.cast.every(isValidSceneCastMember) &&
    typeof s.action === "string" &&
    (s.place === undefined || typeof s.place === "string") &&
    typeof s.crowd === "string" && SCENE_CROWDS.has(s.crowd as SceneCrowd) &&
    typeof s.emotion === "string" &&
    (s.scenery === undefined || typeof s.scenery === "string") &&
    // props: 빈 배열은 "없음"과 동치로 통과(조립기가 무시), 공백뿐인 멤버는 저작 오류 → 전체 기각(all-or-nothing 유지)
    (s.props === undefined ||
      (Array.isArray(s.props) && s.props.every((p) => typeof p === "string" && p.trim().length > 0)))
  );
}

// 순수 의성어(소리) — 그림에 그릴 대상이 없어 모델이 **글자로 써버린다**.
// 파일럿 실측(2026-07-18, friendship s0 40장): 글자 오염 3건이 전부 "끼익끼익"(그네 소리)에서 나왔다
//   — A권 p3 "Squeak" · A권 p4 "kii-eek, ki-eek" · B권 p18 "squeak~squeek".
// 같은 p3에 있던 "훌쩍훌쩍"(우는 소리)은 유출되지 않았다: 얼굴로 표현되는 소리는 글자가 되지 않고,
//   무생물(그네)에 붙은 소리만 글자가 된다. 그래서 의태어(반짝반짝·살금살금·폴짝폴짝 = 시각 정보)는
//   유지한다 — 지우면 그림이 되레 빈약해진다. 산문(storyText)은 이 함수를 타지 않으므로 낭독 호흡은 무영향.
const SOUND_WORDS = [
  "끼익끼익", "끼익", "삐걱삐걱", "삐걱", "멍멍", "야옹", "짹짹", "댕댕",
  "킁킁", "쿨쿨", "짝짝", "냠냠", "쨍그랑", "우당탕", "빵빵",
] as const;
const SOUND_WORD_RE = new RegExp(`(${SOUND_WORDS.join("|")})[!?~,.]*\\s*`, "g");

/** 인용부호(글자 오염원)·연출지시 괄호·메타라벨·의성어 제거. 내용은 유지. */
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
  // 의성어(글자 오염원) — 뒤따르는 문장부호까지 함께 제거
  s = s.replace(SOUND_WORD_RE, "");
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

// ── 주체 잠금(SUBJECT LOCK) — 주객전도 방지 ──
// 문제: SCENE ACTION은 산문이라 행위 주체가 문법으로만 표시된다. 주인공은 참조 초상이 붙어 가장
//   강하게 앵커링돼 있어, 모델이 남의 행동을 주인공에게 옮겨 그린다.
//   파일럿 실측(2026-07-18 A권 p11): beat는 "친구 발이 미끄러졌어"인데 **주인공이** 미끄러지는 그림.
// 해법: 그 페이지 사건의 주체가 주인공이 아닌 경우, 해당 cast 멤버에 명시 action을 실어
//   "이 사건은 이 인물에게 일어난다 + 주인공에게 옮기지 말 것"을 못 박는다(사전 명시 > 사후 재롤).
// 페이지 번호는 골든템플릿 v2 페이지맵 기준(p11 = 첫 위기 = helpee에게 사건 발생) — 내용이 아니라
//   **역할 구조**만 고정하므로 테마가 달라도 성립한다.
const SUBJECT_BY_PAGE: Partial<Record<number, SceneCastRef>> = { 11: "helpee" };
/** [곤경 표지 2026-08-02] previewTeaserScene도 같은 주체 잠금 문구를 쓴다 — 표지 곤경 장면에서
 *  조연의 울음·끼임이 주인공에게 옮겨 그려지는 것을 막는 근거가 본편과 동일하기 때문(export). */
export const SUBJECT_LOCK_NOTE =
  "the events in SCENE ACTION happen to THIS character (NOT to the main character)";

export function buildSceneSpecForPage(page: number, opts: {
  beat: string;
  emotion: string;
  background: string;
  heroName: string;
  helperName?: string;
  helpeeName?: string;
  /** goal별 등장 페이지 override(팔레트 helpee.pages) — 없으면 프리셋 */
  helpeePages?: number[];
  /** [uncast 2차] goal별 helpee 표정 override(팔레트 helpee.expressions) — 구출형 프리셋 곡선이
   *  안 맞는 서사용(위협자·서프라이즈형). 우선순위: override > 프리셋 > 페이지 무드. */
  helpeeExpressions?: Record<number, string>;
  /** [T7] 페이지 고정 배경·소품 컬럼(companionSceneColumns.ts) — 미저작 에피소드는 둘 다 undefined */
  scenery?: string;
  props?: string[];
}): SceneSpec {
  const cast: SceneCastMember[] = [{ ref: "hero", name: opts.heroName, expression: opts.emotion }];
  if (opts.helperName && HELPER_PAGES.has(page)) {
    cast.push({ ref: "helper", name: opts.helperName, expression: HELPER_EXPRESSION_BY_PAGE[page] ?? "cheerful" });
  }
  const helpeePages = opts.helpeePages?.length ? opts.helpeePages : HELPEE_PAGES_DEFAULT;
  if (opts.helpeeName && helpeePages.includes(page)) {
    cast.push({
      ref: "helpee",
      name: opts.helpeeName,
      expression: opts.helpeeExpressions?.[page] ?? HELPEE_EXPRESSION_BY_PAGE[page] ?? opts.emotion,
    });
  }
  // 주체 잠금 — 사건의 주체가 주인공이 아닌 페이지에서만, 그 멤버가 실제 cast에 있을 때만 단다.
  const subject = SUBJECT_BY_PAGE[page];
  if (subject && subject !== "hero") {
    const member = cast.find((c) => c.ref === subject);
    if (member) member.action = SUBJECT_LOCK_NOTE;
  }
  return {
    version: 1,
    cast,
    action: sceneSafe(opts.beat),
    place: opts.background,
    crowd: CROWD_BY_PAGE[page] ?? "none",
    emotion: opts.emotion,
    // 키 자체를 생략해 미저작 에피소드의 wire 페이로드를 현행과 동일하게 유지
    ...(opts.scenery ? { scenery: opts.scenery } : {}),
    ...(opts.props?.length ? { props: opts.props } : {}),
  };
}
