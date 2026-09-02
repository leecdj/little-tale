/**
 * sceneSpec10.test.ts — **10장 장면표의 가드** (ADR-0047 Phase 2 슬라이스 3c).
 *
 * 접기로 만들면 **조력자·조연이 마지막 쪽에서 증발한다**: `PAGE_10_FROM_15`가 옛 13(회수)·
 * 14(되짚기)를 버리는데 조력자의 마지막 등장이 옛 14, 조연의 마지막 등장이 옛 13이다.
 * 5막 소멸(슬라이스 2)·빛 곡선 절단(3b)과 같은 기전이 **네 번째**로 나온 자리 —
 * 병합된 마지막 쪽은 접기가 항상 틀린다. 그 재발을 여기서 막는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENE_TABLES, ANGLE_BY_ROLE, SUBJECT_BY_ROLE } from "./companionSceneSpec.ts";
import { PAGE_ANCHORS, arcRoleOfPage } from "../pipeline/storyStructure.ts";
import { PAGE_COUNT_10, PAGE_10_ROLES } from "../pageMap10.ts";

const T10 = SCENE_TABLES[PAGE_COUNT_10];
const A10 = PAGE_ANCHORS[PAGE_COUNT_10]!;
const LAST = PAGE_COUNT_10;

// ── 이 슬라이스가 존재하는 이유 ──────────────────────────────────────────
test("마지막 쪽에 조력자와 조연이 **둘 다** 남아 있다 — 접기가 증발시키던 자리", () => {
  assert.ok(T10.helperPages.has(LAST), `p${LAST}(${PAGE_10_ROLES[LAST - 1]})에 조력자가 없다 — 마지막 그림이 혼자가 된다`);
  assert.ok(T10.helpeePages.includes(LAST), `p${LAST}에 조연이 없다`);
  assert.ok(T10.helperExpression[LAST]?.length > 10, `p${LAST} 조력자 표정이 비었다`);
  assert.ok(T10.helperAction[LAST]?.length > 10, `p${LAST} 조력자 동작이 비었다`);
  assert.ok(T10.helpeeExpression[LAST]?.length > 10, `p${LAST} 조연 표정이 비었다`);
  assert.ok(T10.helpeeAction[LAST]?.length > 10, `p${LAST} 조연 동작이 비었다`);
});

test("조력자 등장이 «결심 쪽부터 끝까지» 끊기지 않는다", () => {
  // 15장 계약: 조력자는 결심(합류)부터 마지막까지 함께 간다. 중간에 구멍이 나면 사라졌다 나타난다.
  const joinPage = PAGE_10_ROLES.findIndex((r) => r.includes("결심")) + 1;
  assert.ok(joinPage > 0, "결심 쪽을 역할표에서 못 찾았다");
  for (let p = joinPage; p <= LAST; p++) {
    assert.ok(T10.helperPages.has(p), `p${p}에서 조력자가 빠졌다 — 합류(p${joinPage}) 뒤로는 끊기면 안 된다`);
  }
  assert.ok(!T10.helperPages.has(joinPage - 1), `p${joinPage - 1}에 조력자가 미리 나온다(합류 전)`);
});

test("표현·동작 표가 등장 쪽을 빠짐없이 덮는다", () => {
  for (const p of T10.helperPages) {
    assert.ok(T10.helperExpression[p], `조력자 p${p} 표정 없음 — «cheerful» 기본값으로 조용히 떨어진다`);
    assert.ok(T10.helperAction[p], `조력자 p${p} 동작 없음 — 위치·방향 지시가 빠진다`);
  }
  for (const p of T10.helpeePages) {
    assert.ok(T10.helpeeExpression[p], `조연 p${p} 표정 없음`);
    // 위기 쪽만 예외 — 거기선 위치·동작 대신 **주체 잠금**(SUBJECT_BY_ROLE.darkest)이 실린다.
    // 15장도 같은 구조다(옛 p9에 helpeeAction 없음) — 실수가 아니라 설계다.
    if (p !== A10.darkest) assert.ok(T10.helpeeAction[p], `조연 p${p} 동작 없음`);
  }
  assert.equal(T10.helpeeAction[A10.darkest], undefined, "위기 쪽엔 동작 대신 주체 잠금이 와야 한다");
});

// ── 앵커 파생 두 표 (각도 · 주체 잠금) ──────────────────────────────────
// 🔴 이 절이 없던 동안 두 표를 옛 쪽-키(`{4,9,11}`·`{9}`)로 **통째로 되돌려도 전 스위트가
//    초록이었다**(검수 뮤테이션 실측 2026-08-30). 상수가 아직 15라 겉보기 값이 같았기 때문이다.
//    이 파일이 «import 0» 계약을 깬 **유일한 근거**가 이 두 표의 파생인데, 그걸 아무도 안 지키고
//    있었다 — 이 슬라이스가 막으려는 «조용한 소멸»과 정확히 같은 모양이다.
test("파생: 10장에서 각도가 앵커 쪽에 정확히 실린다", () => {
  const angleAt10 = Object.fromEntries(
    [...Array(PAGE_COUNT_10)].map((_, i) => i + 1)
      .map((p) => [p, arcRoleOfPage(p, PAGE_COUNT_10)])
      .filter(([, r]) => r)
      .map(([p, r]) => [p, ANGLE_BY_ROLE[r as keyof typeof ANGLE_BY_ROLE]]),
  );
  assert.deepEqual(angleAt10, { [A10.inciting]: "high", [A10.darkest]: "low", [A10.climax]: "low" });
  // 15장에서도 같은 값이 같은 역할에 온다 — 파생이니 두 장수가 자동으로 맞아야 한다.
  const A15 = PAGE_ANCHORS[15]!;
  assert.equal(ANGLE_BY_ROLE[arcRoleOfPage(A15.inciting, 15)!], "high");
  assert.equal(ANGLE_BY_ROLE[arcRoleOfPage(A15.darkest, 15)!], "low");
});

test("파생: 주체 잠금이 10장 위기 쪽 하나에만 걸린다", () => {
  const locked = [...Array(PAGE_COUNT_10)].map((_, i) => i + 1)
    .filter((p) => { const r = arcRoleOfPage(p, PAGE_COUNT_10); return r && SUBJECT_BY_ROLE[r]; });
  assert.deepEqual(locked, [A10.darkest], `주체 잠금이 p${locked.join(",")} — 위기 쪽(p${A10.darkest}) 하나여야 한다`);
  assert.equal(SUBJECT_BY_ROLE.darkest, "helpee");
  assert.equal(SUBJECT_BY_ROLE.inciting, undefined, "곤경 쪽은 주인공이 주체다");
  assert.equal(SUBJECT_BY_ROLE.climax, undefined, "절정 쪽은 주인공이 주체다");
});

// ── 카메라 ──────────────────────────────────────────────────────────────
test("카메라: 열 쪽이 다 있고 같은 샷이 이웃하지 않는다", () => {
  const shots = [...Array(PAGE_COUNT_10)].map((_, i) => T10.shotByPage[i + 1]);
  shots.forEach((v, i) => assert.ok(v, `p${i + 1} 샷이 비었다`));
  for (let i = 1; i < shots.length; i++) {
    assert.notEqual(shots[i], shots[i - 1], `p${i}·p${i + 1}이 같은 샷 — 두 쪽이 한 장처럼 읽힌다`);
  }
  assert.equal(shots[0], "establishing", "첫 쪽은 세상을 먼저 보여준다");
  assert.equal(shots[LAST - 1], "establishing", "마지막 쪽은 장소를 넓게 되돌아본다");
});

test("카메라: 앵커 쪽이 그 쪽의 거리를 받는다", () => {
  assert.equal(T10.shotByPage[A10.inciting], "close", "문제 쪽은 표정이 사건이다");
  assert.equal(T10.shotByPage[A10.darkest], "close", "위기 쪽은 표정이 사건이다");
  assert.equal(T10.shotByPage[A10.climax], "full", "절정 쪽은 해내는 전신이다");
});

// ── 군중 ────────────────────────────────────────────────────────────────
test("군중: 저작된 쪽이 10장 범위 안이고, 축하가 접힌 쪽에 기본 군중이 온다", () => {
  assert.equal(T10.crowdByPage[LAST], "distant-few", "축하가 접힌 마지막 쪽에 군중이 없다");
  for (const [theme, bySeed] of Object.entries(T10.crowdPages)) {
    for (const [seed, byPage] of Object.entries(bySeed)) {
      for (const page of Object.keys(byPage).map(Number)) {
        assert.ok(page >= 1 && page <= PAGE_COUNT_10, `${theme} s${seed}의 군중 쪽 p${page}가 10장 밖 — 조용히 무시된다`);
      }
    }
  }
});

// ── 무음 금지 · 병존 ────────────────────────────────────────────────────
test("무음 금지: 등록 안 된 장수는 조용히 15장으로 떨어지지 않는다", () => {
  assert.equal(SCENE_TABLES[12], undefined);
  assert.equal(SCENE_TABLES[20], undefined);
});

// 컷오버 걸쇠(상수가 아직 15인가)는 **`pageMap10.test.ts` 한 곳**이 진다 — 여기서 또 재면
// 컷오버가 7개 파일을 붉히고, 그 무더기를 치우는 동안 진짜 결함이 섞여 들어간다.
test("병존: 15장 벌이 그대로다 (걸쇠는 pageMap10.test.ts)", () => {
  const T15 = SCENE_TABLES[15];
  assert.equal(T15.helperPages.size, 9);
  assert.equal(T15.helpeePages.length, 10);
  assert.equal(Object.keys(T15.shotByPage).length, 15);
  assert.ok(T15.helperPages.has(14), "15장 조력자의 마지막 등장(p14)이 사라졌다");
});

/* ══ 샷 배치 — 인물 없는 쪽 (2026-09-02 · 편집장 회신 「둘 다 넣는다」) ═══════════════
 *
 * ## 왜 생겼나
 * 48권 × 10쪽의 **실제 프롬프트 480개**를 뽑아 재니 **주인공이 안 나오는 쪽이 0개**였다.
 * 카메라 거리는 넷으로 갈렸지만 렌즈가 향하는 대상이 언제나 같은 아이라, 열 장이
 * 「같은 아이의 열 가지 포즈」로 보였다. `OBJECT_SHOT`은 2026-08-04에 설계돼 있었고
 * 프롬프트 경로(`cast.length === 0`이면 mood·cast 블록이 갈린다)까지 다 있었는데
 * **한 쪽도 배정되지 않아** 2년 가까이 한 번도 안 밟혔다.
 *
 * ## 지키는 것
 * 사물 샷은 세 가지가 **동시에** 맞아야 성립한다 — 하나라도 어긋나면 프롬프트가 자기와 싸운다:
 *   ① cast가 비어 있다   ② focus가 있다   ③ 배치 줄(인물을 어디 세우나)이 안 실린다
 */
import { buildCameraBlock as camBlock } from "./image.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { goalPairForSeed, helperPairForSeed, episodeFor, paletteV2For, solutionsForHelper } from "./companionPalette.ts";

const THEMES_FOR_TEST = ["adventure", "magic", "family", "friendship", "growth", "nature"] as const;

/** 한 권을 기본 선택으로 조립해 쪽 목록을 낸다 — 사물 샷은 조립까지 가야 보인다. */
function bookRowsFor(theme: string, seed: number, bi: 0 | 1): Array<{ page: number; sceneSpec?: unknown }> {
  const g = goalPairForSeed(theme, seed)[bi], h = helperPairForSeed(theme, seed)[0];
  const ep = episodeFor(theme, seed) as { crisisSingle?: number[]; approaches?: Array<{ id: string }>;
    obstaclePlay?: { options?: Array<{ id: string }> }; mids?: Array<{ options?: Array<{ id: string }> }> } | undefined;
  const set = paletteV2For(theme).challengeSets[ep?.crisisSingle?.[bi] ?? 0];
  const sol = solutionsForHelper(set, 0)[0] as { id?: string; value?: string } | undefined;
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

const OBJ_PAGES = [2, 8] as const;

/**
 * 🔴 **운영과 같은 조건으로 프롬프트를 뽑는다** (2026-09-02 · 검수 3차 반영 — 같은 사고 세 번째).
 *
 * 앞선 두 라운드에서 게이트가 초록이었는데 라이브는 아니었다. 원인은 매번 같았다 —
 * 테스트가 **운영이 넘기는 인자를 안 넘겼다.** 그러면 그 인자가 여는 블록들이 애초에 빈 문자열이 되고,
 * 검사는 «나가지 않는 프롬프트»를 재고 통과한다. 실제로 그렇게 빠졌던 것:
 *   · `attachedReferencePortrait: true` → `REFERENCE PORTRAIT` 블록(「the character design stays identical」)
 *   · `visualAnchor.appearance` 채움  → `CHARACTER LOCK` 블록(「MUST-PRESERVE … Hair/Eyes/Face」)
 * 운영에서는 **둘 다 항상 켜져 있다**(`PreviewStory.tsx`가 `shot`과 무관하게 초상을 늘 보내고,
 * `generate-images`가 그대로 첨부한다). ⇒ 이 픽스처를 쓰지 않는 프롬프트 검사는 만들지 말 것.
 */
const LIVE_BIBLE = {
  characterName: "별이", characterType: "animal", traits: ["다정함"], ability: "",
  visualAnchor: {
    description: "A cute young bunny character named 별이 with exactly two long ears held straight up",
    selectedImageUrl: "", signatureFeatures: ["어린 토끼", "크림색 털"],
    artStyle: "3D cute CGI character.",
    appearance: {
      hair: "soft cream fur", eyes: "bright brown", face: "round", build: "chubby",
      outfit: "a warm-colored little jacket", accessories: "none",
      signature: "two long ears held straight up",
      fullDescription: "a cream bunny with two long upright ears in a warm jacket",
    },
  },
  behaviorRules: [], signatureItem: "", consistencyRules: ["모든 페이지에서 같은 얼굴·머리·옷·색을 유지"],
};
const LIVE_HERO = { name: "별이", species: "animal", description: "A cute young bunny" } as never;
/** 운영 호출부와 같은 옵션 — 초상은 사물 샷에도 **항상** 첨부된다. */
const liveOpts = (sceneSpec: unknown) => ({ sceneSpec, attachedReferencePortrait: true } as never);

/** 사물 샷에서 «인물을 그리라»고 말하는 문구 전수. 하나라도 남으면 프롬프트가 자기와 싸운다. */
const DRAW_THE_CHARACTER = [
  /must appear in EVERY image/,
  /Keep the EXACT same face/,
  /MAIN CHARACTER/,
  /CHARACTER LOCK/,
  /MUST-PRESERVE/,
  /must look IDENTICAL/i,
  /Consistent character design with the reference/,
  /the character design stays identical/,
  /no animal|no creature/i,
];

test("사물 샷은 focus가 있을 때만 성립한다 — 셋이 함께 맞거나, 아예 안 켜지거나", () => {
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    const rows = bookRowsFor(t, s, bi);
    for (const r of rows) {
      const sp = r.sceneSpec as { shot?: string; cast?: unknown[]; focus?: string } | undefined;
      if (!sp) continue;
      if (sp.shot === "object") {
        assert.equal(sp.cast?.length ?? -1, 0, `${t}/s${s}/${bi} p${r.page}: 사물 샷인데 cast가 남았다`);
        assert.ok(sp.focus && sp.focus.length > 10, `${t}/s${s}/${bi} p${r.page}: 사물 샷인데 focus가 없다`);
      }
      // 역도 — focus를 적어 놓고 사물 샷이 아니면 그 저작이 죽는다.
      if (sp.focus) assert.equal(sp.shot, "object", `${t}/s${s}/${bi} p${r.page}: focus가 있는데 사물 샷이 아니다`);
    }
  }
});

test("사물 샷 자리는 p2·p8 둘뿐이다 — 다른 쪽이 조용히 인물을 잃지 않는다", () => {
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    for (const r of bookRowsFor(t, s, bi)) {
      const sp = r.sceneSpec as { shot?: string } | undefined;
      if (sp?.shot === "object") {
        assert.ok((OBJ_PAGES as readonly number[]).includes(r.page),
          `${t}/s${s}/${bi} p${r.page}: 사물 샷이 예정에 없던 쪽에 섰다`);
      }
    }
  }
});

/**
 * 🔴 **블록 하나가 아니라 «나가는 프롬프트 전체»를 본다** (2026-09-02 · 검수 2차 반영).
 *
 * 1차에서 이 테스트는 `buildCameraBlock`만 재고 초록이었다. 그런데 모순은 **다른 블록에** 있었다 —
 * `SCENE CAST`가 「no animal, no creature」를 그대로 못 박고 있어, CAMERA 문구만 좁힌 것이
 * 아무 효력이 없었다. **자기가 잰다고 믿는 것을 안 재고 있었다**(DEV-LESSONS 같은 제목의 항목).
 * 그래서 이제 48권 사물 샷 전수의 **완성 프롬프트**를 뽑아 검사한다.
 */
test("🔴 사물 샷 «완성 프롬프트»가 자기와 싸우지 않는다 — 블록 하나가 아니라 전체를 본다", async () => {
  const { buildPageImagePrompt } = await import("./image.ts");
  let checked = 0;
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    for (const r of bookRowsFor(t, s, bi)) {
      const sp = r.sceneSpec as { shot?: string; critter?: string } | undefined;
      if (sp?.shot !== "object") continue;
      checked++;
      const p = String(buildPageImagePrompt(LIVE_HERO, r.page, "본문", undefined, LIVE_BIBLE as never, liveOpts(sp)));
      const where = `${t}/s${s}/${bi} p${r.page}`;
      assert.match(p, /NO people and none of the story's characters appear/, `${where}: 인물 금지 문장이 없다`);
      assert.match(p, /hidden background creature may still be tucked at an edge/,
        `${where}: 곁가지 예외가 빠졌다 — 숨은 친구가 두 쪽에서 사라진다`);
      /* 🔴 이 목록이 이 테스트의 값어치다. 「그려라」가 **어느 블록에든** 남으면 프롬프트가 자기와
         싸운다 — 한 자리씩 고치면 나머지가 이긴다(검수 3차에서 다섯 자리를 더 찾았다). */
      for (const re of DRAW_THE_CHARACTER) {
        assert.doesNotMatch(p, re, `${where}: 「${re.source}」가 남아 사물 샷과 싸운다`);
      }
      assert.match(p, /STYLE REFERENCE ONLY|ART STYLE/, `${where}: 화풍 앵커까지 사라졌다`);
      /* 배치 표의 문구만 본다 — 「main character」는 화풍·세계관 블록에도 나오는 상용구라
         넓게 잡으면 게이트가 엉뚱한 것을 재고 붉어진다(1차에서 그렇게 붉어졌다). */
      assert.doesNotMatch(p, /the character is behind it|the characters? stands?|place the character/i,
        `${where}: 인물 배치 줄이 실렸다`);
      if (sp.critter) assert.match(p, /HIDDEN FRIEND/, `${where}: 곁가지가 있는데 블록이 없다`);
    }
  }
  assert.ok(checked >= 25, `사물 샷이 ${checked}건밖에 안 잡혔다 — 저작이 안 읽히고 있다`);
});

test("focus가 없으면 사물 샷 문장 자체를 안 낸다 — 「무엇인지 모르는 사물」보다 현행이 낫다", () => {
  const withFocus = camBlock("object", undefined, 2, "a small grey pebble with a tree carved on it");
  assert.match(withFocus, /a small grey pebble/, "focus가 문장에 안 들어갔다");
  assert.doesNotMatch(camBlock("object", undefined, 2), /still-life close-up/,
    "focus 없이 사물 샷 문장이 나갔다");
});

/**
 * 🔴 **사물 샷에는 조역도 없다** — 파일럿 실측(2026-09-02)에서 `adventure s0A` p8에 잠든 곰이
 * 그대로 나왔다. 「no animal, no creature」라고 못 박은 쪽에서. cast만 비우고 `extras`를 남긴
 * 탓이다 — 조역은 cast가 아니라 별도 칸이라 «인물을 비운다»가 한 곳에서만 걸렸다.
 */
test("사물 샷 쪽은 조역도 비어 있다 — 인물을 비우는 자리가 둘이다", () => {
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    for (const r of bookRowsFor(t, s, bi)) {
      const sp = r.sceneSpec as { shot?: string; extras?: unknown[] } | undefined;
      if (sp?.shot === "object") {
        assert.equal(sp.extras?.length ?? 0, 0, `${t}/s${s}/${bi} p${r.page}: 사물 샷인데 조역이 남았다`);
      }
    }
  }
});

/**
 * 🔴 **책 팔레트는 열 장이 함께 쓴다** (2026-09-02 · 편집장 「화풍도 구조적으로 일관되게」).
 *
 * 파일럿에서 한 권의 계절이 흔들렸다 — p1 초록 여름 · p5 가을 · p8 짙은 초록. `scenery`가
 * 쪽마다 자기 색을 말해서다. 권 단위 앵커를 넣고 다시 구우니 열 장이 같은 가을이 됐다.
 * 여기서는 **그 앵커가 모든 쪽에 실리는지**만 본다(색이 예쁜지는 콘택트시트에서 사람이 본다).
 */
test("팔레트를 저작한 책은 열 장 전부가 같은 팔레트를 싣는다", async () => {
  const { bookPaletteFor } = await import("./companionSceneColumns.ts");
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) {
    const pal = bookPaletteFor(t, s);
    for (const bi of [0, 1] as const) {
      const rows = bookRowsFor(t, s, bi);
      for (const r of rows) {
        const got = (r.sceneSpec as { palette?: string } | undefined)?.palette;
        if (pal) assert.equal(got, pal, `${t}/s${s}/${bi} p${r.page}: 팔레트가 안 실렸거나 다르다`);
        else assert.equal(got, undefined, `${t}/s${s}/${bi} p${r.page}: 미저작인데 팔레트가 실렸다`);
      }
    }
  }
});

test("팔레트 줄은 무대 서술을 이긴다고 프롬프트가 말한다 — 자리가 곧 효력이다", async () => {
  const { buildPageImagePrompt } = await import("./image.ts");
  const rows = bookRowsFor("adventure", 0, 0);
  const p = String(buildPageImagePrompt(
    { name: "별이", species: "animal" } as never, 1, "본문",
    undefined, undefined, { sceneSpec: rows[0].sceneSpec as never },
  ));
  assert.match(p, /BOOK PALETTE/, "팔레트 블록이 프롬프트에 없다");
  assert.match(p, /THIS PALETTE WINS/, "무대 색과 충돌할 때 어느 쪽이 이기는지 안 적혀 있다");
  // 무대 서술 **뒤**에 와야 이긴다 — 순서가 곧 계약이다.
  assert.ok(p.indexOf("BOOK PALETTE") > p.indexOf("FIXED SCENERY"),
    "팔레트가 무대 서술보다 앞에 있다 — 뒤 문장이 이기므로 효력이 없다");
});

/**
 * 🔴 **사물 샷은 «비어 있던 쪽»에만 선다** (2026-09-02 · 저작 게이트).
 *
 * 사물 샷은 그 쪽의 인물을 **조용히 지운다** — cast도 extras도. 조력자가 사라지는 건 의도다
 * (카메라가 물건을 본다). 그러나 **조연(helpee)** 과 **조역(extras)** 은 다르다: 그 쪽 산문이
 * 이름을 부르는 인물이고, 지우면 글과 그림이 어긋난다. 실제로 48권 중 p2는 절반이
 * 「아이가 발견한 것 = 살아 있는 조연」이다(아기 토끼·곰인형·우는 친구·꼬마 요정…).
 *
 * 그래서 «어느 권에 focus를 적는가»는 취향이 아니라 **계산 가능한 조건**이다:
 *   그 쪽에 조연도 조역도 없을 때만 적는다. 이 테스트가 그 조건을 강제한다 —
 *   나중에 조연 등장 쪽이 바뀌거나 조역이 늘면, 그때 붉어지는 것이 맞다.
 */
test("focus를 적은 쪽엔 원래도 조연·조역이 없다 — 사물 샷이 인물을 지우지 않는다", async () => {
  const [{ sceneColumnsFor }, { sceneExtrasFor }, { remapPagesFor }] = await Promise.all([
    import("./companionSceneColumns.ts"), import("./companionSceneExtras.ts"), import("../pageMap10.ts"),
  ]);
  const defaultHelpeePages = SCENE_TABLES[10].helpeePages;
  let authored = 0;
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    const cols = sceneColumnsFor(t, s, bi, 10) ?? {};
    const goal = goalPairForSeed(t, s)[bi] as { helpee?: { name: string; pages?: number[] } };
    const helpeePages = goal.helpee
      ? (goal.helpee.pages?.length ? remapPagesFor(goal.helpee.pages, 10) : [...defaultHelpeePages])
      : [];
    const extras = sceneExtrasFor(t, s, bi, 10) ?? {};
    for (const page of OBJ_PAGES) {
      if (!cols[page]?.focus) continue;
      authored++;
      assert.ok(!helpeePages.includes(page),
        `${t}/s${s}/${bi} p${page}: focus를 적었는데 이 쪽엔 조연(${goal.helpee?.name})이 선다 — 사물 샷이 그를 지운다`);
      assert.equal(extras[page]?.length ?? 0, 0,
        `${t}/s${s}/${bi} p${page}: focus를 적었는데 이 쪽엔 조역이 선다 — 사물 샷이 그를 지운다`);
    }
  }
  // 저작이 통째로 안 읽히는 사고(키를 잘못 적었다)를 0건 통과로 넘기지 않는다.
  assert.ok(authored >= 25, `focus 저작이 ${authored}건밖에 안 읽혔다 — 표 키(옛 20장 번호)를 의심하라`);
});

/**
 * 책 팔레트는 **전 시드 저작**이 목표였다(편집장 「10장이 다 일관되게」). 한 시드라도 비면
 * 그 책만 팔레트 없이 나가고, 계절이 흔들리는 옛 상태로 돌아간다 — 조용히.
 */
test("책 팔레트는 24시드 전부 저작돼 있다", async () => {
  const { bookPaletteFor } = await import("./companionSceneColumns.ts");
  const missing: string[] = [];
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) if (!bookPaletteFor(t, s)) missing.push(`${t}/s${s}`);
  assert.deepEqual(missing, [], `팔레트 미저작 시드: ${missing.join(", ")}`);
});

/**
 * 🔴 **사물 샷 프롬프트에 FIXED PROPS 블록이 없다** (2026-09-02 · 검수 FAIL 반영).
 *
 * 그 블록은 「If the scene text implies a different look, THIS list wins」라고 못 박는다.
 * 사물 샷에서는 `focus`가 바로 그 사물을 다시 서술하므로, 둘이 같이 나가면 **focus가 진다** —
 * 자연 s1A p8에서 「닫힌 꽃」(props)이 「열리기 시작하는 꽃」(focus)을 이길 자리였다.
 * cast·extras를 비운 것과 **같은 이유·같은 자리의 세 번째 얼굴**이라, 같은 강도로 잠근다.
 */
test("사물 샷 프롬프트엔 FIXED PROPS가 없다 — 소품 목록이 focus를 이기지 못한다", async () => {
  const { buildPageImagePrompt } = await import("./image.ts");
  let checked = 0;
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    for (const r of bookRowsFor(t, s, bi)) {
      const sp = r.sceneSpec as { shot?: string } | undefined;
      if (sp?.shot !== "object") continue;
      checked++;
      const p = String(buildPageImagePrompt(LIVE_HERO, r.page, "본문", undefined, LIVE_BIBLE as never, liveOpts(sp)));
      assert.doesNotMatch(p, /FIXED PROPS/, `${t}/s${s}/${bi} p${r.page}: 사물 샷에 소품 목록이 실렸다`);
      // 무대와 팔레트는 남아야 한다 — 사물이 아니라 «사물이 놓인 곳»이라 이중 서술이 아니다.
      assert.match(p, /FIXED SCENERY/, `${t}/s${s}/${bi} p${r.page}: 사물 샷이 무대까지 잃었다`);
    }
  }
  assert.ok(checked >= 25, `사물 샷이 ${checked}건밖에 안 잡혔다 — 저작이 안 읽히고 있다`);
});

/**
 * 🔴 **팔레트는 장수와 무관하다 — 의도다** (2026-09-02 · 검수 [경고] 반영).
 *
 * 사물 샷은 `OBJECT_PAGES_BY_COUNT[15] = new Set()`으로 15장 벌에서 꺼 두었다(롤백 경로 보존).
 * 팔레트는 **끄지 않는다.** 이유: 계절이 흔들린 원인은 장수가 아니라 **두 벌이 함께 쓰는
 * `scenery` 상수**다 — 15장으로 되돌리면 그 결함이 그대로 돌아온다. 롤백 경로를 «더 나쁜 상태»로
 * 보존하는 것은 보존이 아니다. 그래서 15장에도 실리고, 그 사실을 여기서 못 박는다
 * («우발적으로 새는 것»과 «의도해서 켠 것»은 코드가 같아도 계약이 다르다).
 */
test("팔레트는 15장 벌에도 실린다 — 롤백해도 계절이 안 흔들린다(의도)", async () => {
  const [{ buildSceneSpecForPage }, { bookPaletteFor }] = await Promise.all([
    import("./companionSceneSpec.ts"), import("./companionSceneColumns.ts"),
  ]);
  const pal = bookPaletteFor("adventure", 0);
  assert.ok(pal, "adventure/s0 팔레트가 없다 — 이 테스트의 전제가 깨졌다");
  const spec = buildSceneSpecForPage(1, {
    beat: "b", emotion: "joyful", background: "숲속 산책길", heroName: "별이",
    theme: "adventure", seed: 0, palette: pal ?? undefined,
  });
  assert.equal(spec.palette, pal, "장수와 무관하게 팔레트가 실려야 한다");
});

/**
 * 🔴 **사물 샷 프롬프트가 「이 캐릭터를 그려라」고 말하지 않는다** (2026-09-02 · 여섯 번째 자리).
 *
 * 캐릭터 블록은 「SIGNATURE FEATURES (must appear in **EVERY image**)」·「Keep the EXACT same
 * face, body shape…」라고 못 박는다. 인물이 없는 쪽에서 그것이 「NO people…」과 싸우면
 * **동전 던지기가 된다** — 사전 생성 실험에서 책 뒤로 토끼 귀 두 개가 올라왔다.
 * 화풍 앵커(artStyle·참조 초상)는 남겨야 한다(없으면 사진으로 미끄러진다). 그래서
 * 「그리라는 말」만 사라졌는지를 잰다.
 */
test("사물 샷 프롬프트는 캐릭터를 «그리라»고 말하지 않는다 — 화풍 참조로만 남는다", async () => {
  const { buildPageImagePrompt } = await import("./image.ts");
  let checked = 0;
  for (const t of THEMES_FOR_TEST) for (let s = 0; s < 4; s++) for (const bi of [0, 1] as const) {
    for (const r of bookRowsFor(t, s, bi)) {
      const sp = r.sceneSpec as { shot?: string } | undefined;
      if (sp?.shot !== "object") continue;
      checked++;
      const where = `${t}/s${s}/${bi} p${r.page}`;
      const p = String(buildPageImagePrompt(LIVE_HERO, r.page, "본문", undefined, LIVE_BIBLE as never, liveOpts(sp)));
      for (const re of DRAW_THE_CHARACTER) {
        assert.doesNotMatch(p, re, `${where}: 「${re.source}」가 남았다 — 운영 조건에서 인물을 부른다`);
      }
      assert.match(p, /ART STYLE|STYLE REFERENCE ONLY/, `${where}: 화풍 앵커까지 사라졌다`);
      assert.match(p, /STYLE sample|STYLE SAMPLE/, `${where}: 초상이 «화풍 표본»이라는 말이 없다`);
    }
  }
  assert.ok(checked >= 25, `사물 샷이 ${checked}건밖에 안 잡혔다`);
});

test("인물 있는 쪽은 캐릭터 블록이 그대로다 — 무회귀", async () => {
  const { buildPageImagePrompt } = await import("./image.ts");
  const rows = bookRowsFor("adventure", 0, 0);
  const p1 = rows.find((r) => r.page === 1);
  const p = String(buildPageImagePrompt(LIVE_HERO, 1, "본문", undefined, LIVE_BIBLE as never, liveOpts(p1!.sceneSpec)));
  assert.match(p, /MAIN CHARACTER \(STRICT - DO NOT CHANGE\)/, "인물 쪽에서 주인공 블록이 사라졌다");
  assert.match(p, /must appear in EVERY image/, "인물 쪽의 서명 특징 지시가 사라졌다");
  /* 🔴 픽스처가 정말 운영 조건인지 이 테스트가 스스로 확인한다 — 이 두 줄이 없으면
     사물 샷 검사도 또 «안 나가는 프롬프트»를 잰 것이 된다(같은 사고 세 번 냈다). */
  assert.match(p, /CHARACTER LOCK/, "픽스처가 운영 조건이 아니다 — appearance가 안 채워졌다");
  assert.match(p, /REFERENCE PORTRAIT/, "픽스처가 운영 조건이 아니다 — 초상 첨부가 꺼져 있다");
});
