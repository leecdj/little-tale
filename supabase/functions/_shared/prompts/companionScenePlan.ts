/**
 * companionScenePlan.ts — 세션 장면 대본(ground truth): 플래너 프롬프트·validator·default plan.
 * spec 2026-07-06 § ①. 플래너는 팔레트 요소의 선택·배열·연결만(발명 금지 — validator가 거부).
 */
import type { SceneId } from "./companionBeats.ts";
import { paletteV2For, goalPairForSeed, challengeSetV2For, goalIndexFromId } from "./companionPalette.ts";

export type PlannedScene = {
  id: SceneId; turns: [number, number]; role: "도입" | "계기" | "위기" | "절정" | "마무리";
  stage: string; props: string[]; transitionIn: string | null; mood: string;
  goalVariants?: Record<string, { causalLine: string }>;
};
export type ScenePlan = {
  version: 1; theme: string; variationSeed: number;
  scenes: PlannedScene[]; callback: { prop: string; atScene: "S4" };
};

const SCENE_SKELETON: Array<{ id: SceneId; turns: [number, number]; role: PlannedScene["role"]; mood: string }> = [
  { id: "S1", turns: [1, 2],  role: "도입",   mood: "설렘" },
  { id: "S2", turns: [3, 4],  role: "계기",   mood: "두근두근" },
  { id: "S3", turns: [5, 6],  role: "위기",   mood: "조마조마" },
  { id: "S4", turns: [7, 8],  role: "절정",   mood: "신남" },
  { id: "S5", turns: [9, 10], role: "마무리", mood: "포근함" },
];

/** 순수 코드 default plan — 플래너 실패 시 fail-open 바닥(멱등). */
export function buildDefaultScenePlan(theme: string, seed: number): ScenePlan {
  const p = paletteV2For(theme);
  const n = p.backgrounds.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  const [gA, gB] = goalPairForSeed(theme, seed);
  const stageAt = (i: number) => p.backgrounds[(s + i) % n];
  const variants = (which: 0 | 1) => {
    const out: Record<string, { causalLine: string }> = {};
    for (const gopt of [gA, gB]) {
      const gi = goalIndexFromId(gopt.id) ?? 0;
      const set = challengeSetV2For(theme, gi, which);
      out[gopt.id] = which === 0
        ? { causalLine: `${gopt.label}을(를) 향해 가던 길에 문제가 생겼어 — ${set.crisis}` }
        : { causalLine: `${gopt.label}이(가) 코앞인데 마지막 문제가 나타났어 — ${set.crisis}` };
    }
    return out;
  };
  const firstProp = p.challengeSets[0].solutions[0].item;
  const scenes: PlannedScene[] = SCENE_SKELETON.map((sk, i) => ({
    ...sk,
    stage: i <= 1 ? stageAt(0) : i === 4 ? stageAt(0) : stageAt(i - 1),
    props: i === 0 ? [firstProp] : [],
    transitionIn: i === 0 ? null : "우리가 한 걸음 더 나아가니까, 새로운 장면이 눈앞에 펼쳐졌어",
    ...(sk.id === "S3" ? { goalVariants: variants(0) } : {}),
    ...(sk.id === "S4" ? { goalVariants: variants(1) } : {}),
  }));
  return { version: 1, theme, variationSeed: seed, scenes, callback: { prop: firstProp, atScene: "S4" } };
}

/** 구조 슬롯을 팔레트와 대조 — 통과 시 정규화된 plan, 불량 시 null(호출자가 default로 폴백). */
export function validateScenePlan(raw: unknown, theme: string, seed: number): ScenePlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as ScenePlan;
  if (!Array.isArray(plan.scenes) || plan.scenes.length !== 5) return null;
  const p = paletteV2For(theme);
  const [gA, gB] = goalPairForSeed(theme, seed);
  for (let i = 0; i < 5; i++) {
    const sc = plan.scenes[i];
    const sk = SCENE_SKELETON[i];
    if (!sc || sc.id !== sk.id) return null;
    if (typeof sc.stage !== "string" || !p.backgrounds.includes(sc.stage)) return null;
    if (sc.transitionIn !== null && (typeof sc.transitionIn !== "string" || sc.transitionIn.length > 80)) return null;
    if (!Array.isArray(sc.props) || sc.props.some((x) => typeof x !== "string") || sc.props.length > 3) return null;
    if (sk.id === "S3" || sk.id === "S4") {
      const gv = sc.goalVariants;
      if (!gv || !gv[gA.id]?.causalLine || !gv[gB.id]?.causalLine) return null;
      if (String(gv[gA.id].causalLine).length > 100 || String(gv[gB.id].causalLine).length > 100) return null;
    }
    // 스켈레톤 필드 정규화(turns·role·mood는 코드가 진실)
    sc.turns = sk.turns; sc.role = sk.role; sc.mood = typeof sc.mood === "string" && sc.mood ? sc.mood : sk.mood;
  }
  const cb = (plan as { callback?: { prop?: unknown } }).callback;
  const prop = typeof cb?.prop === "string" && cb.prop.trim() ? cb.prop.trim() : buildDefaultScenePlan(theme, seed).callback.prop;
  return { version: 1, theme, variationSeed: seed, scenes: plan.scenes, callback: { prop, atScene: "S4" } };
}

export function sceneForTurn(plan: ScenePlan, q: number): PlannedScene {
  return plan.scenes.find((s) => q >= s.turns[0] && q <= s.turns[1]) ?? plan.scenes[0];
}
export function causalLineFor(plan: ScenePlan, sceneId: SceneId, goalId: string | undefined): string | null {
  if (!goalId) return null;
  const sc = plan.scenes.find((s) => s.id === sceneId);
  return sc?.goalVariants?.[goalId]?.causalLine ?? null;
}

// ── 플래너 프롬프트 (세션 1콜, json_object) ──
export function buildPlannerSystemPrompt(): string {
  return `너는 4-6세 아이 그림책의 장면 설계자야. 주어진 재료(배경·목표 후보·위기 세트)만 사용해 5장면 대본 JSON을 만든다.
규칙: ① 새 인물·장소·소품 발명 금지 — 준 재료만 배열·연결. ② transitionIn = 직전 장면의 결과를 새 장면으로 잇는 한 문장(80자 이내, 반말, 공포 0). ③ causalLine = "이 목표를 쫓다 보니 왜 이 위기를 만나는지" 한 문장(100자 이내). ④ 오직 JSON만 출력.
출력 스키마: {"scenes":[{"id":"S1","stage":"<배경 중 하나>","props":["<소품0-3개>"],"transitionIn":null,"mood":"<한 단어>"},{"id":"S2","stage":"...","transitionIn":"...","props":[],"mood":"..."},{"id":"S3","stage":"...","transitionIn":"...","props":[],"mood":"...","goalVariants":{"<goalIdA>":{"causalLine":"..."},"<goalIdB>":{"causalLine":"..."}}},{"id":"S4",...같은 형식...},{"id":"S5","stage":"...","transitionIn":"...","props":[],"mood":"..."}],"callback":{"prop":"<S1-S2에 등장시킨 소품 1개>","atScene":"S4"}}`;
}
export function buildPlannerUserPrompt(input: {
  theme: string; seed: number; heroName: string; heroType: string; childName: string; startBackground: string;
}): string {
  const { theme, seed, heroName, heroType, childName, startBackground } = input;
  const p = paletteV2For(theme);
  const [gA, gB] = goalPairForSeed(theme, seed);
  const giA = goalIndexFromId(gA.id) ?? 0, giB = goalIndexFromId(gB.id) ?? 0;
  const setLine = (gid: string, gi: number) =>
    `- ${gid}: 위기1="${challengeSetV2For(theme, gi, 0).crisis}" · 위기2="${challengeSetV2For(theme, gi, 1).crisis}"`;
  return `주인공: ${heroName}(${heroType}) · 아이: ${childName} · 테마: ${theme}
배경 목록(이 중에서만): ${p.backgrounds.join(" · ")}
S1 배경은 반드시 "${startBackground}" (이미 확정).
목표 후보 2개(아이가 S2에서 선택): ${gA.id}="${gA.label}" · ${gB.id}="${gB.label}"
목표별 위기(순서 고정 — 위기1은 S3, 위기2는 S4):
${setLine(gA.id, giA)}
${setLine(gB.id, giB)}
S3·S4의 goalVariants에 두 목표 각각의 causalLine을 써줘. 장면 배경은 이웃하게 자연스럽게 이동. S5는 S1 배경으로 돌아와 마무리해도 좋아.`;
}
