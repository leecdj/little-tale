import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [P0-1 · 감사 2026-08-02] 세션 소실 미리보기는 플레이스홀더 책이 아니라 책장 안내여야 한다.
 *
 * ## 지키는 것
 * `/story-studio/preview`는 sessionStorage 핸드오프로만 산다. 탭이 죽은 뒤 도달하면
 * (결제 실패 폴백·로그인 복귀 링크·북마크가 실제 진입로) 과거 코드는 동일 문단 20장짜리
 * 플레이스홀더 책을 렌더했고, 그 화면의 결제 모달이 **살아 있었다** — 결제를 진행하면
 * 체크아웃 직전 백업(backupPagesBeforeCheckout → mergePagesToDb + title/final_title UPDATE)이
 * 진짜 stories row의 본문·제목을 가짜 문단으로 덮어썼다. 돈을 받고 가짜 책이 배달되는 경로.
 *
 * ## 왜 소스 검사인가
 * 재현하려면 라우터 + 세션 소실 + 결제 상태를 전부 세워야 한다 —
 * `previewLibraryEntryWiring.test.ts`와 같은 방침으로 소스 불변식만 잠근다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("🔴 [세션 소실] 플레이스홀더 책이 코드에 없다", () => {
  assert.ok(
    !preview.includes("용의 비밀 정원"),
    "플레이스홀더 제목이 되살아났다 — 세션 소실 시 가짜 책이 렌더되고 결제까지 가능해진다",
  );
  assert.ok(
    !preview.includes("아주 먼 마법의 땅에 작은 용이"),
    "플레이스홀더 본문이 되살아났다 — 체크아웃 백업이 진짜 책을 이 문단으로 덮어쓴다",
  );
});

test("🔴 [세션 소실] 세션 없는 미리보기는 책장으로 보낸다 (두 분기 모두)", () => {
  // 파싱 실패(catch)와 세션 부재(else) 두 분기가 같은 회복 경로를 타야 한다.
  //
  // ⚠️ 예전엔 토스트 문구("만들던 책을 찾지 못했어요")의 개수를 셌다. 그건 **결함의 모양이
  //   아니다** — 지켜야 할 것은 "가짜 책을 렌더하지 않고 책장으로 보낸다"이고, 문구는 그
  //   경로에 딸린 카피일 뿐이다. 실제로 2026-08-05에 그 빨간 토스트를 걷어내자(폰이 꺼져
  //   세션이 날아간 사람에게 실패를 통보하지 않는다) 안전성이 하나도 안 변했는데 게이트만
  //   붉어졌다. 그래서 이동 자체로 잰다(DEV-LESSONS: 게이트는 결함의 모양으로).
  //
  // 전역 카운트로 잠근다 — 단일 match면 한 분기만 replace를 남겨도 통과한다(검수 실증).
  const replaced = preview.match(/navigate\("\/my-library", \{ replace: true \}\)/g) ?? [];
  assert.ok(
    replaced.length >= 2,
    `replace 이동이 ${replaced.length}곳뿐이다 — 두 분기 모두 replace여야 뒤로가기가 깨진 미리보기로 안 돌아간다`,
  );
});
