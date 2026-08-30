import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { worldMetaFromPreset, type CharacterType } from "./bookTypes.ts";

const ALL_TYPES: CharacterType[] = [
  "child", "rabbit", "cat", "dog", "fox", "bear", "lion", "dinosaur", "fairy", "wizard",
];

test("모든 캐릭터 종류가 한국어 이름을 갖는다 — 하나라도 비면 '{undefined} 친구'가 된다", () => {
  for (const t of ALL_TYPES) {
    const m = worldMetaFromPreset(t);
    assert.ok(m.speciesKo && m.speciesKo.trim().length > 0, `${t}: speciesKo 비어 있음`);
    assert.ok(m.species && m.characterType, `${t}: 세계관 메타 누락`);
  }
});

test("모르는 종류가 와도 undefined가 아니다 — 옛 저장분·손상 데이터 방어", () => {
  const m = worldMetaFromPreset("robot" as CharacterType);
  assert.ok(m?.speciesKo, "폴백이 없으면 문자열 조립이 그대로 깨진다");
});

/**
 * 🔴 **종 사전을 두 벌 두지 않는다.**
 *
 * 2026-08-30 실사고: `StoryStudio.convertToBuiltInCharacter`가 `typeDescriptions`라는
 * **6종짜리 사본**을 들고 있었다(`child·animal·dinosaur·fairy·robot·wizard`). 실제 `type`은
 * 종 이름(`cat`·`dog`·`rabbit`…)이 오는데 사본에 없어서 `undefined`가 나왔고,
 * `` `${undefined} 친구` ``가 그대로 `character_data`에 저장됐다 —
 * **프로덕션 표본 28건 중 14건(50%).**
 *
 * 실패가 조용했다: `Record<string, string>` 인덱싱이라 typecheck가 통과하고, `description`·
 * `intro`는 UI 소비부가 0건이라 화면에도 안 보인다. 그런데 그 값은 Edge로 가서
 * 이미지 프롬프트(StoryBible 폴백 경로 MAIN CHARACTER 블록)에 실린다.
 *
 * 그래서 잠그는 것은 «사전이 맞는가»가 아니라 **«사본이 다시 생기지 않는가»**다.
 * 종을 늘릴 때 사본이 있으면 반드시 한쪽만 갱신된다.
 */
test("[사고 재발 방지] StoryStudio가 종 사전 사본을 다시 만들지 않는다", () => {
  const src = readFileSync(new URL("../pages/StoryStudio.tsx", import.meta.url), "utf8");
  // 종 이름 3개 이상이 한 객체 리터럴 안에 한국어 값과 함께 들어가면 사본이다.
  const koNames = ["어린이", "토끼", "고양이", "강아지", "여우", "곰", "사자", "공룡", "요정", "마법사"];
  const hits = koNames.filter((n) => new RegExp(`['"\`]?\\w*['"\`]?\\s*:\\s*['"\`]${n}['"\`]`).test(src));
  assert.ok(
    hits.length < 3,
    `StoryStudio에 종 사전 사본이 생겼다 (${hits.join(", ")}) — bookTypes.worldMetaFromPreset을 쓸 것`,
  );
});

test("[사고 재발 방지] 조립 결과에 'undefined'가 들어갈 자리가 없다", () => {
  const src = readFileSync(new URL("../pages/StoryStudio.tsx", import.meta.url), "utf8");
  // 사전 인덱싱 결과를 곧장 템플릿에 넣는 패턴 — 키가 없으면 조용히 undefined가 박힌다.
  assert.ok(
    !/\$\{\s*typeDescriptions\s*\[/.test(src),
    "사전 인덱싱을 템플릿에 직접 넣지 말 것 — 키가 없으면 'undefined'가 문자열이 된다",
  );
});
