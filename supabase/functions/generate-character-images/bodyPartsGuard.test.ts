/**
 * bodyPartsGuard.test.ts — 부위 중복 금지 문장이 **두 분기 모두에** 있는지 지키는 가드.
 *
 * 왜 필요한가: `buildCharacterVisualPrompt`는 아이가 캐릭터를 어떻게 만들었느냐에 따라
 * 두 갈래로 갈린다.
 *   ① 타일 선택 ("주인공 종류" 10종, characterCreation.ts) → characterType human/animal/fantasy
 *   ② 자유 입력 ("또는 직접 입력")                          → characterType custom
 * 둘 다 라이브인데 금지 문장이 ①에만 있어서, 같은 "토끼"를 ②로 넣으면 귀가 4개로 나왔다
 * (2026-08-30 실측). 초상은 전 페이지에 참조로 붙으므로 결함 하나가 삽화 전부에 복사된다
 * (절대룰 #8). 한쪽만 고치면 같은 사고가 반대편에서 재발하므로 대칭을 테스트로 못박는다.
 *
 * 소스 문자열 검사인 이유는 securitySurface.test.ts와 같다 — Edge 함수 본체는 node 유닛테스트
 * 그물 밖이라 행위 테스트로 잡히지 않는다. 여기서 검사하는 것은 "이 문장이 두 프롬프트에
 * 실리는가"이고 그것이 곧 목표다(프록시가 아니라 계약).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const src = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "index.ts"),
  "utf8",
);

/** 주석 제외 — 근거 주석에 같은 문장이 인용돼 있어도 통과하면 안 된다. */
const codeOnly = src
  .split("\n")
  .filter((l) => !l.trim().startsWith("//") && !l.trim().startsWith("*") && !l.trim().startsWith("/*"))
  .join("\n");

const GUARD = "No duplicated or extra body parts";

test("부위 중복 금지 문장이 두 프롬프트 분기에 모두 실린다", () => {
  const hits = codeOnly.split(GUARD).length - 1;
  assert.equal(
    hits,
    2,
    `"${GUARD}" 가 ${hits}회만 나온다 — 타일 경로와 자유입력 경로 **둘 다** 있어야 한다. ` +
      `한쪽에서 지웠다면 반대편도 함께 판단할 것(2026-08-30 귀 4개 사고).`,
  );
});

test("금지형으로만 쓴다 — 요구형 문구는 귀 없는 개념에 귀를 만든다", () => {
  // "exactly one pair of ears" 류 요구형은 dinosaur·유령·로봇·구름에 없던 부위를 만든다
  // (파일 내 2026-08-01 주석의 사고). 금지형 유지가 계약이다.
  assert.ok(
    !/exactly (one|two) (pair of )?(ears|eyes|arms|legs)/i.test(codeOnly),
    "요구형 부위 문구가 들어왔다 — 금지형(never …)으로 되돌릴 것",
  );
});
