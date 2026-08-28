/**
 * coverHelpeeWiring.test.ts — 조연 초상 배선 가드.
 *
 * ⚠️ [ADR-0045] **프런트 쪽 표지 배선은 사라졌다.** 챗이 표지를 굽지 않기 때문이다
 * (표지 = 본문 1쪽 그림). 그래서 옛 FE 가드 3종(allowHelpee 자격 심사 · helpeeAnchor 짝 ·
 * 대기 상한)은 지킬 대상이 없어 삭제했다. 조연 초상 **프리페치 자체는 살아 있다** —
 * 무료 구간(p3, `HELPEE_PAGES_DEFAULT`)이 조연을 그리고 그 소비처는 PreviewStory다.
 * Edge 쪽 계약(아래)은 그대로 유효하다.
 *
 * 지키는 금지선 하나: **참조 초상 없이 조연을 그리지 않는다.**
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

test("[조연 초상] 🔴 프리페치는 살아 있다 — 무료 구간(p3)이 조연을 그린다", () => {
  assert.match(studio, /prefetchPortrait<HelperPortrait>\("helpee"/, "조연 초상 선생성이 끊겼다");
  assert.match(studio, /startPortraitPrefetch\(\{ helpee: data\.coverHelpee \}\)/, "서버가 준 조연을 안 굽는다");
});

test("[ADR-0045] 챗은 표지를 굽지 않는다 — 표지 조연 배선이 되살아나지 않았는지 본다", () => {
  for (const gone of ["coverHelpeeReady", "helpeeAnchor:", "COVER_HELPEE_WAIT_MS"]) {
    assert.equal(studio.includes(gone), false, `${gone} 가 되살아났다 — 챗이 다시 표지를 굽고 있다`);
  }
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
