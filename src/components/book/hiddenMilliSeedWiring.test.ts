/**
 * hiddenMilliSeedWiring.test.ts — **두 뷰어가 같은 씨앗을 쓰는가.**
 *
 * ## 무엇을 지키나
 * 「같은 책이면 밀리가 언제나 같은 쪽·같은 자리」(편집장 D4-a)는 아이가 부모에게 「여기 있어」를
 * 보여 줄 수 있게 하는 약속이다. 그런데 그 책은 **두 화면**에서 열린다 — 미리보기
 * (`PreviewStory`)와 공유 링크(`SharedStory`). 둘이 다른 씨앗을 쓰면 약속이 깨지고,
 * **깨진 것이 화면에 아무 표시도 안 난다**(양쪽 다 «어딘가에 밀리가 있는» 정상 화면이다).
 *
 * ## 왜 이 검사가 생겼나 (2026-09-16 검수 [심각])
 * 한때 미리보기 씨앗이 `제목 || routeStoryId || dbStoryId`였다. 「제목이 먼저니 괜찮다」고
 * 적어 뒀지만 **실행 순서가 반대**였다 — `storyTitle`은 첫 렌더에 `""`이고 실제 제목은
 * effect에서 나중에 오는데, `dbStoryId`는 이 화면에 오기 전에 이미 심겨 있다. 그래서 OR 체인은
 * 매번 id로 떨어졌고 훅이 그 id를 굳혔다. 공유 링크는 제목만 쓰므로(페이로드에 id가 없다)
 * **같은 책에서 밀리가 다른 쪽에 있었다.**
 *
 * ## 왜 소스 검사인가
 * 계약이 「어느 값을 훅에 넘기는가」라는 **배선**이고, 그 값은 3천 줄 컴포넌트의 렌더 순서에
 * 달려 있다. 렌더를 흉내 내는 것보다 «무엇을 넘기는지»를 그대로 읽는 편이 정확하다
 * (`helperPortraitLazyWiring.test.ts`와 같은 방침).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** 주석을 먼저 걷는다 — 씨앗 식 안의 설명문에도 쉼표·괄호가 들어 있어 그냥 자르면 어긋난다. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[^\n]*?\/\/[^\n]*$/gm, (m) => m.split("//")[0]!);
}

/** `useHiddenMilli( 씨앗, 쪽수 )`의 두 인자를 소스에서 떼어 온다. */
function seedCall(relPath: string): { seed: string; pageCount: string } {
  const src = stripComments(readFileSync(join(repo, relPath), "utf8"));
  const at = src.indexOf("useHiddenMilli(");
  assert.notEqual(at, -1, `${relPath}: useHiddenMilli 호출이 없다`);
  let depth = 0;
  let i = src.indexOf("(", at);
  const start = i + 1;
  for (; i < src.length; i++) {
    if (src[i] === "(") depth++;
    else if (src[i] === ")") { depth--; if (depth === 0) break; }
  }
  // 최상위 쉼표로만 가른다(괄호 안의 쉼표는 건너뛴다).
  const args = src.slice(start, i);
  const parts: string[] = [];
  let d = 0, buf = "";
  for (const ch of args) {
    if (ch === "(" || ch === "[" || ch === "{") d++;
    else if (ch === ")" || ch === "]" || ch === "}") d--;
    if (ch === "," && d === 0) { parts.push(buf); buf = ""; continue; }
    buf += ch;
  }
  parts.push(buf);
  return { seed: (parts[0] ?? "").trim(), pageCount: (parts[1] ?? "").trim() };
}

const PAGES = [
  "src/pages/PreviewStory.tsx",
  "src/pages/SharedStory.tsx",
] as const;

/**
 * 🔴 씨앗에 **절대 들어오면 안 되는 것들** — 공유 페이로드가 못 받는 값이다
 * (`shared-story/index.ts`는 토큰으로 열고 스토리 id를 안 내려준다).
 * 하나라도 섞이면 그 화면만 다른 자리에 밀리를 놓는다.
 */
const FORBIDDEN = [
  "dbStoryId",
  "routeStoryId",
  "storyId",
  "token",
  "currentStoryId",
  "Math.random",
  "Date.now",
  "uuid",
];

test("두 뷰어 모두 «제목»만 씨앗으로 쓴다 — id·토큰이 섞이면 공유 링크에서 밀리가 이사한다", () => {
  for (const rel of PAGES) {
    const { seed: expr } = seedCall(rel);
    assert.match(
      expr,
      /title/i,
      `${rel}: 씨앗 식에 제목이 없다 — 받은 식: ${JSON.stringify(expr)}`,
    );
    for (const bad of FORBIDDEN) {
      assert.ok(
        !expr.includes(bad),
        `${rel}: 씨앗 식에 «${bad}»가 섞였다 — 공유 뷰어는 그 값을 못 받으므로 ` +
          `같은 책에서 밀리가 다른 쪽에 있게 된다.\n받은 식: ${expr}`,
      );
    }
  }
});

/**
 * 쪽 수도 같아야 한다 — `hidingPages(seed, pageCount)`가 쪽 수를 쓰므로, 한쪽이
 * `book.pages.length`를 넘기면 미완성 책에서 배치가 갈린다.
 */
test("두 뷰어가 같은 쪽 수를 넘긴다 — 쪽 수가 다르면 배치도 다르다", () => {
  for (const rel of PAGES) {
    const { pageCount } = seedCall(rel);
    assert.match(
      pageCount,
      /STORYBOOK_PAGE_COUNT/,
      `${rel}: 쪽 수로 STORYBOOK_PAGE_COUNT를 안 쓴다(받은 식: ${JSON.stringify(pageCount)}) — ` +
        `두 화면이 다른 수를 넘기면 같은 책에서도 배치가 갈린다`,
    );
  }
});
