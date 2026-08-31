import { test } from "node:test";
import assert from "node:assert/strict";
import { PORTRAIT_ASPECT_CSS } from "./portraitAspect.ts";
import { PORTRAIT_ASPECT_RATIO } from "../../supabase/functions/_shared/prompts/imageGenerationConfig.ts";

/**
 * 화면이 선언한 비율과 **생성이 요구하는 비율**이 같은 값인지 잠근다.
 *
 * 이 대조가 없던 동안, 생성은 산문으로 0.571을 요구하고 모델은 0.576을 내주는데 화면은
 * 0.75를 그리고 있었다 — 아무 데서도 에러가 나지 않았고, 결함은 **아이 화면에서만** 보였다
 * (2026-08-31). 값을 한쪽만 바꾸면 여기서 먼저 걸린다.
 */
test("초상 화면비: 화면(CSS)과 생성(API)이 같은 값을 말한다", () => {
  const [w, h] = PORTRAIT_ASPECT_CSS.split("/").map((n) => Number(n.trim()));
  assert.equal(`${w}:${h}`, PORTRAIT_ASPECT_RATIO);
});

/**
 * 🔴 **초상을 그리는 자리는 전부 이 계약을 쓴다.**
 *
 * 왜 소스 검사인가: 이번 결함의 진짜 모양은 «한 화면이 틀렸다»가 아니라 **«같은 초상이
 * 네 화면에 있는데 비율 규약이 네 벌이었다»**였다. 세 곳을 고치고 네 번째(`BookPages`
 * 잠금 페이지)를 빠뜨렸고, 검수가 그걸 잡았다 — 사람이 목록을 외우는 한 다시 빠진다.
 *
 * 규칙: `src`가 «초상»인 `<img>`는 `PORTRAIT_FIT_CLASS`를 써야 한다. 새 화면이 초상을
 * 그리기 시작하면 이 테스트가 먼저 붉는다.
 *
 * ⚠️ 예외 둘 — 둘 다 «자르는 것이 목적»이라 계약이 다르다:
 *   · `AvatarPortrait` — 원형 아바타. 실측 얼굴 상자로 **의도적으로** 확대·크롭한다(`faceCrop.ts`).
 *   · `PortraitRevealOverlay` — prop 이름이 `url`이라 이 스캔에 안 잡힌다. 아래에서 따로 본다.
 */
test("초상을 그리는 <img>는 전부 공유 fit 계약을 쓴다", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { join, dirname } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "_versions" || e.name === "node_modules") continue;
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".tsx") && !e.name.includes(".test.")) files.push(full);
    }
  };
  walk(srcRoot);

  const offenders: string[] = [];
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    // `<img ... />` / `<m.img ... />` 한 덩어리씩 — src 표현식에 portrait가 들어간 것만 본다.
    for (const m of text.matchAll(/<m?\.?img\b[\s\S]*?\/>/g)) {
      const el = m[0];
      const src = el.match(/src=\{([^}]*)\}/);
      if (!src || !/portrait/i.test(src[1])) continue;
      if (!el.includes("PORTRAIT_FIT_CLASS")) {
        offenders.push(`${f.slice(srcRoot.length + 1)} — src={${src[1].trim()}}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `초상 <img>가 공유 fit 계약을 안 쓴다:\n${offenders.join("\n")}`);
});

test("PortraitRevealOverlay도 같은 계약을 쓴다 (prop 이름이 url이라 스캔 밖)", async () => {
  const { readFileSync } = await import("node:fs");
  const { join, dirname } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const srcRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const text = readFileSync(join(srcRoot, "components/studio/PortraitRevealOverlay.tsx"), "utf8");
  assert.ok(text.includes("PORTRAIT_FIT_CLASS"), "PortraitRevealOverlay가 공유 fit 계약을 안 쓴다");
  assert.ok(text.includes("PORTRAIT_ASPECT_CSS"), "PortraitRevealOverlay가 공유 비율을 안 쓴다");
});
