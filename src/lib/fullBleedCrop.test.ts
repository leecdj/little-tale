import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { detectBorderInset, WHITE_MIN } from "../../supabase/functions/_shared/imageBorderDetect.ts";

// ── 이 파일이 잠그는 것 (2026-08-13 이관) ────────────────────────────────────
// full-bleed 크롭을 Edge(imagescript/WASM) → 브라우저(Canvas)로 옮겼다. 옮기면서 지켜야 할
// 계약이 셋이고, 셋 다 **깨져도 아무것도 안 터진다**(그냥 액자가 남거나 그림이 상할 뿐):
//   ① 판정 로직은 재사용한다 — 새로 쓰면 이 파이프라인에서 가장 잘 틀리는 계산을 다시 틀린다
//   ② 초상에는 적용하지 않는다 — 흰 배경이 의도된 것이라 그림 전체가 테두리로 잡힌다
//   ③ 실패는 원본 반환 — 크롭 실패가 그림 실패가 되면 안 된다

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "fullBleedCrop.ts"), "utf8");
const read = (rel: string) => readFileSync(join(here, rel), "utf8");

test("① 판정은 기존 순수 함수를 재사용한다 (다시 구현하지 않는다)", () => {
  assert.match(
    src,
    /from "\.\.\/\.\.\/supabase\/functions\/_shared\/imageBorderDetect"/,
    "감지 로직을 import해야 한다 — 브라우저용으로 다시 짜면 판정이 갈린다",
  );
  assert.equal(
    /function detectBorderInset/.test(src),
    false,
    "감지 로직을 이 파일에 복제하면 두 벌이 되어 한쪽만 고쳐진다",
  );
});

test("재사용하는 판정 로직이 여전히 기대대로 동작한다 (액자 있음/없음)", () => {
  // 사방 10픽셀이 흰 100×100 — 크롭 대상
  const framed = (x: number, y: number) => x < 10 || y < 10 || x >= 90 || y >= 90;
  assert.equal(detectBorderInset(100, 100, framed), 10);
  // 액자 없음 — 한 픽셀도 자르면 안 된다
  assert.equal(detectBorderInset(100, 100, () => false), 0);
  // 전면 흰색이어도 상한(16%)을 넘지 않는다 — 눈밭·구름 장면 폭주 방지
  assert.equal(detectBorderInset(100, 100, () => true), 16);
});

test("흰색 임계는 공유 상수를 쓴다 — 프런트가 따로 정하면 두 기준이 생긴다", () => {
  assert.ok(src.includes("WHITE_MIN"), "임계를 직접 숫자로 박으면 안 된다");
  assert.equal(WHITE_MIN, 245);
});

test("③ 실패·비대상은 원본을 그대로 반환한다", () => {
  const fn = src.slice(src.indexOf("export async function cropFullBleed"));
  assert.ok(fn.includes('if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image")) return dataUrl'),
    "data URL이 아니면 손대지 않아야 한다");
  assert.ok(fn.includes("} catch {"), "실패를 삼킬 catch가 있어야 한다");
  const catchBlock = fn.slice(fn.lastIndexOf("} catch {"));
  assert.ok(catchBlock.includes("return dataUrl"), "catch가 원본을 반환해야 한다");
  assert.equal(catchBlock.includes("throw"), false, "다시 던지면 그림 한 장이 통째로 사라진다");
  assert.ok(fn.includes("if (insetSmall <= 0) return dataUrl"), "액자가 없으면 재인코딩조차 하지 않아야 한다");
});

test("② 장면 이미지 경로에만 배선됐다 — 초상에는 안 붙는다", () => {
  const preview = read("../pages/PreviewStory.tsx");
  assert.ok(preview.includes("cropFullBleed(url)"), "페이지 이미지 경로에 없다");
  // [ADR-0045] 챗의 표지 경로가 사라졌다 — 챗은 장면 이미지를 굽지 않고, 표지는 본문 1쪽 그림이다
  //   (그 1쪽은 위 PreviewStory 경로에서 이미 잘린다). 그래서 배선 지점은 하나다.
  const studio = read("../pages/StoryStudio.tsx");
  assert.equal(studio.includes("cropFullBleed"), false, "챗에 장면 이미지 경로가 되살아났다");

  // 초상 경로(generate-character-images 소비부)에는 절대 붙이지 않는다.
  for (const rel of ["castPortraits.ts", "helperPortrait.ts", "portraitGeneration.ts"]) {
    let s = "";
    try { s = read(rel); } catch { continue; }
    assert.equal(
      s.includes("cropFullBleed"),
      false,
      `${rel}: 초상은 흰 배경이 의도된 것이라 크롭하면 그림이 사라진다`,
    );
  }
});

test("🔴 페이지 그림은 **업로드 전에** 자른다 — 뒤에 자르면 Storage에 액자가 박제된다", () => {
  // [ADR-0045] 표지는 본문 1쪽 그림이고, 그 1쪽은 PreviewStory가 굽고 올린다.
  //   공유 링크(og)로도 나가는 그림이라 순서가 어긋나면 액자가 그대로 박제된다.
  const preview = read("../pages/PreviewStory.tsx");
  const cropAt = preview.indexOf("cropFullBleed(url)");
  assert.ok(cropAt > 0, "페이지 크롭을 찾지 못했다");
  const uploadAt = preview.indexOf("uploadStoryImage", cropAt);
  if (uploadAt > 0) {
    assert.ok(cropAt < uploadAt, "크롭이 업로드보다 뒤에 있다 — 공유 링크로 액자가 나간다");
  }
});

test("Edge에서 imagescript 크롭이 제거됐다 (WASM 의존 0)", () => {
  const edge = read("../../supabase/functions/generate-images/index.ts");
  assert.equal(edge.includes("imageFullBleedCrop"), false, "Edge가 아직 옛 크롭을 import한다");
  assert.equal(
    /import[^\n]*imagescript/.test(edge),
    false,
    "imagescript가 남아 있으면 2026-08-13 장애가 재발한다",
  );
});
