import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gameStageCopy } from "./gameStageCopy.ts";

/**
 * **게임 컴포넌트에 굳은 한글이 남아 있으면 잡는다.**
 *
 * ## 왜 있나 (2026-09-01 · 검수 지적)
 * 영어화 감사에서 «게임엔 보이는 글자가 없다»고 보고했는데 **틀렸다.** JSX 텍스트 노드
 * (`>글자<`)만 grep했더니 삼항 안의 문자열을 통째로 놓쳤다:
 *   - `GameStage.tsx` — `) : "해냈다!"` (**모든 게임 클리어 때** 뜬다)
 *   - `SlideGame.tsx` — `{flare.big ? "부스트!" : "씽!"}` (미는 **내내** 뜬다)
 * 플래그를 켜면 챗·카드·한마디는 영어인데 게임 안에서만 한국어가 튀어나온다 —
 * 이 스프린이 없애려던 «화면 한가운데 언어 경계»가 게임에서 재발하는 것이다.
 *
 * → 사람의 grep을 믿지 않는다. **주석을 지우고 남는 한글 문자열 전수**를 본다.
 *
 * ## 무엇을 허용하나 (allowlist)
 * 「아직 영어가 안 된 것」이 아니라 **「영어로 안 하기로 한 것」**이다(편집장 결정):
 * 버튼 라벨과 `aria-label`. 늘릴 때는 그 결정을 근거로 적을 것 — 그냥 통과시키려고 늘리면
 * 이 게이트는 죽는다.
 */

/** 편집장 결정으로 한국어를 유지하는 문구 — 버튼에 **쓰인 글자**다. */
const KEEP_KOREAN = new Set(["숙이기", "점프", "건너뛰기"]);

/** 개발자만 보는 것 — 콘솔·오류 경계. 아이 화면이 아니다. */
const DEV_ONLY = /console\.(error|warn|log)\(\s*$/;

function stripComments(src: string): string {
  let out = "", i = 0;
  while (i < src.length) {
    if (src.startsWith("//", i)) { const j = src.indexOf("\n", i); i = j < 0 ? src.length : j; }
    else if (src.startsWith("/*", i)) { const j = src.indexOf("*/", i); i = j < 0 ? src.length : j + 2; }
    else { out += src[i]; i++; }
  }
  return out;
}

/**
 * `aria-*` 속성값을 **통째로** 걷어낸다 — 값이 삼항이면 문자열이 중괄호 안쪽 깊이 들어가 있어서
 * 「속성 바로 뒤인가」로는 못 가린다(첫 시도가 정확히 그래서 세 건을 오탐했다).
 * 중괄호 짝을 세어 표현식 전체를 지운다.
 */
function stripAria(src: string): string {
  let out = "", i = 0;
  const re = /aria-[a-z]+=/g;
  let m: RegExpExecArray | null;
  let last = 0;
  while ((m = re.exec(src))) {
    out += src.slice(last, m.index);
    let j = m.index + m[0].length;
    if (src[j] === "{") {
      let depth = 0;
      for (; j < src.length; j++) {
        if (src[j] === "{") depth++;
        else if (src[j] === "}") { depth--; if (depth === 0) { j++; break; } }
      }
    } else if (src[j] === '"' || src[j] === "'") {
      const q = src[j];
      j = src.indexOf(q, j + 1);
      j = j < 0 ? src.length : j + 1;
    }
    last = j;
    re.lastIndex = j;
  }
  return out + src.slice(last);
}

test("[게임] 컴포넌트에 굳은 한글이 없다 — 표(gameStageCopy)를 거치지 않은 글자는 영어로 못 바뀐다", () => {
  const dir = "src/components/games";
  const leaks: string[] = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
    const src = stripAria(stripComments(readFileSync(`${dir}/${f}`, "utf8")));
    for (const m of src.matchAll(/"([^"\n]*[가-힣][^"\n]*)"|'([^'\n]*[가-힣][^'\n]*)'/g)) {
      const text = (m[1] ?? m[2]) as string;
      const before = src.slice(Math.max(0, m.index! - 60), m.index!);   // aria는 위에서 이미 걷어냈다
      if (DEV_ONLY.test(before)) continue;                                  // 아이가 안 본다
      if (KEEP_KOREAN.has(text.trim())) continue;                           // 버튼 — 유지 결정
      leaks.push(`${f}: "${text}"`);
    }
    // JSX 텍스트 노드도 본다 — 문자열 리터럴이 아니라 마크업 사이에 그냥 적힌 글자.
    for (const m of src.matchAll(/>\s*([^<>{}\n]*[가-힣][^<>{}]*?)\s*</g)) {
      const text = m[1].trim();
      if (KEEP_KOREAN.has(text)) continue;
      leaks.push(`${f}: >${text}<`);
    }
  }
  assert.deepEqual(
    leaks, [],
    `게임 화면에 굳은 한글이 있다 — gameStageCopy.ts로 옮기거나, 유지 결정이면 KEEP_KOREAN에 근거와 함께 넣어라:\n  ${leaks.join("\n  ")}`,
  );
});

test("[게임] 두 언어가 같은 자리를 덮는다 — 한쪽만 늘리면 그 문구가 한국어로 남는다", () => {
  const ko = gameStageCopy("ko");
  const en = gameStageCopy("en");
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ko).sort());
  for (const [k, v] of Object.entries(en)) {
    assert.ok(!/[가-힣]/.test(v), `${k}: 영어 표에 한글이 남았다 — "${v}"`);
    assert.ok(v.trim().length > 0, `${k}: 비어 있다 — 축하 자리가 빈 화면이 된다`);
  }
  for (const [k, v] of Object.entries(ko)) {
    assert.ok(/[가-힣]/.test(v), `${k}: 한국어 표가 한글이 아니다 — "${v}"`);
  }
});

test("[게임] 모르는 언어·없음은 한국어로 떨어진다 — 빈 화면보다 낫다", () => {
  assert.deepEqual(gameStageCopy(undefined), gameStageCopy("ko"));
  assert.deepEqual(gameStageCopy("ja"), gameStageCopy("ko"));
  assert.notDeepEqual(gameStageCopy("en"), gameStageCopy("ko"));
});

test("[게임] 셸이 언어를 게임에 내려 준다 — 안 내려 주면 미끄럼틀 플레어가 한국어로 남는다", () => {
  const stage = readFileSync("src/components/games/GameStage.tsx", "utf8");
  assert.match(stage, /language=\{language\}/, "GameStage가 게임 컴포넌트에 language를 안 넘긴다");
  const studio = readFileSync("src/pages/StoryStudio.tsx", "utf8");
  // 🔴 `storyLanguage`가 아니라 **서버가 정한 언어**여야 한다 — 플래그를 프런트가 모르기 때문.
  assert.match(studio, /language=\{chatLanguageRef\.current\}/, "StoryStudio가 GameStage에 서버 판정 언어를 안 넘긴다");
});
