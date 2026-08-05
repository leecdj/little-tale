import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [대기열 ≠ 실패] 삽화 배치가 **아직 시작 못 한** 페이지를 실패 화면으로 보이지 않게 하는 계약.
 *
 * ## 사고 (편집장 보고 2026-08-05, 스크린샷 10/15쪽)
 * 워커는 `IMAGE_GEN_CONCURRENCY`(5)개뿐인데 결제 후 대상은 그보다 많다. 종전엔 워커가 실제로
 * 집어간 페이지에만 `isGeneratingImage:true`가 붙어서, **줄 서 있는 나머지**가 플래그 없이
 * `imageUrl`도 없는 상태로 남았다 — `BookPages`의 마지막 분기(= "그림이 잠깐 쉬어가고
 * 있어요" + "다시 그리기")가 그 조합을 실패로 렌더한다. 아직 시작도 안 한 페이지가
 * 실패 화면을 띄운 것이다.
 *
 * ## 왜 소스 대조인가
 * 이 로직은 `PreviewStory` 컴포넌트 내부의 배치 루프라 순수 함수로 떼어낼 수 없다. 이 리포의
 * 다른 배선 감시자(`uxSfxWiring`·`pieceTheaterWiring`)와 같은 방식으로 **없어지면 걸리게** 둔다.
 * 같은 계열의 오표시가 이미 한 번 재발한 이력이 있다(2026-07-20, `previewAsync.test.ts` 주석).
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const preview = readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8");
const bookPages = readFileSync(join(srcDir, "components", "book", "BookPages.tsx"), "utf8");

test("🔴 [대기열 표시] 배치 시작 시 대상 전체가 '생성 중'으로 세워진다", () => {
  assert.match(
    preview,
    /const queuedNumbers = new Set\(targets\.map\(\(p\) => p\.number\)\);/,
    "배치 대상 전체를 모으는 곳이 사라졌다 — 워커 슬롯을 못 잡은 페이지가 실패 화면으로 떨어진다",
  );
  assert.match(
    preview,
    /queuedNumbers\.has\(p\.number\) && !p\.imageUrl \? \{ \.\.\.p, isGeneratingImage: true \}/,
    "대기열 페이지를 생성 중으로 세우는 일괄 표시가 사라졌다",
  );
});

test("🔴 [플래그 회수] 배치가 끝나면 남은 생성 중 표시를 내린다 — 로더 영구 고착 방지", () => {
  assert.match(
    preview,
    /queuedNumbers\.has\(p\.number\) &&\s*\n\s*p\.isGeneratingImage &&\s*\n\s*!p\.imageUrl/,
    "배치 종료 후 잔여 플래그 정리가 사라졌다 — 시작만 하고 끝난 페이지에 로더가 영원히 남는다",
  );
  assert.match(
    preview,
    /!inFlightPagesRef\.current\.has\(p\.number\)/,
    "다른 층이 그리고 있는 페이지를 정리 대상에서 빼는 가드가 없다 — 진행 중인 그림이 실패 화면으로 뒤집힌다",
  );
});

test("🔴 [화면 분기] '다시 그리기'는 생성 중도 아니고 그림도 없을 때만 뜬다", () => {
  // 이 순서(생성 중 → 그림 → 실패)가 뒤집히면 위 플래그 작업이 통째로 무의미해진다.
  const genIdx = bookPages.indexOf("page.isGeneratingImage ?");
  const urlIdx = bookPages.indexOf("page.imageUrl ?");
  const retryIdx = bookPages.indexOf("다시 그리기");
  assert.ok(genIdx > -1 && urlIdx > -1 && retryIdx > -1, "BookPages의 삽화 분기 3단이 사라졌다");
  assert.ok(
    genIdx < urlIdx && urlIdx < retryIdx,
    "삽화 분기 순서가 바뀌었다 — '생성 중'이 '다시 그리기'보다 뒤로 가면 대기열이 다시 실패로 보인다",
  );
});
