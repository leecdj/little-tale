import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 유료 삽화 영속화가 **마지막 한 장을 흘리지 않는지** 소스에서 확인한다.
 *
 * ## 지키는 것
 * 업로드에 성공한 페이지는 **전부** 같은 배치의 DB 쓰기에 실려야 한다.
 *
 * ## 무엇이 깨졌었나 (2026-07-31 CEO 실측)
 * 20장이 다 그려진 책을 책장에서 다시 열면 마지막 한 장이 **다시 그려졌다**(리본 19/20).
 * 원인: 영속화 루프가 `setStoryPages`로만 URL을 반영하고 곧바로 `syncPagesToDb()`를 불렀는데,
 * 그 함수는 `storyPagesRef`(= state 커밋 **전** 스냅샷)를 직렬화한다. 배치의 마지막 장은
 * 아직 `data:`라 `serializePagesForDb`가 null로 떨어뜨렸고, 그 장만 DB에서 비었다.
 * 재방문 시 `missing` self-heal이 그 장을 새로 생성 — 돈이 나가고, 아이가 보고 산 그림이
 * **다른 그림으로 바뀌었다**. 중간 장들이 멀쩡했던 건 다음 업로드의 await가 커밋 틈을 준 덕이다.
 *
 * ## 왜 소스 검사인가
 * 결함이 3200줄 컴포넌트의 async effect 안, "await 사이에 React가 커밋했는가"라는 타이밍에
 * 걸려 있다. 컴포넌트 테스트로 재현하려면 Supabase 세션·Storage 업로드·RPC를 전부 세우고
 * 커밋 타이밍까지 조작해야 하는데, 정작 지키려는 계약은 **인자 하나**다.
 * `audioStartGateWiring.test.ts`와 같은 방침 — 계약이 한 줄이면 소스가 곧 계약이다.
 * 순수 규칙(업로드 맵이 `data:`를 이긴다)은 `previewPageSerialize.test.ts`가 이미 지킨다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

test("[삽화 영속] syncPagesToDb가 업로드 맵을 **필수로** 받아 직렬화에 넘긴다", () => {
  // 🔴 `?:`(옵셔널)로 되돌리면 이 테스트가 깨진다 — 필수여야 빠뜨린 호출을 tsc가 잡는다.
  //    소스 검사는 "명시적 undefined 전달"까지는 못 잡으므로 타입이 1차 방어다.
  assert.match(
    preview,
    /const syncPagesToDb\s*=\s*async\s*\(\s*storyId:\s*string,\s*uploadedUrls:\s*ReadonlyMap<number,\s*string>\s*\)/,
    "syncPagesToDb의 uploadedUrls가 필수 인자가 아니다 — 옵셔널이면 빠뜨려도 컴파일이 통과한다",
  );
  assert.match(
    preview,
    /const pages = serializePagesForDb\(uploadedUrls\)/,
    "받은 uploadedUrls를 직렬화에 넘기지 않는다 — 인자만 있고 배선이 없으면 orphan이다",
  );
});

test("[삽화 영속] 유료 루프가 배치 업로드 결과를 모아 그대로 넘긴다", () => {
  assert.match(
    preview,
    /const uploaded = new Map<number,\s*string>\(\)/,
    "배치 업로드 결과를 모으는 맵이 없다",
  );
  assert.match(
    preview,
    /uploaded\.set\(p\.number,\s*r\.publicUrl\)/,
    "업로드 성공분을 맵에 담지 않는다",
  );
  assert.match(
    preview,
    /await syncPagesToDb\(storyId,\s*uploaded\)/,
    "모은 맵을 DB 동기화에 넘기지 않는다 — 이게 빠지면 배치의 마지막 장이 DB에서 빈다",
  );
});

test("🔴 [삽화 영속] 맵 없이 부르는 syncPagesToDb 호출이 남아 있지 않다", () => {
  const bare = preview.match(/syncPagesToDb\(\s*storyId\s*\)/g) ?? [];
  assert.equal(
    bare.length,
    0,
    `업로드 맵 없이 부르는 호출이 ${bare.length}건 남았다 — 그 경로는 마지막 장을 다시 잃는다`,
  );
});
