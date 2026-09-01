import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 🔴 [2026-08-05] **결제 후·책장 재열람에서 부록이 통째로 사라지던 것.**
 *
 * ## 사고
 * 편집장 보고 "결제했는데 부록이 안 보여". 축은 결제가 아니라 **재열람 경로**였다 —
 * `/payment/success`가 `/preview/:id`로 보내면 `PreviewStory`의 DB 분기가 도는데,
 * 그 분기는 `storyPayloadRef`(ref)만 채우고 `storyData` state를 **안 채웠다**.
 * 부록 판정(`hasAppendix`)은 렌더에서 `storyData.theme` + `factPack.keyLocations[0]`을
 * 읽으므로 둘 다 null → 낱말 null → 부록이 통째로 책에 **끼워지지도 않았다**.
 * 결제 전 미리보기는 세션 경로라 멀쩡했기 때문에 "결제하면 없어진다"로 보였다.
 *
 * ## 지키는 것 (둘 다 있어야 부록이 산다 — 하나만 되돌려도 조용히 죽는다)
 * ① DB select가 `fact_pack`을 **읽어 온다**. 화이트리스트 select라 컬럼을 빠뜨리면
 *    `data.fact_pack`이 `undefined`가 되고 아무 에러도 안 난다.
 * ② 그 분기가 `setStoryData`로 테마·factPack을 **state에 올린다**. ref만 채우면
 *    렌더가 못 본다(위 사고 그대로).
 *
 * ## 왜 소스 검사인가
 * `PreviewStory`는 supabase 클라이언트·라우터·react-pageflip에 얹혀 있어 node 유닛
 * 그물 밖이다(`deadChatEscapeWiring.test.ts`와 같은 사정). 배선 불변식만 잠근다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const preview = codeOnly(readFileSync(join(srcDir, "pages", "PreviewStory.tsx"), "utf8"));

/** 재열람 DB 분기 — select부터 그 뒤 배선까지. */
const dbBranch = preview.match(/\.select\('pages[\s\S]*?dbStoryId'[\s\S]{0,600}/)?.[0] ?? "";

test("🔴 [재열람] DB select가 fact_pack을 읽어 온다 — 부록 낱말의 유일한 입력", () => {
  assert.ok(dbBranch.length > 0, "재열람 select 분기를 못 찾았다 — 이 테스트가 낡았다");
  assert.match(
    dbBranch,
    /\.select\('[^']*\bfact_pack\b[^']*'\)/,
    "select 화이트리스트에 fact_pack이 없다 — 재열람·결제 후 부록 4장이 통째로 빠진다",
  );
});

test("🔴 [재열람] DB 분기가 storyData state를 채운다 — ref만 채우면 렌더가 못 본다", () => {
  assert.match(
    dbBranch,
    /setStoryData\(/,
    "재열람 분기에 setStoryData가 없다 — 부록·표지 편지 테마가 렌더에서 죽는다",
  );
  assert.match(
    dbBranch,
    /factPack: dbFactPack/,
    "재열람 분기가 factPack을 state에 올리지 않는다 — hasAppendix가 영영 false다",
  );
});

test("[재열람] 세션이 채운 두꺼운 값을 DB 두 조각으로 덮지 않는다", () => {
  // 세션 경로의 storyData엔 messages·character까지 있다. 같은 탭에서 결제 복귀 시
  // 통째로 갈아치우면 조각 극장(pieceTheater)·표지 폴백이 함께 죽는다.
  assert.match(
    dbBranch,
    /setStoryData\(\(prev\) => \(\{\s*\.\.\.\(prev \?\? \{\}\)/,
    "재열람 분기가 storyData를 병합이 아니라 교체로 쓴다",
  );
});

/**
 * 🔴 [2026-09-01] **부록이 「네 책에서 나온 낱말」이라고 말하는데 절반이 그 책에 없었다.**
 *
 * ## 사고
 * `stories` row에 **분기(A·B)가 없다.** 그래서 이 호출은 `branch: 0`으로 고정돼 있다.
 * 그런데 분기 A·B는 같은 배경을 쓰면서 산문이 갈라지므로, B 책에는 A 낱말이 실린다 —
 * 실측(2026-09-01) **B 책 24권 전부**가 어긋났고, 그 책에 없는 낱말이 다섯 중 2~3개였다.
 *
 * ## 처방 — 분기를 역판정하지 않고 **책을 직접 읽는다**
 * 물어야 할 것이 「어느 분기인가」가 아니라 「이 낱말이 이 책에 있는가」이기 때문이다.
 * 선택기에 본문을 넘기면 그 책에 실재하는 낱말만 쓴다(`selectAppendixWords`의 `prose`).
 *
 * ## 왜 소스 검사인가
 * 위와 같은 사정 — `PreviewStory`는 node 유닛 그물 밖이다. 선택기 쪽 계약은
 * `wordDictionary.test.ts`의 「분기를 몰라도 그 책 낱말이다」가 지키고, **여기서는 배선만** 잠근다.
 * 둘 다 있어야 한다: 필터가 살아 있어도 본문을 안 넘기면 아무 일도 안 일어난다.
 */
const appendixWordsCall = preview.match(/selectAppendixWords\(\{[\s\S]{0,220}?\}\)/)?.[0] ?? "";

test("[부록 낱말] 선택기에 그 책 본문을 넘긴다 — 분기가 없어도 «그 책 낱말»이 된다", () => {
  assert.match(
    appendixWordsCall,
    /prose/,
    "selectAppendixWords에 prose를 안 넘긴다 — branch:0 고정이라 B 책에 A 낱말이 실린다",
  );
  assert.match(
    preview,
    /storyPages\.length >= STORYBOOK_PAGE_COUNT[\s\S]{0,120}storyPages\.map\(/,
    "본문을 «다 왔을 때만» 잇지 않는다 — 앞 2쪽만 넘기면 필터가 폴백해 분기가 다시 어긋난다",
  );
});
