/**
 * companionScenePlan.ts — 순수 default plan (구버전 프론트 planOnly 호환 응답용).
 * spec 2026-07-06 § ① → [완전저작 spec 2026-07-07 §⑤] 플래너 LLM·validator·sceneForTurn 소멸 — 저작 경로가 대체.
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
  seed = Number.isFinite(seed) ? Math.trunc(seed) : 0;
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
