/**
 * sceneInventory — 무대 배경 **전수 목록**. 배치 대조 시트(`/_design`)가 이걸로 137장을 깐다.
 *
 * ## 왜 목록을 코드가 들고 있나
 * 배경은 `public/assets/scenes/`에 있고 Vite의 `import.meta.glob`은 `public/`을 못 본다.
 * 그래서 «어떤 파일이 있는가»를 코드가 알아야 하는데, 손으로 137줄을 적으면 배경을 하나
 * 추가할 때마다 조용히 낡는다.
 *
 * → 규칙으로 **생성**하고(목표 배경 = 시드×목표×막, 기본 씬 = 테마별 개수),
 *   `sceneInventory.test.ts`가 **실제 디렉토리와 대조**한다. 파일이 늘거나 줄면 테스트가 먼저 붉는다.
 *
 * ## 세 종류 (실측 137 = 96 + 35 + 6)
 * - **목표 배경** `{theme}-s{seed}-g{branch}-a{act}` — 아이가 Q3에 고른 목표가 반영된 무대.
 *   24시드(`SEEDS_WITH_GOAL_BG`) × 목표 2 × 막 2 = 96.
 * - **기본 씬** `{theme}-{n}` — 목표 배경이 없을 때의 분위기 진행. 테마마다 장수가 다르다.
 * - **테마 벽지** `{theme}` — 씬 파일이 없을 때의 최종 폴백(ADR-0008).
 */
import { SEEDS_WITH_GOAL_BG } from "./backgroundSlots.ts";

export const SCENE_THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;
export type SceneTheme = (typeof SCENE_THEMES)[number];

/**
 * 테마별 기본 씬 장수 — 저작량이 테마마다 다르다(실측 2026-08-31).
 * ⚠️ 추측으로 채우지 말 것. `sceneInventory.test.ts`가 디렉토리와 대조한다.
 */
export const BASE_SCENE_COUNT: Readonly<Record<SceneTheme, number>> = {
  adventure: 6,
  family: 5,
  friendship: 5,
  growth: 9,
  magic: 5,
  nature: 5,
};

/** 목표 배경이 갖는 막 — 1막은 저작된 적이 없다(`sceneProgress`의 SCENES_WITH_ACTS 주석 참조). */
const GOAL_ACTS = [2, 3] as const;
const GOAL_BRANCHES = [0, 1] as const;

export interface SceneAsset {
  /** 예외 표(`heroPlacement`)의 키이자 파일명 — 확장자 없음 */
  key: string;
  /** `/assets/scenes/<key>.webp` */
  src: string;
  theme: SceneTheme;
  kind: "goal" | "base" | "theme";
}

/** 전수 목록 — 테마 → 종류 순으로 안정 정렬(시트 순서가 매번 같아야 전/후 비교가 된다). */
export function allSceneAssets(): SceneAsset[] {
  const out: SceneAsset[] = [];
  for (const theme of SCENE_THEMES) {
    out.push({ key: theme, src: `/assets/scenes/${theme}.webp`, theme, kind: "theme" });
    for (let n = 1; n <= BASE_SCENE_COUNT[theme]; n++) {
      out.push({ key: `${theme}-${n}`, src: `/assets/scenes/${theme}-${n}.webp`, theme, kind: "base" });
    }
    for (let seed = 0; seed < 4; seed++) {
      if (!SEEDS_WITH_GOAL_BG.has(`${theme}.${seed}`)) continue;
      for (const g of GOAL_BRANCHES) {
        for (const a of GOAL_ACTS) {
          const key = `${theme}-s${seed}-g${g}-a${a}`;
          out.push({ key, src: `/assets/scenes/${key}.webp`, theme, kind: "goal" });
        }
      }
    }
  }
  return out;
}

/**
 * 데스크탑 가로 변형 경로. **짝이 없으면 `undefined`** — 테마 벽지 6장이 그렇다(실측).
 *
 * 🔴 없는 경로를 넘기면 안 된다. `<picture><source srcSet>`는 그 파일이 404여도
 *    **아래 `<img>`로 안 내려간다** — 브라우저는 이미 source를 골랐고, 남는 것은 깨진 칸이다.
 *    (대조 시트 1차 렌더에서 테마 벽지 6칸이 통째로 흰 칸이었던 원인이 이것이다.)
 */
export function wideSrcFor(asset: SceneAsset): string | undefined {
  return asset.kind === "theme" ? undefined : `/assets/scenes/${asset.key}-wide.webp`;
}
