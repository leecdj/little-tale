import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * helper 초상이 **무료 구간에서 생성되지 않는지** 소스에서 확인한다.
 *
 * ## 지키는 것
 * helper 초상 생성은 helper 등장 페이지를 그리기 직전(`ensureHelperPortraitStarted`)에만
 * 시작된다. 챗 선생성(StoryStudio Q8)과 미리보기 마운트(startHelperPortrait) 어느 쪽도
 * helper를 굽지 않는다. helpee는 표지·무료 미리보기에 실제 등장하므로 양쪽 다 유지된다.
 *
 * ## 왜 (2026-08-02 실측)
 * 48조합(6테마 × 4시드 × A/B) × 20페이지 전수 렌더에서 helper의 무료 구간(표지·p1~p4)
 * 등장 = **0건**. 전부 p5 이후(결제 후에만 보이는 페이지)였다. 그런데 생성은 Q8에 무조건
 * 일어나 미전환 무료 유저 1명당 초상 1장(≈51원)이 전액 손실이었다 — 무료 원가의 12%.
 *
 * ## 왜 소스 검사인가
 * 계약이 "어느 코드 경로가 생성을 시작하는가"라는 배선 문제고, 결함은 3천 줄 컴포넌트의
 * effect 타이밍에 산다. previewImagePersistWiring.test.ts와 같은 방침 —
 * 계약이 몇 줄이면 소스가 곧 계약이다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("[helper lazy] StoryStudio는 helper를 선생성하지 않는다 (무료 등장 0/48)", () => {
  assert.ok(
    !studio.includes('prefetchPortrait<HelperPortrait>("helper"'),
    "StoryStudio에 helper 프리페치가 되살아났다 — 무료 유저 1명당 51원이 다시 새기 시작한다.\n" +
      "helper는 결제 후 lazy(ensureHelperPortraitStarted)로만 생성한다.",
  );
});

test("[helper lazy] StoryStudio의 helpee 선생성은 유지된다 (표지·무료 구간에 실제 등장)", () => {
  assert.ok(
    studio.includes('prefetchPortrait<HelperPortrait>("helpee"'),
    "helpee 프리페치가 사라졌다 — 표지 조연·무료 미리보기 조연이 초상 없이 그려지거나(정체 붕괴) 대기가 길어진다.",
  );
});

test("[helper lazy] PreviewStory 마운트 경로(startHelperPortrait)는 helper를 생성하지 않는다", () => {
  const start = preview.indexOf("const startHelperPortrait");
  const end = preview.indexOf("const ensureHelperPortraitStarted");
  assert.ok(start >= 0 && end > start, "startHelperPortrait / ensureHelperPortraitStarted 시그니처를 찾지 못했다 — 리팩터 시 이 가드도 함께 옮길 것");
  const mountBody = preview.slice(start, end);
  assert.ok(
    !mountBody.includes('takePrefetchedPortrait<HelperPortrait>("helper"') &&
      !mountBody.includes("generateHelperPortrait(helper"),
    "마운트 경로가 helper 초상을 다시 굽기 시작했다 — 무료 구간(미리보기 진입) 비용으로 되돌아간다.",
  );
  // helpee는 마운트에서 시작해야 한다(표지·p1~p4 등장) — 반대 방향 회귀도 잡는다.
  assert.ok(
    mountBody.includes('takePrefetchedPortrait<HelperPortrait>("helpee"'),
    "마운트 경로에서 helpee 시작이 사라졌다 — 무료 구간 조연 페이지가 초상을 기다리지 못한다.",
  );
});

test("[helper lazy] 페이지 생성은 helper 필요 시 lazy 시작을 먼저 부른다", () => {
  assert.ok(
    preview.includes("if (pageNeedsHelper) ensureHelperPortraitStarted();"),
    "helper 등장 페이지 직전의 lazy 시작 호출이 사라졌다 — helper 페이지가 참조 없이 그려져 조연 정체가 붕괴한다(B안 실측: 스카프 전이·종 붕괴).",
  );
  const lazyCall = preview.indexOf("if (pageNeedsHelper) ensureHelperPortraitStarted();");
  const awaitHelper = preview.indexOf("await helperPortraitRef.current", lazyCall);
  assert.ok(awaitHelper > lazyCall, "lazy 시작이 helper await **뒤**에 있다 — 첫 helper 페이지가 초상 없이 나간다.");
});

test("[helper lazy] ensureHelperPortraitStarted는 멱등 가드로 시작한다", () => {
  const body = preview.slice(preview.indexOf("const ensureHelperPortraitStarted"));
  const guard = body.indexOf("if (helperPortraitRef.current) return;");
  const gen = body.indexOf("generateHelperPortrait(");
  assert.ok(guard >= 0 && gen > guard, "멱등 가드가 생성보다 먼저 있어야 한다 — 없으면 helper 페이지 수만큼 초상을 다시 굽는다(16페이지 × 51원).");
});
