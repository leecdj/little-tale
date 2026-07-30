import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * storyDeletionOrder.test.ts — 삭제 **순서**와 **실측 보고** 계약의 재도입 방지 가드.
 *
 * 왜 소스 문자열 검사인가 (감사 2026-07-30 §E-3): 순서는 `deleteStoryEverywhere` 안의
 * 코드 순서일 뿐이고, 순수 모듈 `storyDeletionPlan.ts`는 순서를 **모른다**. 그래서 그 파일의
 * 테스트 11개 중 순서를 검증하는 것이 0건이고, `deleteStoryEverywhere`를 참조하는 테스트
 * 파일도 0건이었다. 한편 `storyPersistence.ts`는 supabase 클라이언트와 `@/` 별칭을 물고 있어
 * `node --test` 그물에 들어오지 못한다(ttsHelpers 같은 순수 모듈과 다르다).
 *
 * → `securitySurface.test.ts`와 같은 방식으로 **소스에서 계약을 읽는다.** 여기서 검사하는 것은
 * "이 순서·이 심볼이 코드에 있는가"이고, 그것이 곧 목표다 — 프록시가 아니라 계약이다.
 *
 * ADR-0024가 "삭제 순서 storage→DB 고정"을 결정으로 적었지만, **ADR 문장은 게이트가 아니다.**
 * 이 파일이 그 문장을 실행 가능한 규칙으로 만든다.
 */

const libRoot = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(libRoot, rel), "utf8");

/**
 * 주석을 지운다 — 이 파일의 검사 대상은 **실행되는 코드**다.
 * ⚠️ 반드시 필요하다: 원본에는 "1) 스토리지 먼저 — DB row를 먼저 지우면…" 같은 주석이 있어,
 * 주석을 남겨 두면 순서 검사가 **주석만 보고 통과**한다(가장 위험한 가짜 통과).
 */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

/** `deleteStoryEverywhere` 본문만 잘라낸다 — 파일의 다른 삭제 코드에 낚이지 않게. */
function deleteEverywhereBody(code: string): string {
  const start = code.indexOf("export async function deleteStoryEverywhere");
  assert.ok(start >= 0, "deleteStoryEverywhere를 찾지 못함 — 리네이밍 시 이 가드도 갱신할 것");
  const next = code.indexOf("\nexport ", start + 1);
  return next > start ? code.slice(start, next) : code.slice(start);
}

test("[삭제 순서] 스토리지를 DB row보다 **먼저** 지운다", () => {
  const body = deleteEverywhereBody(codeOnly(read("storyPersistence.ts")));

  const storageIdx = body.indexOf(".remove(");
  const dbIdx = body.search(/\.from\(\s*['"]stories['"]\s*\)[\s\S]{0,80}?\.delete\(/);

  assert.ok(storageIdx >= 0, "스토리지 삭제(.remove) 호출이 사라졌다 — 그림 파일이 영구 고아가 된다");
  assert.ok(dbIdx >= 0, "DB row 삭제(stories.delete) 호출이 사라졌다");
  assert.ok(
    storageIdx < dbIdx,
    "DB row를 먼저 지우고 있다 — row가 사라지면 storage 프리픽스(userId/storyId)를 " +
      "다시 계산할 방법이 없어, 스토리지 삭제가 실패해도 **영영 재시도할 수 없는 고아 파일**이 남는다. " +
      "ADR-0024의 '삭제 순서 storage→DB 고정' 위반.",
  );
});

test("[정직성] DB 삭제는 error가 아니라 **반환 행**으로 판정한다", () => {
  const body = deleteEverywhereBody(codeOnly(read("storyPersistence.ts")));
  const seg = body.slice(body.search(/\.from\(\s*['"]stories['"]\s*\)/));
  assert.match(
    seg,
    /\.delete\(\)[\s\S]{0,200}?\.select\(/,
    "delete 뒤에 select가 없다 — Supabase는 RLS가 행을 걸러도 error=null + 0행을 준다. " +
      "error만 보고 성공 처리하면 아무것도 안 지우고 '삭제됐어요'라고 말하게 된다(ADR-0012가 금지한 거짓말).",
  );
});

test("[삭제 순서-meta] 가드 자가검증 — 주석에 속지 않고, 뒤집으면 실제로 잡는가", () => {
  // ① 주석만 있는 코드는 통과시키면 안 된다(원본에 실제로 그런 주석이 있다)
  const commentOnly = codeOnly(`
export async function deleteStoryEverywhere() {
  // 1) 스토리지 먼저 — DB row를 먼저 지우면 경로를 다시 찾을 방법이 없다.
  const { data } = await supabase.from('stories').delete().select('id');
}
`);
  const b1 = deleteEverywhereBody(commentOnly);
  assert.equal(b1.indexOf(".remove("), -1, "주석 안의 '스토리지 먼저'를 코드로 오인한다");

  // ② 순서를 뒤집은 코드는 storageIdx > dbIdx 여야 한다(= 본 테스트가 FAIL)
  const reversed = codeOnly(`
export async function deleteStoryEverywhere() {
  const { data } = await supabase.from('stories').delete().select('id');
  await supabase.storage.from(b).remove(paths);
}
`);
  const b2 = deleteEverywhereBody(reversed);
  const s2 = b2.indexOf(".remove(");
  const d2 = b2.search(/\.from\(\s*['"]stories['"]\s*\)[\s\S]{0,80}?\.delete\(/);
  assert.ok(s2 >= 0 && d2 >= 0 && s2 > d2, "뒤집힌 순서를 잡지 못한다 — 가드가 무의미하다");

  // ③ 정상 순서는 통과해야 한다(오탐 방지)
  const ok = codeOnly(`
export async function deleteStoryEverywhere() {
  await supabase.storage.from(b).remove(paths);
  const { data } = await supabase.from('stories').delete().select('id');
}
`);
  const b3 = deleteEverywhereBody(ok);
  assert.ok(b3.indexOf(".remove(") < b3.search(/\.from\(\s*['"]stories['"]\s*\)[\s\S]{0,80}?\.delete\(/));
});
