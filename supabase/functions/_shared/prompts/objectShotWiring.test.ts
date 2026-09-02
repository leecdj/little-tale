/**
 * objectShotWiring.test.ts — **미리 구운 사물 샷이 실제 조립 경로에서 실제로 걸리는가.**
 *
 * 🔴 왜 여기(Edge 쪽)에 있나: 이 검사는 책을 **진짜로 조립해서**(`buildAuthoredBookOutputs`)
 *    나온 sceneSpec을 그대로 넣어야 의미가 있는데, 그 모듈을 `src/` 테스트에서 부르면
 *    프런트 타입체크가 Edge 코드를 끌어와 lib 타깃 때문에 깨진다. 그래서 갈라 두었다 —
 *    `src/lib/objectShotArt.test.ts`에는 Edge를 안 부르는 검사만 남겼다.
 *
 * 🔴 왜 이 검사가 필요했나: 처음엔 `{ shot, theme, seed, branch, page }`를 **손으로 만들어**
 *    넣고 초록을 봤다. 그런데 실제 wire에는 `page`가 **없었다**(sceneSpec의 형제 필드로 다닌다) —
 *    기능이 프로덕션에서 한 번도 안 돌았고 게이트는 그걸 못 봤다. 내가 만든 객체를 내가
 *    검사했기 때문이다(같은 실패의 여섯 번째 · 검수 2026-09-02가 실행으로 잡았다).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { objectShotSrc } from "../../../../src/lib/objectShotArt.ts";
import { OBJECT_SHOT_FILES } from "../../../../src/lib/objectShotManifest.ts";
import { CHARACTER_VISUAL_STYLE_VARIANTS } from "../../../../src/lib/bookTypes.ts";
import { sceneColumnsFor } from "./companionSceneColumns.ts";
import { OBJECT_PAGES_BY_COUNT } from "./companionSceneSpec.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;

/**
 * 🔴 저작(=`focus`)과 구운 것이 갈라지는 두 방향을 **둘 다** 잡는다.
 * 남는 쪽(저작은 지웠는데 파일이 남음)은 «지워진 사물»이 계속 나가는 것이고,
 * 모자란 쪽(저작은 늘었는데 안 구움)은 그 쪽만 옛 경로로 굽는 것이다 — 후자는 폴백이 받아
 * 사고는 아니지만, 미리 구우려던 이유(사람이 본 그림만 나간다)가 그 쪽에서만 깨진다.
 */
test("저작된 사물 샷 × 화풍 3벌 == 구운 것 — 양쪽 방향 모두", () => {
  const pages = [...(OBJECT_PAGES_BY_COUNT[STORYBOOK_PAGE_COUNT] ?? [])];
  const want: string[] = [];
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const branch of [0, 1] as const) {
        const cols = sceneColumnsFor(theme, seed, branch, STORYBOOK_PAGE_COUNT);
        if (!cols) continue;
        for (const page of pages) {
          if (!cols[page]?.focus) continue;
          for (let st = 0; st < CHARACTER_VISUAL_STYLE_VARIANTS.length; st++) {
            want.push(`${theme}-s${seed}${branch === 0 ? "A" : "B"}-p${page}-st${st}`);
          }
        }
      }
    }
  }
  assert.deepEqual([...OBJECT_SHOT_FILES].sort(), want.sort(),
    "저작과 구운 것이 다르다 — focus를 늘렸으면 굽고, 지웠으면 파일도 지운다");
});


/**
 * 🔴 **합성 mock으로 재지 않는다** (2026-09-02 · 검수 FAIL 반영 — 같은 실패의 여섯 번째).
 *
 * 처음엔 `{ shot, theme, seed, branch, page }`를 **손으로 만들어** 넣고 초록을 봤다. 그런데 실제
 * wire에는 `page`가 **없었다**(sceneSpec의 형제 필드로 다닌다) — 그래서 기능이 프로덕션에서
 * 한 번도 안 돌았고, 게이트는 그것을 못 봤다. 내가 만든 객체를 내가 검사했기 때문이다.
 * ⇒ 이제 **책을 실제로 조립해서**(`buildAuthoredBookOutputs`) 나온 그 sceneSpec을 그대로 넣는다.
 *   호출부가 넘기는 것(쪽 번호)도 조립 결과의 `page`를 쓴다 — 화면과 같은 출처다.
 */
async function realBookRows(theme: string, seed: number, bi: 0 | 1) {
  const [{ buildAuthoredBookOutputs }, palette] = await Promise.all([
    import("./companionBook.ts"),
    import("./companionPalette.ts"),
  ]);
  const g = palette.goalPairForSeed(theme, seed)[bi] as { id: string; value: string };
  const h = palette.helperPairForSeed(theme, seed)[0] as { id: string; value: string };
  const ep = palette.episodeFor(theme, seed) as {
    crisisSingle?: number[]; approaches?: Array<{ id: string }>;
    obstaclePlay?: { options?: Array<{ id: string }> }; mids?: Array<{ options?: Array<{ id: string }> }>;
  } | undefined;
  const set = palette.paletteV2For(theme).challengeSets[ep?.crisisSingle?.[bi] ?? 0];
  const sol = palette.solutionsForHelper(set, 0)[0] as { id?: string; value?: string } | undefined;
  const q = (answer: string, optionId: string) => ({ question: "", answer, optionId });
  const book = buildAuthoredBookOutputs({
    theme, variationSeed: seed, heroName: "별이",
    allAnswers: [
      q("출발", `${theme}.play.0`), q("살펴보기", ep?.approaches?.[0]?.id ?? ""),
      q(g.value, g.id), q(h.value, h.id),
      q("걸림돌", ep?.obstaclePlay?.options?.[0]?.id ?? ""),
      q("전진", ep?.mids?.[0]?.options?.[0]?.id ?? ""),
      q(sol?.value ?? "", sol?.id ?? ""), q("축하", `${theme}.celebrate.0`),
    ],
  }) as { outline20: Array<{ page: number; sceneSpec?: unknown }> };
  return book.outline20;
}

test("🔴 실제로 조립한 책에서 사물 샷이 미리 구운 그림으로 바뀐다 — 합성 mock 아님", async () => {
  const style = CHARACTER_VISUAL_STYLE_VARIANTS[0];
  const rows = await realBookRows("adventure", 0, 0);   // adventure-s0A: p2가 사물 샷(구워져 있다)
  const p2 = rows.find((r) => r.page === 2)!;
  assert.equal((p2.sceneSpec as { shot?: string }).shot, "object", "이 책 p2가 사물 샷이 아니다 — 전제가 깨졌다");
  assert.equal(
    objectShotSrc(p2.sceneSpec as never, p2.page, style),
    "/assets/object-shots/adventure-s0A-p2-st0.webp",
    "실제 wire 값으로는 안 바뀐다 — 배선이 끊겼다",
  );
  // 화풍 3벌이 각각 자기 파일로 간다.
  CHARACTER_VISUAL_STYLE_VARIANTS.forEach((v, i) => {
    assert.equal(objectShotSrc(p2.sceneSpec as never, p2.page, v),
      `/assets/object-shots/adventure-s0A-p2-st${i}.webp`);
  });
  // 사물 샷이 아닌 쪽은 안 바꾼다.
  const p1 = rows.find((r) => r.page === 1)!;
  assert.equal(objectShotSrc(p1.sceneSpec as never, p1.page, style), null);
});

/**
 * 🔴 **유료 쪽도 바꾼다** — 편집장 판정 2026-09-02(ADR-0051).
 *
 * 한때 「무료 구간만」으로 두었다가 되돌렸다. 그 분기의 근거(«무료라 정적으로 내줘도 안 샌다»)는
 * **지금 모델에서만** 성립하고, ADR-0049를 켜면 책의 모든 쪽이 결제 뒤가 되어 뜻을 잃는다.
 * 지금 유저가 0이고 유저는 켜는 날 오므로, 오늘의 모델에 맞춰 가르면 낡을 코드를 미리 쓰는 것이다.
 * 이 테스트가 그 판정을 못 박는다 — 되돌리려면 ADR-0051을 먼저 뒤집어야 한다.
 */
test("유료 쪽(p8)도 미리 구운 그림을 쓴다 — 쪽으로 가르지 않는다(ADR-0051)", async () => {
  const style = CHARACTER_VISUAL_STYLE_VARIANTS[0];
  const rows = await realBookRows("growth", 0, 0);      // growth-s0A: p8이 사물 샷
  const p8 = rows.find((r) => r.page === 8)!;
  assert.equal((p8.sceneSpec as { shot?: string }).shot, "object", "이 책 p8이 사물 샷이 아니다 — 전제가 깨졌다");
  assert.ok(OBJECT_SHOT_FILES.includes("growth-s0A-p8-st0"), "그 파일이 구워져 있어야 이 검사가 의미 있다");
  assert.equal(objectShotSrc(p8.sceneSpec as never, p8.page, style),
    "/assets/object-shots/growth-s0A-p8-st0.webp",
    "유료 쪽인데 안 바꿨다 — 쪽으로 가르지 않기로 했다(ADR-0051)");
});

test("모르는 것이 하나라도 있으면 안 바꾼다 — 최악이 «전과 같음»이어야 한다", async () => {
  const style = CHARACTER_VISUAL_STYLE_VARIANTS[0];
  const rows = await realBookRows("adventure", 0, 0);
  const spec = rows.find((r) => r.page === 2)!.sceneSpec as Record<string, unknown>;

  assert.equal(objectShotSrc(undefined, 2, style), null, "spec이 없다");
  assert.equal(objectShotSrc(spec as never, undefined, style), null, "쪽을 모른다");
  assert.equal(objectShotSrc(spec as never, 2, undefined), null, "화풍을 모른다");
  assert.equal(objectShotSrc(spec as never, 2, "Watercolor storybook."), null, "모르는 화풍이다");
  assert.equal(objectShotSrc({ ...spec, shot: "medium" } as never, 2, style), null, "사물 샷이 아니다");
  for (const k of ["theme", "seed", "branch"]) {
    assert.equal(objectShotSrc({ ...spec, [k]: undefined } as never, 2, style), null, `${k}를 모른다`);
  }
  // 구운 적 없는 조합(그 책 p2는 사물 샷이 아니다)은 경로를 내면 안 된다.
  assert.equal(objectShotSrc({ ...spec, branch: 1 } as never, 2, style), null, "구운 적 없는 조합");
});
