import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [조각 극장] 배선 가드 — 순수 규칙(pieceTheater.test.ts)이 실제로 화면까지 흐르는지
 * 소스에서 확인한다 (previewImagePersistWiring·previewLazyImages 방침).
 *
 * 지키는 계약(편집장 확정 2026-08-02, B안 · **표지 합류 2026-10-07**):
 *  ① 이미지 생성 대기 **세 곳**(데스크톱 ImagePage·모바일 SpreadPage·**표지 CoverPage**) 전부 —
 *     조각이 있으면 극장, 없으면 기존 ImageGenLoader 폴백(DB 재열람·공유 뷰어 회귀 0).
 *     🔴 2→3이 된 경위: 표지만 대기 화면이 **없어서** 제목 글자판으로 서 있었다(편집장
 *        2026-10-07 「표지책도 빈 모양으로 두지 말고 … 원 circle 그거 넣자」). 이 수는
 *        «대기 화면을 가진 자리»의 수다 — 새 자리를 만들면 여기도 같이 올린다.
 *  ② PreviewStory가 챗 메시지(hintCard)에서 조각을 뽑아 **세** 컴포넌트에 넘긴다.
 *  ⑥ 표지의 대기는 **「그림이 없다」가 아니라 「오는 중이다」**로 켠다 — 그 구분이 없으면
 *     표지 생성 실패·공유 뷰어에서 **영원히 도는 화면**이 된다(fail-silent).
 *  ③ 도착 순간 수렴(PieceGatherOverlay)은 justArrived 게이트 안에서만 — 상시 걸면
 *     react-pageflip display:none 페이지에서 "넘어갈 때마다 재생"으로 회귀(develop-in [B]와 동일).
 *  ④ 공유 뷰어(SharedStory)는 조각을 넘기지 않는다 — 완성본 전용 화면에 극장 무대가 없다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const bookPages = codeOnly(readFileSync(join(srcDir, "components", "book", "BookPages.tsx"), "utf8"));
const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));
const shared = codeOnly(readFileSync(join(srcDir, "pages", "SharedStory.tsx"), "utf8"));

test("🔴 [배선①] 생성 대기 세 곳 모두 조각 유무로 극장/기존 로더를 가른다", () => {
  const theaterBranches = (bookPages.match(/pieces && pieces\.length > 0 \? <PieceTheaterLoader/g) ?? []).length;
  assert.equal(theaterBranches, 3, `극장 분기가 ${theaterBranches}곳 — ImagePage·SpreadPage·CoverPage 3곳이어야 한다`);
  /* ⚠️ 여는 태그만 센다 — 표지는 `<ImageGenLoader language={language} />`로 **언어를 넘긴다**
     (단계 문구가 아이가 읽는 말이라 책 언어를 따라야 한다). `<ImageGenLoader />` 리터럴로
     세면 표지가 폴백을 갖고도 **0으로 세어져** 가드가 거짓 초록이 된다. */
  /* [2026-10-11] 조각 0장 폴백은 하프톤 점(ImageGenLoader) → 마법 무대(MagicStageLoader)로 화려해졌다 — 둘 다 폴백으로 센다. */
  const fallbacks = (bookPages.match(/<(?:ImageGenLoader|MagicStageLoader)[\s/]/g) ?? []).length;
  assert.equal(fallbacks, 3, `기존 로더 폴백이 ${fallbacks}곳 — 조각 0장 경로(재열람·공유)가 죽으면 안 된다`);
});

test("🔴 [배선②] PreviewStory가 메시지→조각 선별을 배선하고 세 컴포넌트에 넘긴다", () => {
  assert.match(preview, /selectTheaterPieces\(theaterPiecesFromMessages\(/, "조각 선별 배선이 사라졌다");
  const passes = (preview.match(/pieces=\{theaterPieces\}/g) ?? []).length;
  // [2026-10-09] + 세 걸음 대기 화면(BookMakingSteps ③ 표지 그리기)도 같은 조각을 쓴다 → 4곳.
  assert.equal(passes, 4, `pieces 전달이 ${passes}곳 — SpreadPage·ImagePage·CoverPage·BookMakingSteps 4곳이어야 한다`);
});

test("🔴 [배선⑥] 표지 대기는 「오는 중」으로 켠다 — 「그림이 없다」로 켜면 영원히 도는 화면이 된다", () => {
  /* 이 가드가 지키는 사고: `isGeneratingCover={!coverImageUrl}` 로 쓰면 표지 생성이 실패한
     책·오래된 책에서 로더가 **영영** 돈다. 아이는 「곧 나온다」로 읽고 기다리는데 아무것도
     안 온다(fail-silent). 그래서 켜는 조건은 반드시 그 쪽의 `isGeneratingImage`여야 한다 —
     그 플래그는 성공·실패 양쪽에서 꺼진다. */
  assert.match(
    preview,
    /const coverIsGenerating\s*=[\s\S]{0,260}?isGeneratingImage === true/,
    "표지 대기 신호가 `isGeneratingImage`에 걸려 있지 않다 — 실패 시 영원히 도는 로더 위험",
  );
  assert.match(preview, /isGeneratingCover=\{coverIsGenerating\}/, "표지 대기 신호가 CoverPage에 안 닿는다");
  /* 공유 뷰어·샘플북은 이 prop을 **안 넘긴다**(기본값 false = 종전 글자 표지). 넘기기 시작하면
     위 fail-silent 위험이 그 화면들로 번진다 — 완성본 전용 화면엔 「오는 중」이 없다. */
  assert.ok(!shared.includes("isGeneratingCover"), "SharedStory가 표지 대기를 켠다 — 완성본 화면에 「오는 중」은 없다");
});

test("🔴 [배선③] 수렴 오버레이는 justArrived 게이트 안에서만 마운트된다", () => {
  const gathers = bookPages.match(/[^\n]*<PieceGatherOverlay[^\n]*/g) ?? [];
  assert.ok(gathers.length >= 2, `수렴 오버레이가 ${gathers.length}곳 — 데스크톱·모바일 2곳이어야 한다`);
  for (const line of gathers) {
    assert.match(
      line,
      /justArrived &&/,
      `수렴 오버레이가 justArrived 게이트 없이 마운트된다 — 페이지 넘길 때마다 재생되는 회귀: ${line.trim()}`,
    );
  }
});

test("[배선④] 공유 뷰어는 조각을 넘기지 않는다 — 폴백 경로 유지", () => {
  assert.ok(!shared.includes("pieces="), "SharedStory가 조각을 넘긴다 — 완성본 전용 화면 계약 위반");
});

test("🔴 [배선⑤] PreviewStory가 조각 카드 아트를 사전 디코드한다 — 무대가 뜬 뒤에야 받기 시작하면 순차 팝인 회귀", () => {
  assert.match(preview, /theaterArtUrls\(theaterPieces\)/, "카드 아트 사전 디코드 목록 배선이 사라졌다 (편집장 지시 2026-08-06)");
  assert.match(
    preview,
    /for \(const url of theaterArtUrls\(theaterPieces\)\) void preloadDecoded\(url\)/,
    "사전 디코드 실행(preloadDecoded)이 목록에 배선돼 있지 않다",
  );
});

test("[상한] 로더·수렴 오버레이 모두 THEATER_MAX_PIECES로 자른다 — 6번째 조각이 조용히 겹쳐 그려지지 않는다", () => {
  const loader = readFileSync(join(srcDir, "components", "book", "PieceTheaterLoader.tsx"), "utf8");
  const capped = (loader.match(/pieces\.slice\(0, THEATER_MAX_PIECES\)/g) ?? []).length;
  assert.equal(capped, 2, `상한 slice가 ${capped}곳 — 로더·오버레이 2곳이어야 한다`);
  assert.match(loader, /orbitSlots\(shown\.length\)/, "궤도 배치가 조각 수와 어긋난다 — 5장 미만이면 원이 비뚤어진다");
});
