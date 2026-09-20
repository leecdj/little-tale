/**
 * artStyleContract.test.ts — 화풍 3종 문자열이 지켜야 하는 계약.
 *
 * ## 왜 이 파일이 생겼나 (2026-09-16 실사고)
 *
 * 화풍 셋 중 둘이 「3D cute CGI **character**.」·「2D anime chibi **character**.」였다 —
 * 재질(medium)을 **인물에** 매어 둔 문장이다. `image.ts`는 이 블록을 「재질의 유일한 권위」로
 * 선언하는데, 인물이 작아지거나 **아예 없어지는 쪽**에서는 그 권위가 가리킬 대상이 사라진다.
 * 빈자리는 프롬프트가 곳곳에서 반복하는 「children's storybook illustration」이 채웠고,
 * 그 말의 기본값이 **2D 페인팅**이었다.
 *
 * 실측:
 *   · 통제 실험(같은 장면·같은 프롬프트, 화풍만 교체) — 0번은 3D가 아니었고 1번은 절반만
 *     맞았다. 「…children's book **illustration**」인 2번만 제대로 나왔다.
 *   · 라이브 책 `62bb3cdf`(화풍 0번) 10쪽 중 **4쪽 이탈**(2·4·6·10) · 2쪽 경계.
 *     버틴 4쪽은 전부 주인공이 화면을 크게 차지한 쪽이었다.
 *
 * 여기 검사들은 **그 모양이 다시 들어오는 것**을 막는다. 문장을 다듬는 것은 자유지만,
 * 재질을 인물에 다시 매거나 조연 초상의 화풍 판정을 깨뜨리면 붉어진다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "fs";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { CHARACTER_VISUAL_STYLE_VARIANTS } from "./bookTypes.ts";
import { styleIndexOf } from "./objectShotArt.ts";

const libDir = dirname(fileURLToPath(import.meta.url));

/** 구판 전문 — 「이 모양으로 돌아가지 마라」의 표본이자, 별칭 검사의 입력. */
const LEGACY = [
  `3D cute CGI character.
Soft warm lighting, glossy eyes with white catchlights.
Smooth fur/skin, rounded chubby proportions.`,
  `2D anime chibi character.
Clean lineart, flat cel shading, bright colors.
Very large sparkly eyes, super-deformed proportions.`,
] as const;

test("재질은 «인물»이 아니라 «그림 전체»를 가리킨다 — 인물 없는 쪽에서도 붙들 말이 남는다", () => {
  CHARACTER_VISUAL_STYLE_VARIANTS.forEach((v, i) => {
    const head = v.split("\n")[0]!.trim();
    assert.ok(
      !/\bcharacter\.?$/i.test(head),
      `화풍 ${i}번의 첫 줄이 「…character.」로 끝난다: "${head}"\n` +
        `이것이 2026-09-16 이탈의 모양이다 — 인물이 없는 쪽(사물 샷)에서 재질이 증발한다. ` +
        `첫 줄은 «어떤 그림인가»여야 한다(예: "… picture-book illustration.").`,
    );
    assert.match(
      v,
      /every element in the image/i,
      `화풍 ${i}번에 «그림 전체»를 재질에 묶는 문장이 없다. ` +
        `인물이 작거나 없는 쪽에서 모델이 기본값(2D 페인팅)으로 미끄러진다.`,
    );
  });
});

test("첫 줄이 화풍의 식별자다 — 셋이 서로 달라야 한다", () => {
  const heads = CHARACTER_VISUAL_STYLE_VARIANTS.map((v) => v.split("\n")[0]!.trim());
  assert.equal(new Set(heads).size, heads.length, `첫 줄이 겹친다: ${heads.join(" / ")}`);
  CHARACTER_VISUAL_STYLE_VARIANTS.forEach((v, i) => assert.equal(styleIndexOf(v), i));
});

/**
 * 🔴 조연(helper/helpee) 초상은 **문자열을 정규식으로 되읽어** 화풍 슬롯을 고른다
 * (`helperPortrait.styleIdxFromArtStyle`). 그래서 화풍 0번 문장에 「anime」·「chibi」·「cel」이
 * 한 낱말이라도 섞이면 **조연만 다른 화풍으로 그려진다** — 그리고 그건 조연이 나오는 쪽에서만
 * 보이므로 눈으로 거의 안 걸린다.
 *
 * 정규식을 여기 베껴 쓰지 않고 **소스에서 읽는다** — 베끼면 그쪽이 바뀌는 날 이 검사가
 * 조용히 낡은 규칙을 지키게 된다(그 모양이 바로 이 버그다).
 */
test("조연 초상도 같은 화풍으로 간다 — 낱말 무리를 넘지 않는다", () => {
  const src = readFileSync(join(libDir, "helperPortrait.ts"), "utf8");
  const rules = [...src.matchAll(/if\s*\(\/([^/]+)\/\.test\(s\)\)\s*return\s*(\d)/g)]
    .map(([, pattern, idx]) => ({ re: new RegExp(pattern!), idx: Number(idx) }));
  assert.ok(
    rules.length >= 2,
    "helperPortrait.styleIdxFromArtStyle의 분기를 못 읽었다 — 구조가 바뀌었으면 이 검사도 고쳐야 한다",
  );

  const classify = (artStyle: string): number => {
    const s = artStyle.toLowerCase();
    for (const { re, idx } of rules) if (re.test(s)) return idx;
    return 0;
  };

  CHARACTER_VISUAL_STYLE_VARIANTS.forEach((v, i) => {
    assert.equal(
      classify(v),
      i,
      `화풍 ${i}번 문장이 ${classify(v)}번으로 읽힌다 — 다른 무리의 낱말이 섞였다.\n` +
        `규칙: ${rules.map((r) => r.re.source + "→" + r.idx).join(" , ")}\n` +
        `본문: ${JSON.stringify(v.slice(0, 160))}`,
    );
  });
});

/**
 * 🔴 **사본을 두지 마라** (2026-09-16 검수 [심각]).
 *
 * 화풍 문자열은 여러 곳에서 「프런트 import 회피」를 이유로 인라인 복제돼 있었다 —
 * `scripts/bookPageRender.ts`(랜딩 샘플북·48권 통독 렌더) · `measure_render_baseline.ts`
 * (**화풍 축을 재는 도구 그 자체**) · `pilot_scene_spec_render.ts`.
 * 정본을 고친 날 사본은 구문장 그대로였고, 그래서 **화풍을 판정하는 도구가 전/후 같은
 * 프롬프트를 렌더할 뻔했다.** 「내가 판정하는 그림 = 아이가 받는 그림」이 정확히 그 축에서 깨진다.
 *
 * 그래서 사본을 없애고, **다시 생기면 붉어지게** 한다. 허용 목록은 세 자리뿐이다:
 *   · 정본(`bookTypes.ts`)  · 엣지 사본(`characterImageStyles.ts` — 동기 테스트가 지킨다)
 *   · 구판 별칭표(`objectShotArt.ts`)  · 테스트 픽스처(*.test.ts)
 */
test("화풍 문자열 사본이 코드 어디에도 없다 — 정본 하나만 본다", () => {
  const repo = resolve(libDir, "..", "..");
  const ALLOW_NEW = ["src/lib/bookTypes.ts", "supabase/functions/_shared/characterImageStyles.ts"];
  const ALLOW_LEGACY = ["src/lib/objectShotArt.ts"];
  const SKIP = new Set(["node_modules", ".git", "dist", "_versions", "docs", "public", "supabase/.temp"]);

  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(e.name)) continue;
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(e.name)) files.push(full);
    }
  };
  for (const root of ["src", "supabase", "scripts"]) walk(join(repo, root));

  const newHeads = CHARACTER_VISUAL_STYLE_VARIANTS.map((v) => v.split("\n")[0]!.trim());
  const legacyHeads = LEGACY.map((v) => v.split("\n")[0]!.trim());
  const offenders: string[] = [];

  for (const full of files) {
    const rel = full.slice(repo.length + 1);
    if (/\.test\.tsx?$/.test(rel)) continue;              // 픽스처·설명은 허용
    const body = readFileSync(full, "utf8");
    for (const head of newHeads) {
      if (body.includes(head) && !ALLOW_NEW.includes(rel)) {
        offenders.push(`${rel} — 새 화풍 문자열 사본 ("${head}")`);
      }
    }
    for (const head of legacyHeads) {
      if (body.includes(head) && !ALLOW_LEGACY.includes(rel)) {
        offenders.push(`${rel} — 구 화풍 문자열 사본 ("${head}")`);
      }
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `화풍 문자열을 베껴 쓴 파일이 있다 — 정본이 바뀌는 날 이쪽만 옛 화풍으로 남는다:\n` +
      offenders.map((o) => "  · " + o).join("\n") +
      `\n\n고치는 법: import { CHARACTER_VISUAL_STYLE_VARIANTS } from "<경로>/src/lib/bookTypes.ts"\n` +
      `(bookTypes.ts는 import가 없는 순수 상수 모듈이라 스크립트에서 끌어와도 프런트 의존이 안 딸려온다)`,
  );
});

/**
 * 🔴 이미 DB에 있는 책들의 `story_bible.visualAnchor.artStyle`은 **구 문자열 그대로**다.
 * 별칭이 없으면 그 책들은 미리 구운 사물 샷을 조용히 잃고(아무 데서도 404가 안 난다)
 * 아이마다 그 자리에서 굽는 주사위로 돌아간다.
 */
test("구 화풍 문자열도 같은 번호로 읽힌다 — 이미 만든 책이 미리 구운 그림을 잃지 않는다", () => {
  assert.equal(styleIndexOf("3D cute CGI character."), 0);
  assert.equal(styleIndexOf("2D anime chibi character."), 1);
  LEGACY.forEach((v, i) => assert.equal(styleIndexOf(v), i, `구판 ${i}번 전문이 안 읽힌다`));
  // 크레용(2번)은 첫 줄을 그대로 뒀다 — 별칭 없이도 읽혀야 한다.
  assert.equal(styleIndexOf("Crayon pastel children's book illustration."), 2);
  // 모르는 것은 여전히 null(«모르면 안 바꾼다»는 objectShotArt의 안전장치).
  assert.equal(styleIndexOf("Watercolor storybook."), null);
});
