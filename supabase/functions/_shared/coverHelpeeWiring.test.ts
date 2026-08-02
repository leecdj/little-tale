/**
 * coverHelpeeWiring.test.ts — 표지 조연 배선 가드.
 *
 * 지키는 금지선 하나: **참조 초상 없이 조연을 표지에 그리지 않는다.**
 * 어기면 시그니처가 통째로 사라져(실측 2026-08-01: 아기 토끼의 하늘색 스카프 소실)
 * 표지의 조연과 본편 20p의 조연이 다른 인물이 된다 — 표지는 결제 결정이 서는 화면이다.
 *
 * 왜 소스 검사인가: 배선이 Edge 2곳 + React 페이지에 걸쳐 있어 유닛테스트 그물 밖이다
 * (clientFunnelWiring.test.ts와 같은 방침). 계약이 조용히 끊기는 것만 막으면 된다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(fnRoot, "..", "..");
const read = (rel: string) => readFileSync(join(repoRoot, rel), "utf8");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const studio = codeOnly(read("src/pages/StoryStudio.tsx"));
const questions = codeOnly(read("supabase/functions/story-questions/index.ts"));
const preview = codeOnly(read("supabase/functions/generate-preview-pages/index.ts"));

test("[표지 조연] story-questions가 표지용 조연을 별도 필드로 내보낸다", () => {
  // `cast`에 섞으면 사물 목표까지 초상 프리페치가 Q8→Q4로 당겨져 이탈자 몫 비용이 는다.
  assert.match(questions, /coverArtFor\(/, "표지 저작 테이블을 참조하지 않는다");
  assert.match(questions, /coverHelpee/, "coverHelpee 필드를 만들지 않는다");
  assert.match(questions, /\{ coverHelpee \}/, "응답에 coverHelpee를 싣지 않는다");
  // [곤경 표지 2026-08-02] 팔레트에 없는 곤경 대상(사람 친구·다친 새)은 표지 전용 정의에서
  // 온다 — 이 배선이 끊기면 해당 조합은 초상 프리페치가 없어 조연 없는 표지로 조용히 회귀한다.
  assert.match(questions, /coverOnlyHelpeeFor\(/, "표지 전용 조연 정의를 참조하지 않는다");
});

test("[표지 조연] 🔴 프런트는 초상을 확보했을 때만 allowHelpee를 켠다", () => {
  assert.match(studio, /coverHelpeeReady/, "자격 심사 플래그가 없다");
  assert.match(
    studio,
    /coverHelpeeReady\s*\?\s*\{\s*allowHelpee:\s*true\s*\}/,
    "allowHelpee가 초상 확보 여부에 묶여 있지 않다 — 참조 없는 조연이 표지에 오를 수 있다",
  );
  // 확보 판정은 실제 이미지 URL 유무여야 한다(프라미스 존재만으로는 안 된다).
  assert.match(studio, /helpeePortrait\?\.url/, "초상 URL로 확보를 판정하지 않는다");
});

test("[표지 조연] 🔴 조연을 올릴 때 참조 이미지를 반드시 함께 보낸다", () => {
  assert.match(studio, /helpeeAnchor:\s*\{\s*name:/, "helpeeAnchor를 안 보낸다");
  assert.match(
    studio,
    /helpeeReferenceImageDataUrl|helpeeReferenceImageUrl/,
    "참조 이미지를 안 보낸다 — 모델이 조연 외형을 지어낸다",
  );
  // anchor와 참조가 같은 조건 블록에서 나가야 짝이 깨지지 않는다.
  const block = studio.slice(studio.indexOf("helpeeAnchor:"), studio.indexOf("helpeeAnchor:") + 600);
  assert.match(block, /helpeeReferenceImage(DataUrl|Url)/, "anchor와 참조가 같은 블록에 있지 않다");
});

test("[표지 조연] 대기에 상한이 있다 (표지가 초상을 무한정 기다리지 않는다)", () => {
  // 표지는 결제 후크다 — 늦으면 후크가 죽는다. 조연 없는 표지는 회귀가 아니라 현행 동작.
  assert.match(studio, /COVER_HELPEE_WAIT_MS/, "대기 상한 상수가 없다");
  assert.match(studio, /Promise\.race\(/, "타임아웃 경합이 없다 — 초상이 늦으면 표지가 막힌다");
});

test("[표지 조연] generate-preview-pages가 allowHelpee를 장면 생성기까지 전달한다", () => {
  assert.match(preview, /allowHelpee/, "요청에서 allowHelpee를 받지 않는다");
  assert.match(
    preview,
    /allowHelpee:\s*allowHelpee\s*===\s*true/,
    "allowHelpee를 엄격 비교로 넘기지 않는다 — truthy 값이 새면 참조 없이 조연이 오른다",
  );
});

test("[표지 조연] 조연 초상 선생성이 표지용 필드에만 반응한다", () => {
  // 기존 Q8 프리페치(`cast`)는 그대로 두고, 표지용만 앞당긴다 — 나머지 세션은 비용 불변.
  assert.match(studio, /PORTRAIT_PREFETCH_AFTER_QUESTION\) startPortraitPrefetch\(data\.cast\)/,
    "기존 Q8 프리페치 경로가 바뀌었다 — 사물 목표까지 비용이 는다");
  assert.match(studio, /data\.coverHelpee\) startPortraitPrefetch\(\{ helpee: data\.coverHelpee \}\)/,
    "표지용 조연 프리페치가 배선되지 않았다");
});

test("[원가 계측] 이미지 생성 성공 시 카운터가 오른다", () => {
  const images = codeOnly(read("supabase/functions/generate-images/index.ts"));
  assert.match(images, /bumpFunnel\("image_generated"\)/, "image_generated 계측이 없다");
  // 실패·폴백까지 세면 원가 추정이 부풀려진다 — 성공 반환 직전이어야 한다.
  const at = images.indexOf('bumpFunnel("image_generated")');
  const ret = images.indexOf("imageDataUrl: imageUrl");
  assert.ok(at > 0 && ret > at, "계측이 성공 응답 직전에 있지 않다");
});
