import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [②-4 · 감사 2026-08-02 P0-3] 완주 저장본 복원의 탈출구 + fact_pack 보존 배선.
 *
 * ## 지키는 것
 * ① 완주(전 질문 응답) 저장본을 복원하면 제목 다이얼로그가 열려야 한다 — 안 열리면
 *    카드 0장·자유입력 없음(제거됨)·피날레 게이트 신호 없음으로 **죽은 화면**이다.
 *    미리보기에서 뒤로가기·완주 직후 새로고침이 실제 진입로다.
 * ② `saveProgress`는 fact_pack·outline_20을 **주어졌을 때만** 쓴다 — `?? null`로 되돌리면
 *    매 자동저장이 DB 값을 지워, 결제 배달의 세션 소실 폴백(generate-story-pages가 DB
 *    fact_pack을 읽는다)이 영구히 죽는다.
 *
 * ## 왜 소스 검사인가
 * ①은 피날레 ref 4종 + 라우터 + 저장본이 필요하고, ②는 supabase 클라이언트 의존이라
 * node 유닛 그물 밖(`paidRowReuse.test.ts`와 같은 사정) — 배선 불변식만 잠근다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const persistence = codeOnly(readFileSync(join(srcDir, "lib", "storyPersistence.ts"), "utf8"));

test("🔴 [죽은 챗 탈출] 완주 저장본 복원이 제목 다이얼로그를 연다", () => {
  assert.match(
    studio,
    /\(resume\.answers\?\.length \?\? 0\) >= totalQuestions/,
    "완주 판정 분기가 없다 — 완주 저장본 이어하기가 입력 수단 없는 죽은 챗으로 떨어진다",
  );
  const branch = studio.match(
    /\(resume\.answers\?\.length \?\? 0\) >= totalQuestions[\s\S]{0,700}?return;/,
  )?.[0] ?? "";
  assert.ok(
    branch.includes("setShowTitleSelection(true)"),
    "완주 분기가 제목 다이얼로그를 열지 않는다",
  );
  assert.ok(
    branch.includes("deterministicTitleSuggestions("),
    "제목 후보 폴백이 없다 — 복원 경로엔 요약 응답이 없어 다이얼로그가 비어 뜬다",
  );
});

test("🔴 [id 고정] 복원의 결제·재유도 조회는 아는 책 id로 간다 — 최신 row 추측 금지", () => {
  // 무인자 loadInProgress()는 "프로필 최신 in-progress" 휴리스틱 — row가 여럿이면
  // 다른 책의 payment_status로 hasPaid를 켜고 다른 책의 fact_pack을 재적재한다(§F-② 3번).
  assert.match(
    studio,
    /loadInProgress\(resume\.dbStoryId \?\? undefined\)/,
    "복원 조회가 resume.dbStoryId로 고정되지 않았다",
  );
});

test("🔴 [fact_pack 복원] 복원 경로가 DB row의 재유도 입력을 상태로 되살린다", () => {
  // 없으면 완주 복원 → 제목 확정 → 핸드오프가 null을 실어 무료 미리보기가 LLM 폴백으로
  // 조용히 강등된다(authoredPagesInRange([]) = null — 검수 실증).
  assert.match(studio, /setFactPack\(\(prev\) => prev \?\? \(fp as FactPack\)\)/, "fact_pack 상태 복원이 없다");
  assert.match(studio, /setOutline20\(\(prev\) => \(prev\.length > 0 \? prev : \(ol as PageOutline\[\]\)\)\)/, "outline_20 상태 복원이 없다");
});

test("🔴 [caller 가드] buildProgressPayload의 outline20은 length로 판정한다 — 빈 배열은 truthy다", () => {
  assert.match(
    studio,
    /outline20\.length > 0 \? \{ outline20:/,
    "outline20 truthy 체크가 되살아났다 — 기본값 []가 항상 실려 매 자동저장이 DB를 빈 배열로 덮는다",
  );
});

test("🔴 [fact_pack 보존] saveProgress는 미제공 필드를 null로 덮어쓰지 않는다", () => {
  assert.ok(
    !/fact_pack:\s*p\.factPack\s*\?\?\s*null/.test(persistence),
    "fact_pack ?? null이 되살아났다 — 매 자동저장이 결제 배달의 DB 폴백을 지운다",
  );
  assert.match(
    persistence,
    /p\.factPack !== undefined \? \{ fact_pack: p\.factPack \}/,
    "fact_pack 조건부 기록이 없다",
  );
  assert.match(
    persistence,
    /p\.outline20 !== undefined \? \{ outline_20: p\.outline20 \}/,
    "outline_20 조건부 기록이 없다",
  );
});
