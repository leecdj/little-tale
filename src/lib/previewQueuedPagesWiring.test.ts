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

test("🔴 [대기 ≠ 실패 ①] DB 로드 매핑이 '그릴 예정' 페이지를 처음부터 대기로 세운다", () => {
  // false로 두면 생성 착수 전까지 — 특히 결제 후 본문 배달(deliverPaidText)을 기다리는 동안 —
  // 실패 화면("다시 그리기")이 샌다 (편집장 보고 2026-08-06 "다시 생성하기 나올 때도 있고").
  assert.match(
    preview,
    /isGeneratingImage: !!imagePrompt && !p\.imageUrl/,
    "DB 로드 매핑의 대기 표시가 사라졌다 — 본문 배달을 기다리는 동안 실패 화면이 샌다",
  );
});

test("🔴 [대기 ≠ 실패 ②] 배달된 유료 페이지도 삽화 착수 전까지 대기로 병합된다", () => {
  assert.match(
    preview,
    /bg\.map\(\(r\) => \(r\.imagePrompt && !r\.imageUrl \? \{ \.\.\.r, isGeneratingImage: true \}/,
    "deliverPaidText 병합의 대기 표시가 사라졌다 — dbCompleteStory 왕복 동안 실패 화면이 샌다",
  );
});

test("🔴 [대기 ≠ 실패 ③] 재시도 패스가 예약돼 있으면 플래그를 내리지 않는다 — 8초 창 깜빡임 방지", () => {
  // 정리(setStoryPages)가 willRetry 게이트 안에 있어야 한다: 내리면 8초 동안 실패 화면이
  // 떴다가 다음 패스에 대기로 되돌아가는 깜빡임("됐다가 안 됐다가")이 생긴다.
  const cleanup = /queuedNumbers\.has\(p\.number\) &&\s*\n\s*p\.isGeneratingImage &&\s*\n\s*!p\.imageUrl/.exec(preview);
  const cleanupIdx = cleanup ? cleanup.index : -1;
  assert.ok(cleanupIdx > -1, "배치 종료 정리가 사라졌다");
  const gateIdx = preview.lastIndexOf("if (!willRetry) {", cleanupIdx);
  assert.ok(
    gateIdx > -1 && cleanupIdx - gateIdx < 600,
    "잔여 플래그 정리가 willRetry 게이트 밖으로 나갔다 — 재시도 예약 중에 실패 화면이 깜빡인다",
  );
  // 중간 패스 실패 토스트도 같은 술어로 게이트 — 자동 재시도로 채워질 것을 실패라 알리면 모순.
  assert.match(preview, /if \(failed > 0 && !willRetry\) \{/, "실패 토스트가 재시도 소진 전에 뜬다");
});

test("🔴 [대기 ≠ 실패 ④] deliverPaidText를 부른 함수는 **자기 본문 안에서** generateAllImages로 이어진다 — 표시만 하고 트리거 없으면 영구 로더", () => {
  // deliverPaidText는 배달 페이지를 '대기'로 병합한다(대기 ≠ 실패 ②). 어떤 호출부든 후속
  // 생성 트리거가 없으면 그 페이지들은 어떤 배치에도 안 걸린 채 로더에 갇힌다 — 검수에서
  // 실제로 발견된 결함(generateTextPagesAsync의 hasPaid 분기, 2026-08-06).
  // ⚠️ 판정은 고정폭 문자 창이 아니라 **함수 경계**다 — 창 방식은 인접 함수의 트리거를
  //    주워 통과하는 프록시임이 재검수 뮤테이션 실측으로 반증됐다(수정 제거본이 통과했다).
  //    경계 = 호출 지점 이후 처음 나오는 컴포넌트 최상위 선언(\n + 스페이스 2 + const/function).
  //    본문 코드는 들여쓰기 4+라 이 패턴은 다음 최상위 선언에서만 맞는다.
  const callIdxs: number[] = [];
  for (let i = preview.indexOf("await deliverPaidText()"); i !== -1; i = preview.indexOf("await deliverPaidText()", i + 1)) {
    callIdxs.push(i);
  }
  assert.ok(callIdxs.length >= 3, `deliverPaidText 호출부가 ${callIdxs.length}곳 — 배선 전제(3곳 이상)가 바뀌었으면 이 테스트를 갱신하라`);
  const boundary = /\n {2}(?:const|function) /g;
  for (const idx of callIdxs) {
    boundary.lastIndex = idx;
    const m = boundary.exec(preview);
    const end = m ? m.index : preview.length;
    const body = preview.slice(idx, end);
    assert.ok(
      body.includes("generateAllImages("),
      `deliverPaidText 호출(오프셋 ${idx})을 담은 함수가 자기 본문 안에 generateAllImages 후속 트리거를 갖지 않는다 — 배달 페이지가 영구 로더에 갇힌다`,
    );
  }
});

test("🔴 [화면 분기] '다시 그리기'는 생성 중도 아니고 그림도 없을 때만 뜬다", () => {
  // 이 순서(생성 중 → 그림 → 실패)가 뒤집히면 위 플래그 작업이 통째로 무의미해진다.
  const genIdx = bookPages.indexOf("page.isGeneratingImage ?");
  const urlIdx = bookPages.indexOf("page.imageUrl ?");
  /* 🔴 앵커가 문자열 → **심볼**로 옮겨졌다(2026-09-03 · ADR-0052 언어 통일).
     문구가 `bookShellCopy.drawAgain`으로 들어가면서 소스에 한글 리터럴이 없어졌다.
     재는 것(세 갈래의 **순서**)은 그대로다 — 앵커만 따라간다. */
  const retryIdx = bookPages.indexOf("shell.drawAgain");
  assert.ok(genIdx > -1 && urlIdx > -1 && retryIdx > -1, "BookPages의 삽화 분기 3단이 사라졌다");
  assert.ok(
    genIdx < urlIdx && urlIdx < retryIdx,
    "삽화 분기 순서가 바뀌었다 — '생성 중'이 '다시 그리기'보다 뒤로 가면 대기열이 다시 실패로 보인다",
  );
});
