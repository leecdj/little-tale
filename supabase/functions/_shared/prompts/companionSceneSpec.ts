/**
 * companionSceneSpec.ts — 이미지 장면 구조화(SceneSpec) 순수 조립기.
 * spec: docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md
 * beat(산문·검수용)와 병렬 방출 — 이미지 경로만 이걸 소비.
 *
 * ⚠️ **«import 0»이 더 이상 참이 아니다**(10장 전환 Phase 2 · ADR-0047). 아크 앵커 두 자리
 *    (`ANGLE_BY_ROLE`·`SUBJECT_BY_ROLE`)가 쪽 «번호»를 박고 있어 장수 전환에서 조용히 사라졌는데,
 *    그걸 막으려면 앵커를 알아야 한다. 새로 들인 둘은 **순수 leaf 모듈**이다 —
 *    `storyPageCount`(상수 하나) · `storyStructure`(앵커표 + 순수 함수, I/O 없음).
 *    함수들은 여전히 순수하다. 무거운 것·부작용 있는 것은 앞으로도 들이지 않는다.
 */
import { arcRoleOfPage, type ArcRole } from "../pipeline/storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

// 단일 소스: 이 리터럴 배열에서 런타임 Set(검증용)과 유니온 타입(컴파일러 강제)을 둘 다 파생시킨다 —
// 새 ref/crowd 추가 시 여기 한 곳만 고치면 타입과 검증기가 함께 갱신된다(손복제 드리프트 방지).
const CAST_REF_VALUES = ["hero", "helper", "helpee"] as const;
export type SceneCastRef = (typeof CAST_REF_VALUES)[number];
/** isValidSceneCastMember의 ref 화이트리스트 — CAST_REF_VALUES에서 파생 */
export const SCENE_CAST_REFS: ReadonlySet<SceneCastRef> = new Set(CAST_REF_VALUES);

export type SceneCastMember = { ref: SceneCastRef; name: string; expression: string; action?: string };

/** [R3] 산문이 부르는 조역 — 참조 초상이 없어 캐스트와 다른 칸에 선다. `look`은 EN 외형 한 줄. */
export type SceneExtra = { name: string; look: string; action?: string };

/**
 * [S3 2026-08-04] 카메라. 그림책이 실제로 쓰는 만큼만 둔다 — 늘리면 저작이 흔들리고 모델이 헷갈린다.
 * 설계: docs/superpowers/specs/2026-08-04-image-shot-system-design.md
 */
const SHOT_VALUES = ["establishing", "full", "medium", "close", "high", "low", "object"] as const;
export type SceneShot = (typeof SHOT_VALUES)[number];
export const SCENE_SHOTS: ReadonlySet<SceneShot> = new Set(SHOT_VALUES);

/** 인물이 없는 샷 — cast 0이 **정상**인 유일한 경우. */
export const OBJECT_SHOT: SceneShot = "object";

/**
 * [R4 2026-08-22] 각도는 거리와 **다른 축**이다. 전에는 `shot: "low"` 처럼 한 값에 섞여 있어
 * «위기를 아래에서 올려다본다»를 고르는 순간 거리를 못 정했다(그래서 위기 쪽만 거리 지시가 없었다).
 * 갈라 두면 «클로즈업을 위에서 내려다본다» 같은 조합이 생긴다 — 그림책이 관점을 만드는 방식이다.
 */
const ANGLE_VALUES = ["high", "low"] as const;
export type SceneAngle = (typeof ANGLE_VALUES)[number];
export const SCENE_ANGLES: ReadonlySet<SceneAngle> = new Set(ANGLE_VALUES);

// [W1 2026-08-05] "nearby-group" 추가 — 산문이 부른 사람들이 **장면에 참여**하는 쪽이 있다.
//   우정 s2 p11 "아이들이 이름을 크게 불러 줬지요"는 멀리 흐릿해선 안 된다.
//   distant-few(먼 배경)와 다르다: 가까이 있고 반응하지만, 얼굴은 흐리게 두어 주인공을 안 가린다.
const CROWD_VALUES = ["none", "distant-few", "nearby-group"] as const;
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
  /**
   * [S3] 카메라. **없으면 프롬프트에 CAMERA 블록이 안 실린다**(현행 동작 = 무회귀).
   * `"object"`이면 cast가 비어야 한다 — 사물만 있는 장이다.
   */
  shot?: SceneShot;
  /**
   * [책 팔레트 2026-09-02] 그 책 전체가 공유하는 색. **쪽이 바뀌어도 안 변하는 것**만
   * (계절·잎 색·색온도). 시각은 여기 없다 — 그건 쪽마다 옮기는 축이다(`LIGHT_BY_PAGE`).
   */
  palette?: string;
  /**
   * [샷 배치 2026-09-02] **사물 샷이 무엇을 담는가**(EN 한 줄).
   *
   * 🔴 `shot: "object"`인 쪽에만 있고, 그 쪽에 **반드시** 있어야 한다 — 없으면 프롬프트가
   *    「the object」라고만 말해서 모델이 아무거나 그린다. `props`로 대신할 수 없다:
   *    실측(2026-09-02) props는 «그 쪽 화면에 고정으로 있어야 할 것»이라 무대에 가깝고
   *    (「the treasure tree」), 48권 중 8~9권은 아예 비어 있다.
   *
   * 🔴 그 쪽에서는 `props`가 **안 실린다**(아래 조립부 주석 참조). 그래서 focus가 그 사물의
   *    유일한 서술이고, 공식 디자인을 **베껴 적지 말고** `pinDesign(상수)`로 이어 붙여야 한다.
   */
  focus?: string;
  /** [R4] 카메라 각도 — 거리(shot)와 독립. 없으면 눈높이(현행). */
  angle?: SceneAngle;
  /**
   * [R3 2026-08-22] **산문이 이름을 부르는데 역할 표에는 없는 인물.**
   *
   * 캐스트(hero·helper·helpee)는 역할 표에서만 나온다. 그런데 산문에는 옆집 강아지 바둑이·
   * 할아버지·형처럼 **그 쪽 사건의 상대**가 글자로 등장한다(48권 중 25권 · 53쪽 실측).
   * 이들이 캐스트에 없으면 «EXACTLY N CHARACTERS + 다른 동물 금지»가 **그리지 말라고 명령한다** —
   * 사건의 상대가 화면에서 사라지고, 조력자가 그 행동을 대신 하는 그림이 나온다.
   *
   * 캐스트가 아니라 별도 칸인 이유: 이들에겐 **참조 초상이 없다**(캐스트 줄은 첨부 초상과
   * 1:1로 묶여 있다). 그래서 «그려야 하지만 초상은 없는 인물»로 따로 세운다.
   */
  extras?: SceneExtra[];
  /**
   * [R2 2026-08-22] **앞 쪽이 보여 준 것**(그 쪽 본문). 이미지 프롬프트가 «이 쪽에서 새로 들어온 것»을
   * 알아보려면 비교 대상이 있어야 한다 — 쪽마다 독립 생성이라 모델은 앞 쪽을 모른다.
   * 없으면(p1·티저) 연속성 블록이 안 실린다 = 현행 프롬프트 그대로.
   */
  prevAction?: string;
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
    shot?: unknown;
    angle?: unknown;
    prevAction?: unknown;
    extras?: unknown;
  };
  // [S3] shot이 유효한 값이어야 한다(있을 때만). 오타가 조용히 통과하면 CAMERA 블록이 안 실린다.
  if (s.shot !== undefined && !(typeof s.shot === "string" && SCENE_SHOTS.has(s.shot as SceneShot))) return false;
  if (s.angle !== undefined && !(typeof s.angle === "string" && SCENE_ANGLES.has(s.angle as SceneAngle))) return false;
  // 사물샷은 **cast 0이 정상**이다. 그 외에는 여전히 0을 부정한 페이로드로 본다 —
  // "실수로 비었다"와 "인물이 없는 장면이다"를 구분해야 하므로 무조건 허용하지 않는다.
  const objectShot = s.shot === OBJECT_SHOT;
  return (
    s.version === 1 &&
    Array.isArray(s.cast) && (objectShot ? s.cast.length === 0 : s.cast.length > 0) &&
    s.cast.every(isValidSceneCastMember) &&
    typeof s.action === "string" &&
    (s.place === undefined || typeof s.place === "string") &&
    typeof s.crowd === "string" && SCENE_CROWDS.has(s.crowd as SceneCrowd) &&
    typeof s.emotion === "string" &&
    (s.scenery === undefined || typeof s.scenery === "string") &&
    (s.prevAction === undefined || typeof s.prevAction === "string") &&
    // extras: 이름·외형이 없으면 프롬프트에 빈 줄이 서므로 all-or-nothing으로 기각한다.
    (s.extras === undefined ||
      (Array.isArray(s.extras) && s.extras.every((e) =>
        !!e && typeof e === "object" &&
        typeof (e as { name?: unknown }).name === "string" && (e as { name: string }).name.trim().length > 0 &&
        typeof (e as { look?: unknown }).look === "string" && (e as { look: string }).look.trim().length > 0 &&
        ((e as { action?: unknown }).action === undefined || typeof (e as { action?: unknown }).action === "string")))) &&
    // props: 빈 배열은 "없음"과 동치로 통과(조립기가 무시), 공백뿐인 멤버는 저작 오류 → 전체 기각(all-or-nothing 유지)
    (s.props === undefined ||
      (Array.isArray(s.props) && s.props.every((p) => typeof p === "string" && p.trim().length > 0)))
  );
}

/**
 * 소리·대사는 **그림에 줄 게 없다.** 그런데 장면 텍스트에 남겨 두면 모델이 글자로 써 버린다
 * (편집장 실관측 2026-08-04: 생성 이미지에 "knock knock" 타이포 — 한국어 의성어를 영어로
 *  옮겨 그린 것이다). NO_TEXT_BLOCK이 "글자 0"을 절대 명령으로 걸어 두는데도 샌다 —
 * **말로 막는 것보다 입력에서 빼는 것이 확실하다.**
 *
 * 옛 방식은 의성어 15개 **고정 목록**이었다. 새 15장 산문은 줄바꿈으로 호흡을 저작해
 * `뽁.` `사각.` `훅!` `슥슥.` `짤랑짤랑.` 같은 **소리 한 줄**이 훨씬 많아졌고, 목록으로는 못 따라간다.
 * 그래서 목록이 아니라 **형태**로 판정한다:
 *   ① 인용부호로 시작하는 줄 = 대사 → 통째로 제거 (감정은 `emotion` 필드가 따로 나른다)
 *   ② 한 어절이고 종결어미가 없는 줄 = 소리 → 통째로 제거
 * 의태어가 문장 **안**에 있는 것은 남긴다 — `살랑살랑 흔들렸어요`는 시각 정보라 그림을 풍성하게 한다.
 */
const SENTENCE_END = /(요|다|죠|까|네|군|야|어|지)[.!?…~]*$/;

/**
 * **문장 안**에 박힌 무생물 소리. 줄 단위 제거가 못 잡는 자리라 목록이 여전히 필요하다 —
 * 둘은 대체가 아니라 병행이다(2026-08-04 회귀로 확인: 목록을 빼자 "그네가 끼익끼익"이 다시 통과).
 *
 * 파일럿 실측(2026-07-18, friendship s0 40장): 글자 오염 3건이 전부 "끼익끼익"(그네 소리)에서 나왔다.
 * 같은 p3의 "훌쩍훌쩍"(우는 소리)은 유출되지 않았다 — **얼굴로 표현되는 소리는 글자가 되지 않고,
 * 무생물에 붙은 소리만 글자가 된다.** 그래서 의태어(반짝반짝·살금살금 = 시각 정보)는 유지한다.
 */
const SOUND_WORDS = [
  "끼익끼익", "끼익", "삐걱삐걱", "삐걱", "멍멍", "야옹", "짹짹", "댕댕",
  "킁킁", "쿨쿨", "짝짝", "냠냠", "쨍그랑", "우당탕", "빵빵",
  // [15장 산문 2026-08-04] 새로 쓰인 무생물 소리 — 문장 안에 놓이면 같은 위험이다.
  "짤랑짤랑", "우지끈",
] as const;
const SOUND_WORD_RE = new RegExp(`(${SOUND_WORDS.join("|")})[!?~,.]*\\s*`, "g");

/** 그 줄이 그림에 줄 정보가 없는가 — 대사이거나 소리 한 마디인가. */
export function isNonVisualLine(line: string): boolean {
  const t = line.trim();
  if (!t) return true;
  if (/^["“”„‟'']/.test(t)) return true;                       // 대사
  const bare = t.replace(/[.!?…~,]+$/g, "");
  return bare.split(/\s+/).length === 1 && !SENTENCE_END.test(bare); // 소리 한 마디
}

export function sceneSafe(text: string): string {
  // 줄 단위 선별이 먼저다 — 저작된 줄바꿈이 곧 호흡의 단위이므로 여기서 소리·대사를 통째로 뺀다.
  let s = (text ?? "").includes("\n")
    ? (text ?? "").split("\n").filter((l) => !isNonVisualLine(l)).join(" ")
    : (text ?? "");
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
  s = s.replace(/["“”„‟]/g, "");
  // 줄바꿈이 없는 옛 산문(한 문단)은 위 줄 선별을 못 탄다 — 인용부 안 대사를 통째로 뺀다.
  s = s.replace(/["“”„‟][^"“”„‟]*["“”„‟]/g, " ");
  // 문장 안 무생물 소리 — 뒤따르는 문장부호까지 함께 제거
  s = s.replace(SOUND_WORD_RE, "");
  return s.replace(/\s+/g, " ").trim();
}

// ── 15장 캐스트 프리셋 ──
//
// [15장 전환 2026-08-05] 아래 표는 전부 **옛 20장 쪽 번호**로 저작돼 있었다. 페이지 수만 줄이면
// 표정·군중이 엉뚱한 쪽에 붙는다(옛 p10 "worried"가 새 p10 착지에 얹혀 안도해야 할 쪽이 걱정한다).
// 매핑으로 접지 않고 **15장 역할에 직접 다시 저작**한다:
//   1 무대 · 2 놀이 · 3 발견 · 4 곤경 · 5 결심조력자 · 6 이동 · 7 걸림돌 · 8 본무대
//   9 위기 · 10 착지 · 11 절정 · 12 축하 · 13 회수 · 14 되짚기 · 15 작별
const HELPER_PAGES = new Set([5, 6, 7, 8, 9, 10, 11, 12, 14]);
const HELPEE_PAGES_DEFAULT = [3, 4, 5, 6, 8, 9, 10, 11, 12, 13];
const CROWD_BY_PAGE: Partial<Record<number, SceneCrowd>> = { 12: "distant-few" }; // 축하 = 멀리 몇몇

/**
 * ── 10장 벌 (ADR-0047 Phase 2 슬라이스 3c · 두 벌 병존) ───────────────────
 *
 * 🔴 **접기로 만들면 조력자·조연이 마지막 쪽에서 사라진다.** `PAGE_10_FROM_15`가 옛 13(회수)·
 *    14(되짚기)를 버리는데 **거기 둘이 있다** — 조력자는 옛 14가 마지막 등장이고 조연은 옛 13이다.
 *    접으면 새 p10(보상+마무리)에 아무도 없는 그림이 나온다. 5막 소멸·빛 곡선 절단과 같은 기전이
 *    **네 번째**로 나온 자리다. 그래서 역할로 다시 짚어 적는다.
 *
 * 쪽 대응: 무대+놀이 p1 · 발견 p2 · 문제 p3 · 결심+조력자 p4 · 이동+걸림돌 p5 ·
 *          고비 p6 · 위기 p7 · 해법 p8 · 절정 p9 · 보상+마무리 p10(옛 12·13·14·15가 여기로).
 */
const HELPER_PAGES_10 = new Set([4, 5, 6, 7, 8, 9, 10]);
const HELPEE_PAGES_DEFAULT_10 = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const CROWD_BY_PAGE_10: Partial<Record<number, SceneCrowd>> = { 10: "distant-few" }; // 축하가 접힌 쪽

/**
 * 쪽별 카메라 (2026-08-05).
 *
 * ## 왜 필요한가
 * 샷 값(SHOT_VALUES)과 카메라 문장(image.ts SHOT_SENTENCE)은 만들어 뒀는데 **"몇 쪽이 어떤 샷인가"를
 * 아무도 정하지 않아** 전 페이지가 같은 기본 샷으로 나갔다. 배경이 같은 책에서 카메라까지 같으면
 * 15장이 한 장처럼 보인다 — 편집장이 "이미지가 비슷비슷하다"고 한 축의 절반이 여기다.
 *
 * ## 어떻게 골랐나
 * 쪽 **역할**이 요구하는 거리다. 새 무대에 들어서는 쪽은 넓게(establishing), 마음이 움직이는 쪽은
 * 가깝게(close), 몸이 움직이는 쪽은 전신(full), 위협은 아래에서 올려다본다(low).
 * 같은 샷이 세 쪽 연속되지 않도록 배치했다 — 리듬이 죽는다.
 */
const SHOT_BY_PAGE: Partial<Record<number, SceneShot>> = {
  1: "establishing", //  무대 도착 — 세상을 먼저 보여준다
  2: "full",         //  놀이 — 온몸이 움직인다
  3: "medium",       //  발견 — 다가가서 본다
  4: "close",        //  곤경 — 표정이 사건이다
  5: "medium",       //  결심·조력자 — 둘이 나란히
  6: "full",         //  이동 — 걸어가는 몸
  7: "close",        //  걸림돌 — 부딪히는 순간의 얼굴(p6 full과 연속 금지)
  8: "establishing", //  본 무대 — 새 장소를 다시 넓게
  9: "close",        //  위기 — 표정이 사건이다. 위협의 크기는 각도(low)가 만든다
  10: "medium",      //  착지 — 함께 버티는 거리
  11: "full",        //  절정 — 해내는 순간의 전신
  12: "medium",      //  축하 — 마주 보는 거리(p11 full과 연속 금지)
  13: "close",       //  회수 — 손끝과 물건, 되찾은 감정
  14: "medium",      //  되짚기 — 마주 보는 둘
  15: "establishing",//  작별 — 저녁빛을 넓게
};

/** 10장 벌 — 역할이 요구하는 거리는 그대로 두고, 같은 샷이 이웃하지 않게 다시 배치했다. */
const SHOT_BY_PAGE_10: Partial<Record<number, SceneShot>> = {
  1: "establishing", //  무대+놀이 — 장소가 주인공이다(무대배치도 «장소가 감싼다»로 적혀 있다)
  /* 🔴 [샷 배치 2026-09-02 · 편집장 회신 「둘 다 넣는다」] **인물이 없는 쪽 둘.**
     실측: 48권 × 10쪽 프롬프트 480개 전부에 주인공이 서 있었다(0/480이 «인물 없음»). 카메라
     거리는 넷으로 갈렸지만 렌즈가 향하는 대상이 언제나 같은 아이라 열 장이 «한 아이의 열 가지
     포즈»로 보였다. `OBJECT_SHOT`은 2026-08-04에 설계돼 있었는데 **한 쪽도 배정되지 않았다.**
     p2(아이가 발견한 것)·p8(아이가 고른 도구) 둘 다 «아이가 고른 것»이 화면을 채우는 쪽이라,
     인물을 빼는 것이 오히려 «내가 만든 책»을 세운다. */
  2: "medium",       //  발견 — 다가가서 본다 (focus가 있으면 사물 샷으로 승격 · OBJECT_PAGES_10)
  3: "close",        //  문제 — 표정이 사건이다
  4: "medium",       //  결심+조력자 — 둘이 나란히
  5: "full",         //  이동+걸림돌 — 길 위의 몸과 앞을 막는 것을 한 화면에
  6: "establishing", //  고비(본무대) — 새 장소를 다시 넓게
  7: "close",        //  위기 — 표정이 사건이다. 위협의 크기는 각도(low)가 만든다
  8: "medium",       //  해법(착지) — 함께 버티는 거리 (focus가 있으면 사물 샷으로 승격)
  9: "full",         //  절정 — 해내는 순간의 전신
  10: "establishing",//  보상+마무리 — 장소를 넓게 되돌아보며 닫는다
};

/**
 * [R4 2026-08-22] 쪽별 **각도**. 없는 쪽이 기본(눈높이)이다 — 전 쪽에 각도를 주면 특별함이 사라진다.
 * 곤경은 위에서 내려다봐 작고 갇히게, 위기·절정은 아래에서 올려다봐 크고 압도적으로.
 */
// 키가 정확히 아크 앵커였다 → **파생**(3a 기준: 키가 앵커면 파생, 시퀀스면 직접 재저작).
export const ANGLE_BY_ROLE: Record<ArcRole, SceneAngle> = {
  inciting: "high",  //  곤경 — 작고 갇힌 느낌
  darkest: "low",    //  위기 — 위협을 크게
  climax: "low",     //  절정 — 해내는 순간을 크게
};

/**
 * 역할별 표정·동작 규칙 (hero는 EMOTIONS[i] 그대로 — 주인공은 SCENE ACTION 산문이 통째로 지시한다).
 *
 * ## 왜 조연에게도 쪽마다 적어 주나 (A 이식 2026-08-22)
 * 릴스 파이프라인이 같은 사고를 먼저 겪었다 — 컷 프롬프트에 **감정의 주인**만 적고 같은 화면의
 * 다른 배우(부모)에게는 한 글자도 안 적었더니, 지시가 없는 자리를 모델이 **기본값으로 채웠다**:
 * 흐뭇하게 웃는 얼굴. 재고 5편 33컷 중 22컷이 그 상태였다(`brand/acting-map.json` `_why`).
 * 우리도 같은 모양이었다 — 조력자는 9쪽에 나오는데 표정이 저작된 쪽은 p9·p10 둘뿐이었고
 * 나머지 7쪽은 `"cheerful"` 상수였다. 걸림돌·절정·축하·되짚기가 전부 같은 웃는 얼굴로 나갔다.
 *
 * ## 무엇을 적고 무엇을 안 적나
 * - **표정** = 그 쪽 역할이 조연에게 요구하는 얼굴. 낱말 하나가 아니라 짧은 구 — 낱말은
 *   모델이 기본 얼굴로 되돌리는 여지를 남긴다.
 * - **동작** = **어디에 있고 누구를 향하는가**만 적는다. «무엇을 하는가»는 SCENE ACTION(산문)이
 *   이미 말한다. 여기서 구체 행위를 적으면 산문과 싸운다 — 특히 p10 해법은 카드에 따라
 *   조력자가 하는 쪽도 있어서, 동작을 못 박으면 그 카드에서 그림이 거짓말을 한다.
 *
 * 🔴 **조력자는 사람일 수도 동물일 수도 있다**(가족 = 엄마·아빠·강아지·할머니 회전).
 *    손·팔·어깨·턱 같은 사람 전용 신체 동작 금지 — 몸 전체와 시선으로만 적는다.
 *
 * 쪽 번호는 15장 역할 기준: 5 결심·조력자 · 6 이동 · 7 걸림돌 · 8 본무대 · 9 위기 · 10 착지
 * · 11 절정 · 12 축하 · 13 회수 · 14 되짚기.
 */
const HELPEE_EXPRESSION_BY_PAGE: Record<number, string> = {
  3: "sad and stuck, eyes searching for help",
  4: "sad, the trouble plain on the face",
  5: "hopeful, watching the main character decide",
  6: "hopeful, still waiting to be helped",
  8: "worried, the trouble not over yet",
  9: "scared, caught in the danger",
  10: "relieved, the fear starting to leave the face",
  11: "joyful, freed at last",
  12: "joyful, celebrating with the others",
  13: "peaceful, safe and settled",
};
/** 조연 동작 — 위치·방향만. 구체 행위는 SCENE ACTION이 말한다. */
const HELPEE_ACTION_BY_PAGE: Record<number, string> = {
  3: "is exactly where SCENE ACTION says, in the state it describes",
  4: "the trouble in SCENE ACTION is happening to THIS character",
  5: "stays where the trouble is, in view of the main character",
  6: "stays in view, still needing help",
  8: "is in this new place, still in trouble",
  10: "is being helped, exactly as SCENE ACTION describes",
  11: "is helped free, exactly as SCENE ACTION describes",
  12: "celebrates beside the main character",
  13: "is safe and close to the main character",
};
const HELPER_EXPRESSION_BY_PAGE: Record<number, string> = {
  5: "attentive, eyes on the main character while listening to the problem",
  6: "eager, looking ahead along the way",
  7: "startled by the obstacle, body low and braced",
  8: "curious, taking in the new place",
  9: "alarmed, eyes wide at the danger",
  10: "steady and determined, holding on beside the main character",
  11: "breath held, eyes locked on what the main character is doing",
  12: "beaming with joy, whole body bouncing",
  14: "soft and proud, eyes meeting the main character's",
};
const HELPER_ACTION_BY_PAGE: Record<number, string> = {
  5: "arrives at the main character's side and stays there",
  6: "travels alongside the main character, half a step ahead",
  7: "halts at the obstacle right beside the main character",
  8: "stands at the main character's side, facing the new place",
  9: "presses close to the main character, turned toward the danger",
  10: "takes part in what SCENE ACTION describes, right beside the main character",
  11: "stays close and watches — the main character is the one acting here",
  12: "celebrates right beside the main character",
  14: "faces the main character up close",
};

/**
 * 10장 벌 — 역할이 그대로인 쪽은 문장도 그대로다. **병합된 두 쪽만** 새로 적었다:
 *   p5 = 옛 6(길 위)+7(걸림돌 앞에 멈춤) · p10 = 옛 12(환호)+13(되찾음)+14(마주봄)
 * 조력자·조연이 마지막 쪽에 **반드시 남아야 한다** — 접기로 만들면 여기서 둘 다 증발한다.
 */
const HELPEE_EXPRESSION_BY_PAGE_10: Record<number, string> = {
  2: "sad and stuck, eyes searching for help",
  3: "sad, the trouble plain on the face",
  4: "hopeful, watching the main character decide",
  5: "hopeful, still waiting to be helped",
  6: "worried, the trouble not over yet",
  7: "scared, caught in the danger",
  8: "relieved, the fear starting to leave the face",
  9: "joyful, freed at last",
  // p10 = 옛 12(축하하는 기쁨)+13(안전하게 자리잡은 평온)이 한 쪽에. 기쁨이 가라앉는 얼굴로 적는다.
  10: "joyful and settling into calm, safe beside the main character at last",
};
const HELPEE_ACTION_BY_PAGE_10: Record<number, string> = {
  2: "is exactly where SCENE ACTION says, in the state it describes",
  3: "the trouble in SCENE ACTION is happening to THIS character",
  4: "stays where the trouble is, in view of the main character",
  5: "stays in view, still needing help",
  6: "is in this new place, still in trouble",
  8: "is being helped, exactly as SCENE ACTION describes",
  9: "is helped free, exactly as SCENE ACTION describes",
  // p10 = 옛 12(곁에서 축하)+13(곁에서 안전)이 한 쪽에.
  10: "celebrates beside the main character and stays close, safe at last",
};
const HELPER_EXPRESSION_BY_PAGE_10: Record<number, string> = {
  4: "attentive, eyes on the main character while listening to the problem",
  // p5 = 옛 6(앞을 보며 나아감)+7(걸림돌에 놀라 멈춤). 가던 중에 멈춰 선 한 얼굴로 적는다.
  5: "eager along the way, then pulled up short by the obstacle — body low and braced",
  6: "curious, taking in the new place",
  7: "alarmed, eyes wide at the danger",
  8: "steady and determined, holding on beside the main character",
  9: "breath held, eyes locked on what the main character is doing",
  // p10 = 옛 12(환호)+14(마주보는 뿌듯함). 환호가 가라앉아 눈이 마주치는 얼굴.
  10: "beaming, then softening into pride — eyes meeting the main character's",
};
const HELPER_ACTION_BY_PAGE_10: Record<number, string> = {
  4: "arrives at the main character's side and stays there",
  5: "travels alongside the main character and halts with them at the obstacle",
  6: "stands at the main character's side, facing the new place",
  7: "presses close to the main character, turned toward the danger",
  8: "takes part in what SCENE ACTION describes, right beside the main character",
  9: "stays close and watches — the main character is the one acting here",
  10: "celebrates right beside the main character, then stays close facing them",
};

// ── 주체 잠금(SUBJECT LOCK) — 주객전도 방지 ──
// 문제: SCENE ACTION은 산문이라 행위 주체가 문법으로만 표시된다. 주인공은 참조 초상이 붙어 가장
//   강하게 앵커링돼 있어, 모델이 남의 행동을 주인공에게 옮겨 그린다.
//   파일럿 실측(2026-07-18 A권 p11): beat는 "친구 발이 미끄러졌어"인데 **주인공이** 미끄러지는 그림.
// 해법: 그 페이지 사건의 주체가 주인공이 아닌 경우, 해당 cast 멤버에 명시 action을 실어
//   "이 사건은 이 인물에게 일어난다 + 주인공에게 옮기지 말 것"을 못 박는다(사전 명시 > 사후 재롤).
// 페이지 번호는 15장 규격 기준(p9 = 위기 = helpee에게 사건 발생) — 내용이 아니라
//   **역할 구조**만 고정하므로 테마가 달라도 성립한다.
// 위 주석이 스스로 «내용이 아니라 **역할 구조**만 고정한다»고 적어 뒀다 — 그러면 키도 역할이어야 한다.
// 쪽 번호(9)를 박으면 장수 전환에서 조용히 사라진다(3a와 같은 판정 · ADR-0047).
// `Partial`이 맞다 — 이 표는 **위기 한 역할만** 채운다(나머지 쪽은 주인공이 주체다).
/**
 * [샷 배치 2026-09-02] **사물 샷으로 승격될 수 있는 쪽.**
 *
 * 표(`SHOT_BY_PAGE_*`)는 «기본 샷»을 지키고, 이 집합에 든 쪽만 `focus`가 저작돼 있을 때
 * 사물 샷이 된다. 표 자체를 `"object"`로 바꾸면 **focus를 아직 안 적은 권이 카메라 지시를
 * 통째로 잃는다**(파일럿 실측 2026-09-02 — p8이 medium을 잃고 지시 없음이 됐다).
 *
 * 편집장 회신(2026-09-02) = 「p2(발견)·p8(해법) 둘 다」. 둘 다 «아이가 고른 것»이 화면을
 * 채우는 쪽이라, 인물을 빼는 것이 오히려 「내가 만든 책」을 세운다.
 */
export const OBJECT_PAGES_BY_COUNT: Record<number, ReadonlySet<number>> = {
  10: new Set([2, 8]),
  15: new Set(),   // 15장 벌은 현행 유지(롤백 경로) — 승격 없음.
};

export const SUBJECT_BY_ROLE: Partial<Record<ArcRole, SceneCastRef>> = { darkest: "helpee" };
/** [곤경 표지 2026-08-02] previewTeaserScene도 같은 주체 잠금 문구를 쓴다 — 표지 곤경 장면에서
 *  조연의 울음·끼임이 주인공에게 옮겨 그려지는 것을 막는 근거가 본편과 동일하기 때문(export). */
export const SUBJECT_LOCK_NOTE =
  "the events in SCENE ACTION happen to THIS character (NOT to the main character)";

/**
 * 군중 (2026-08-05) — W1·W2.
 *
 * ## 무엇이 잘못돼 있었나
 * 군중은 **책당 p12(축하) 한 쪽**만 켜져 있었고, 기본값 `none`의 프롬프트가
 * "The setting is EMPTY… draw it deserted"라고 아주 세게 못박는다(옛 파일럿에서 배경 동물이
 * 새던 걸 막느라 강해진 문구). 그래서 **산문이 사람을 불러도 그림이 비웠다** —
 *   "잔디밭에 아이들이 소복하게 모여 있었어요"(우정 s2A p6) → 텅 빈 잔디밭
 *   "관객석에서 우레 같은 손뼉이 터졌답니다"(성장 s1 p11, 절정) → 빈 객석
 * 48권 전수에서 이 충돌이 14쪽. 그리고 26/48권은 등장인물이 주인공+조력자 둘뿐이다.
 *
 * ## W1 — 산문이 부른 쪽
 * 그 쪽 본문에 사람 무리가 실제로 나오는 자리만 켠다(아래 표). 저작이 근거다.
 *
 * ## W2 — 공공장소는 원래 사람이 있다
 * 놀이터·운동장·도서관·무대는 사람이 오가는 곳이다. 멀리 작게 상시 배치해
 * "세상에 사람이 산다"를 만든다. 집·야생·마법 공간은 대상이 아니다.
 */
const CROWD_PAGES: Record<string, Record<number, Partial<Record<number, SceneCrowd>>>> = {
  friendship: {
    1: { 6: "nearby-group" },                                        // 모래밭이 아이들로 북적북적
    2: { 1: "nearby-group", 6: "nearby-group", 11: "nearby-group" }, // 팀을 나눔 · 소복하게 모임 · 이름을 불러 줌
    3: { 1: "nearby-group", 3: "nearby-group" },                     // 옹기종기 모여 앉음 · 아이들 사이에서 소리
  },
  growth: {
    1: { 11: "nearby-group" },                                       // 관객석에서 우레 같은 손뼉 — 절정
  },
};

/** 10장 벌 — 같은 사건이 있는 쪽으로 옮겼다(모래밭 6→5 · 팀나눔 1→1 · 이름 불러줌 11→9 · 소리 3→2). */
const CROWD_PAGES_10: Record<string, Record<number, Partial<Record<number, SceneCrowd>>>> = {
  friendship: {
    1: { 5: "nearby-group" },                                      // 모래밭이 아이들로 북적북적
    2: { 1: "nearby-group", 5: "nearby-group", 9: "nearby-group" }, // 팀을 나눔 · 소복하게 모임 · 이름을 불러 줌
    3: { 1: "nearby-group", 2: "nearby-group" },                    // 옹기종기 모여 앉음 · 아이들 사이에서 소리
  },
  growth: {
    1: { 9: "nearby-group" },                                      // 관객석에서 우레 같은 손뼉 — 절정
  },
};

/**
 * ── 장수별 장면표 선택기 (두 벌 병존) ──────────────────────────────────────
 * 상수가 고른다. 등록 안 된 장수는 **조용히 15장으로 떨어뜨리지 않는다** —
 * `assignPageRoles`·`getPageDistribution`·`lightTablesFor`와 같은 규율(Phase 1이 봉인한 무음 패턴).
 * 상수가 15인 동안 10장 벌은 런타임에서 안 읽히므로 `sceneSpec10.test.ts`가 소비처다.
 */
export const SCENE_TABLES: Record<number, {
  helperPages: ReadonlySet<number>;
  helpeePages: readonly number[];
  crowdByPage: Partial<Record<number, SceneCrowd>>;
  crowdPages: Record<string, Record<number, Partial<Record<number, SceneCrowd>>>>;
  shotByPage: Partial<Record<number, SceneShot>>;
  helpeeExpression: Record<number, string>;
  helpeeAction: Record<number, string>;
  helperExpression: Record<number, string>;
  helperAction: Record<number, string>;
}> = {
  15: {
    helperPages: HELPER_PAGES, helpeePages: HELPEE_PAGES_DEFAULT, crowdByPage: CROWD_BY_PAGE,
    crowdPages: CROWD_PAGES, shotByPage: SHOT_BY_PAGE,
    helpeeExpression: HELPEE_EXPRESSION_BY_PAGE, helpeeAction: HELPEE_ACTION_BY_PAGE,
    helperExpression: HELPER_EXPRESSION_BY_PAGE, helperAction: HELPER_ACTION_BY_PAGE,
  },
  10: {
    helperPages: HELPER_PAGES_10, helpeePages: HELPEE_PAGES_DEFAULT_10, crowdByPage: CROWD_BY_PAGE_10,
    crowdPages: CROWD_PAGES_10, shotByPage: SHOT_BY_PAGE_10,
    helpeeExpression: HELPEE_EXPRESSION_BY_PAGE_10, helpeeAction: HELPEE_ACTION_BY_PAGE_10,
    helperExpression: HELPER_EXPRESSION_BY_PAGE_10, helperAction: HELPER_ACTION_BY_PAGE_10,
  },
};

function sceneTablesFor(count: number) {
  const t = SCENE_TABLES[count];
  if (!t) throw new Error(`sceneTablesFor: ${count}장 장면표가 SCENE_TABLES에 없다 — 장수를 바꿨으면 조력자·조연 등장 쪽과 표현·동작을 함께 등록하라. 특히 **마지막 쪽에 둘이 남아 있는지** 확인하라(ADR-0047).`);
  return t;
}

/** W2 대상 — 사람이 오가는 곳(배경 이름 기준). 집·야생·마법 공간은 뺀다. */
const PUBLIC_PLACES = new Set([
  "놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕",   // 우정
  "도서관", "작은 무대", "미술 교실", "자전거 동산",     // 성장
]);

/** 그 쪽의 군중. W1(저작) > W2(공공장소 상시) > 기존 축하 쪽 > none. */
function crowdFor(page: number, theme?: string, seed?: number, background?: string): SceneCrowd {
  const T = sceneTablesFor(STORYBOOK_PAGE_COUNT);
  const authored = theme !== undefined && seed !== undefined ? T.crowdPages[theme]?.[seed]?.[page] : undefined;
  if (authored) return authored;
  if (background && PUBLIC_PLACES.has(background)) return "distant-few";
  return T.crowdByPage[page] ?? "none";
}

export function buildSceneSpecForPage(page: number, opts: {
  /** [V1] 그 시드의 곁가지 생물(critterFor). 없으면 블록 미탑재. */
  critter?: string;
  /** [W1·G1] 군중 판정과 내면 외화 조회에 쓴다. */
  theme?: string;
  seed?: number;
  branch?: number;
  beat: string;
  /**
   * [D19 2026-08-04] **아이가 읽는 글.** 있으면 이것이 장면의 진실이고, beat는 폴백이다.
   *
   * 왜 바꿨나: `beat`는 LLM에게 주는 **장면 지시서**이고 아이가 읽는 것은 `storyText`다.
   *   둘은 다른 글이며 **960쪽 중 749쪽에서 실제로 달랐다**(실측 2026-08-04).
   *   예) p5 글 "풀밭 앞에 쪼그려 앉았어요" ↔ 그림 "큰 소리로 외친다. 풀숲을 조심조심 뒤져 보자!"
   *   결정론 산문을 아무리 잘 써도 그림이 다른 순간을 그리면 책이 어긋난다.
   *
   * 미저작 경로(storyText 없음)는 beat로 폴백 — 현행과 동일하게 동작한다(무회귀).
   */
  storyText?: string;
  emotion: string;
  /**
   * [R1 2026-08-22] 주인공 **얼굴 지시**(눈썹·눈·입 + 몸). 있으면 캐스트 줄이 이걸 쓰고,
   * 없으면 감정 낱말로 떨어진다 — 티저(표지)는 안 넘기므로 현행 그대로다.
   * 감정 낱말은 이것과 별개로 PAGE MOOD에 그대로 실린다(둘은 다른 층이다).
   */
  heroFace?: string;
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
  /** [샷 배치] 사물 샷이 담는 것 — `shot: "object"`인 쪽만 쓰인다. */
  focus?: string;
  /** [책 팔레트 2026-09-02] 그 책 전체가 공유하는 색(계절·잎 색·색온도). 미저작이면 미탑재. */
  palette?: string;
  /** [R2] 앞 쪽 본문 — «이 쪽의 새 것»을 프롬프트가 알아보게 하는 비교 대상. p1은 없다. */
  prevAction?: string;
  /** [R3] 그 쪽 산문이 부르는 조역(참조 초상 없음). 없으면 프롬프트 무변경. */
  extras?: SceneExtra[];
}): SceneSpec {
  const S = sceneTablesFor(STORYBOOK_PAGE_COUNT);
  /**
   * 🔴 **사물 샷 쪽은 인물이 없다** — cast를 비운다(샷 배치 2026-09-02).
   * `SHOT_SENTENCE.object`가 「NO characters anywhere in the frame」이라고 못 박으므로,
   * cast에 한 명이라도 남으면 프롬프트가 **자기 자신과 싸운다**(그리라 / 그리지 마라).
   * 이 경로는 처음부터 있었다 — `moodBlock`·`castBlock`이 `cast.length === 0`을 이미 갈라 놓았고,
   * 다만 그 0을 만드는 자리가 없어서 2026-08-04 이후 한 번도 안 밟혔다.
   */
  /**
   * 🔴 **focus가 있어야 사물 샷이 성립한다.** 없으면 인물만 사라지고 «무엇을 그릴지»는 아무도
   * 말해 주지 않는다 — 모델이 빈 화면을 제 맘대로 채운다. 그래서 저작된 권만 사물 샷이 되고
   * 나머지는 현행 그대로다(무회귀). 점진 확장의 안전장치이기도 하다:
   * 48권 focus를 다 저작할 때까지 «반쯤 사물 샷»인 책이 나가지 않는다.
   */
  const isObjectShot = OBJECT_PAGES_BY_COUNT[STORYBOOK_PAGE_COUNT]?.has(page) === true && !!opts.focus;
  const cast: SceneCastMember[] = isObjectShot
    ? []
    : [{ ref: "hero", name: opts.heroName, expression: opts.heroFace ?? opts.emotion }];
  if (!isObjectShot && opts.helperName && S.helperPages.has(page)) {
    cast.push({
      ref: "helper",
      name: opts.helperName,
      expression: S.helperExpression[page] ?? "cheerful",
      ...(S.helperAction[page] ? { action: S.helperAction[page] } : {}),
    });
  }
  const helpeePages = opts.helpeePages?.length ? opts.helpeePages : S.helpeePages;
  if (!isObjectShot && opts.helpeeName && helpeePages.includes(page)) {
    cast.push({
      ref: "helpee",
      name: opts.helpeeName,
      expression: opts.helpeeExpressions?.[page] ?? S.helpeeExpression[page] ?? opts.emotion,
      // 티저(p2)는 이 표에 없어 동작이 안 붙는다 — 표지 프롬프트 무회귀.
      ...(S.helpeeAction[page] ? { action: S.helpeeAction[page] } : {}),
    });
  }
  // 주체 잠금 — 사건의 주체가 주인공이 아닌 페이지에서만, 그 멤버가 실제 cast에 있을 때만 단다.
  // 위치 동작이 이미 붙어 있으면 **뒤에 잇는다** — 둘은 다른 것을 막는다(어디 있나 / 누구의 사건인가).
  const pageRole = arcRoleOfPage(page);
  const subject = pageRole ? SUBJECT_BY_ROLE[pageRole] : undefined;
  if (subject && subject !== "hero") {
    const member = cast.find((c) => c.ref === subject);
    if (member) member.action = member.action ? `${member.action} — ${SUBJECT_LOCK_NOTE}` : SUBJECT_LOCK_NOTE;
  }
  return {
    version: 1,
    cast,
    // D19 — 아이가 읽는 글이 곧 그려진다. 미저작이면 beat 폴백.
    action: sceneSafe(opts.storyText?.trim() || opts.beat),
    place: opts.background,
    crowd: crowdFor(page, opts.theme, opts.seed, opts.background),
    // 카메라 — 쪽 역할이 요구하는 거리. 미지정 쪽은 키를 생략해 현행 기본 샷을 유지한다.
    /* focus가 있으면 사물 샷으로 **승격**하고, 없으면 표의 기본 샷을 그대로 쓴다.
       (표를 "object"로 바꿔 두면 focus 없는 권이 카메라 지시를 통째로 잃는다 — 파일럿에서 겪었다.) */
    ...(isObjectShot ? { shot: OBJECT_SHOT } : S.shotByPage[page] ? { shot: S.shotByPage[page] } : {}),
    ...(isObjectShot ? { focus: opts.focus } : {}),
    ...(opts.palette ? { palette: opts.palette } : {}),
    ...(pageRole ? { angle: ANGLE_BY_ROLE[pageRole] } : {}),
    emotion: opts.emotion,
    // 키 자체를 생략해 미저작 에피소드의 wire 페이로드를 현행과 동일하게 유지
    /* 🔴 **사물 샷에는 조역도 없다**(2026-09-02 파일럿 실측). cast만 비우고 extras를 남겼더니
       adventure s0A p8에 **잠든 곰이 그대로 나왔다** — 프롬프트가 「no animal, no creature」라고
       못 박은 바로 그 쪽에서. 조역은 cast가 아니라 별도 칸이라 «인물을 비운다»가 한 곳에서만
       걸렸다. 화면에 서는 것은 둘 다 인물이다. */
    ...(!isObjectShot && opts.extras?.length ? { extras: opts.extras } : {}),
    ...(opts.prevAction?.trim() ? { prevAction: sceneSafe(opts.prevAction.trim()) } : {}),
    ...(opts.scenery ? { scenery: opts.scenery } : {}),
    /* 🔴 **사물 샷에는 소품 목록도 없다**(2026-09-02 · 검수 FAIL 반영 — cast·extras에 이어 **세 번째 자리**).
       `image.ts`의 FIXED PROPS 지시문은 「If the scene text implies a different look, THIS list wins」라고
       못 박는다. 그런데 사물 샷에서는 `focus`가 바로 그 사물을 **다시** 서술한다 — 그러면 프롬프트가
       같은 사물을 두 번 말하고, 충돌하면 **focus가 진다.** 실제로 자연 s1A p8이 그랬다:
       props는 「pearl-white petals **closed tight**」, focus는 「**opening a little**, 발그레한 빛」 —
       그 쪽의 서사 비트(꽃이 열리기 시작하는 순간)가 그림에서 조용히 사라질 자리였다.
       ⇒ 사물 샷에서는 **focus가 그 사물의 유일한 진실**이고, 공식 디자인은 `pinDesign()`으로
         focus 안에 이어 붙인다(문자열 동일성은 그대로 유지된다).
       무대(`scenery`)·팔레트는 남긴다 — 그건 사물이 아니라 사물이 놓인 «곳»이라 이중 서술이 아니다. */
    ...(!isObjectShot && opts.props?.length ? { props: opts.props } : {}),
    ...(opts.critter ? { critter: opts.critter } : {}),
    ...(opts.theme !== undefined ? { theme: opts.theme } : {}),
    ...(opts.seed !== undefined ? { seed: opts.seed } : {}),
    ...(opts.branch !== undefined ? { branch: opts.branch } : {}),
  };
}
