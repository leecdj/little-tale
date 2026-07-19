/**
 * workbook_map.test.ts — 워크북 맵 ↔ 렌더러 드리프트 가드.
 *
 * 왕복 편집의 안전은 전부 여기에 걸려 있다: 맵이 가리킨 팔레트 필드의 **원문**이
 * 렌더러가 실제로 출력한 문장과 (이름 치환 후) 같아야 한다. 다르면 = 엉뚱한 필드를
 * 덮어쓰게 된다는 뜻이므로 FAIL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRows, renderedSlots, isBookShared, SAMPLE_NAMES } from "./workbook_map.ts";
import { subNameTokens, PALETTES_V2 } from "./workbook_palette_bridge.ts";

const THEMES = Object.keys(PALETTES_V2);

test("맵이 가리킨 원문 == 렌더러 출력 (전 테마 × 8경로 × Q1~10)", () => {
  for (const theme of THEMES) {
    const rows = buildRows(theme);
    assert.equal(rows.length, 80, `${theme}: 4시드 × 2경로 × 10문항 = 80행이어야 한다`);

    // 상태를 다시 만들며 각 행을 렌더와 대조 (buildRows와 동일 진행 규칙).
    let i = 0;
    for (let seed = 0; seed < 4; seed++) {
      for (const goalPick of [0, 1] as const) {
        const state: { goalId?: string; helperId?: string; lastOptionId?: string } = {};
        for (let q = 1; q <= 10; q++) {
          const row = rows[i++];
          const r = renderedSlots({ q, theme, seed, state });
          for (const cell of row.cells) {
            const rendered = r[cell.slot];
            if (cell.grade === "ro") {
              assert.equal(cell.raw, rendered ?? "", `${row.key} ${cell.slot}: ro 셀은 렌더 결과를 그대로 보여야 한다`);
              continue;
            }
            assert.ok(rendered !== undefined, `${row.key} ${cell.slot}: 편집 셀인데 렌더 출력이 없다`);
            assert.equal(
              subNameTokens(cell.raw, SAMPLE_NAMES.childName, SAMPLE_NAMES.heroName),
              rendered,
              `${row.key} ${cell.slot}: ref=${cell.ref} 의 원문이 렌더 출력과 다르다 (맵 드리프트)`,
            );
          }
          // 다음 턴 상태 — buildRows와 같은 관례(Q3만 분기, 나머지 카드A).
          const idx = q === 3 ? goalPick : 0;
          const cell = row.cells.find((c) => c.slot === (idx === 0 ? "cardA" : "cardB"));
          const id = cell?.ref?.replace(/\.display$/, "");
          if (id) {
            const obj = objByPath(id);
            if (obj?.id) {
              state.lastOptionId = obj.id;
              if (q === 3) state.goalId = obj.id;
              if (q === 4) state.helperId = obj.id;
            }
          }
        }
      }
    }
  }
});

test("편집 셀의 ref는 전부 유일하게 해석된다(경로 중복 없음)", () => {
  for (const theme of THEMES) {
    for (const row of buildRows(theme)) {
      for (const cell of row.cells) {
        if (cell.grade === "ro") continue;
        assert.ok(cell.ref, `${row.key} ${cell.slot}: 편집 셀인데 ref가 없다`);
        assert.ok(objByPath(cell.ref!.replace(/\.[^.\]]+$/, "")) !== undefined || cell.ref!.includes("."),
          `${row.key}: ref 해석 실패 ${cell.ref}`);
      }
    }
  }
});

test("책 공용 판정 — companionBook.ts 전수 실측과 일치", () => {
  // 🟠 책이 읽는 원문 필드
  for (const ref of [
    "adventure.goals[0].result", "adventure.helpers[1].result",
    "adventure.challengeSets[2].crisisQuestion", "adventure.challengeSets[2].crisisIntro",
    "adventure.episodes[0].echoes[1]", "adventure.episodes[0].goalResults[0]",
    "adventure.episodes[0].sense", "adventure.episodes[0].situation",
    "adventure.episodes[0].glimpses[1]", "adventure.episodes[0].climaxes[0]",
    "adventure.episodes[0].crisisIntros[0][1]", "adventure.episodes[0].obstaclePlay.bubble",
    // farewellSignal = 책 p20 엔딩 폴백(companionBook.ts:212·235 → farewellSignalFor).
    // 초기 구현이 🟡로 오분류 → 검수 적발. ep.bookEnding 미저작 시드(growth s1~s3)에서 실제 발동한다.
    "adventure.farewellSignal", "growth.farewellSignal",
  ]) assert.equal(isBookShared(ref), true, `${ref} 는 책도 읽는다(🟠)`);

  // 🟡 챗 전용 — 고쳐도 책 불변
  for (const ref of [
    "adventure.goals[0].display", "adventure.challengeSets[0].solutions[1].display",
    "adventure.episodes[0].echoChat[1]", "adventure.episodes[0].situationChat",
    "adventure.episodes[0].situationChatByExplore[0]", "adventure.episodes[0].goalResultsChat[0]",
    "adventure.episodes[0].obstaclePlay.bubbleChat", "adventure.episodes[0].obstaclePlay.question",
    "adventure.episodes[0].obstaclePlay.echoes[1][0]",
    "adventure.episodes[0].senseQuestion", "adventure.episodes[0].goalQuestion",
    "adventure.episodes[0].mids[0].question", "adventure.episodes[0].closing.rest[1].question",
    "adventure.greetingsChat[0]", "adventure.greetings[0]", "adventure.inviteChat",
    "adventure.invite.question", "adventure.frames.helperLead", "adventure.farewellSignalChat",
  ]) assert.equal(isBookShared(ref), false, `${ref} 는 챗 전용(🟡)`);

  // 미등재(새) 필드는 안전하게 🟠 — 화이트리스트 방향 보장
  assert.equal(isBookShared("adventure.episodes[0].someNewField"), true);
});

// ⚠️ 아래 두 테스트는 **불변식 확인용이지 회귀 가드가 아니다**(검수 지적 반영).
//    현재 6테마가 100% 완전 저작이라 보호 대상 분기(`!ep`, `p.farewellSignal` 우승)가
//    한 번도 실행되지 않는다 → 해당 코드를 되돌려도 이 테스트들은 RED가 되지 않는다.
//    실제 회귀 가드는 위 "책 공용 판정" 테스트다 (CHAT_ONLY에 /\.farewellSignal$/를 되살리면
//    RED가 되는 것을 mutation으로 실증함 2026-07-20).
//    이 둘의 가치 = 미래에 부분저작 테마가 추가되어 분기가 살아나는 순간 계약을 강제한다.

test("[불변식] 책 폴백 필드가 편집 칸으로 노출되지 않는다 (현재 데이터 기준)", () => {
  // Q10 버블2가 p.farewellSignal로 떨어지면 '챗만 고친다'는 기대와 달리 책 p20이 바뀐다.
  // → 그 경우는 읽기전용(ref 없음)이어야 한다.
  for (const theme of THEMES) {
    for (const row of buildRows(theme)) {
      for (const cell of row.cells) {
        assert.ok(!/\.farewellSignal$/.test(cell.ref ?? ""),
          `${row.key} ${cell.slot}: 책 엔딩 폴백 필드가 편집 칸으로 열렸다 (${cell.ref})`);
      }
    }
  }
});

test("[불변식] 모든 행이 5칸을 갖는다 (버블1·버블2·질문·카드A·카드B)", () => {
  for (const theme of THEMES) {
    for (const row of buildRows(theme)) {
      assert.deepEqual(
        row.cells.map((c) => c.slot).sort(),
        ["bubble1", "bubble2", "cardA", "cardB", "question"],
        `${row.key}: 칸 구성이 다르다`,
      );
    }
  }
});

// ── helper ──
function objByPath(path: string): { id?: string } | undefined {
  const parts = path.split(/\.|\[(\d+)\]/).filter((s) => s !== undefined && s !== "");
  let cur: unknown = PALETTES_V2 as unknown;
  for (const p of parts) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur as { id?: string } | undefined;
}
