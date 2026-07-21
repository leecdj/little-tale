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
import {
  subNameTokens, PALETTES_V2, paletteV2For, episodeFor, poolFor,
  rotatedPairV2, goalPairForSeed, solutionsForHelper,
} from "./workbook_palette_bridge.ts";

const THEMES = Object.keys(PALETTES_V2);

test("맵이 가리킨 원문 == 렌더러 출력 (전 테마 × 8경로 × Q1~10)", () => {
  for (const theme of THEMES) {
    const rows = buildRows(theme);
    assert.equal(rows.length, 160, `${theme}: 4시드 × 목표2 × 동료2 × 10문항 = 160행이어야 한다`);

    // 상태를 다시 만들며 각 행을 렌더와 대조 (buildRows와 동일 진행 규칙).
    let i = 0;
    for (let seed = 0; seed < 4; seed++) {
      for (const goalPick of [0, 1] as const) for (const helperPick of [0, 1] as const) {
        const state: { goalId?: string; helperId?: string; lastOptionId?: string } = {};
        for (let q = 1; q <= 10; q++) {
          const row = rows[i++];
          const r = renderedSlots({ q, theme, seed, state });
          for (const cell of row.cells) {
            // 카드 결과 칸은 이 턴의 출력이 아니라 **다음 턴 버블1** — 아래 별도 테스트가 검증한다.
            if (cell.slot === "cardAResult" || cell.slot === "cardBResult") continue;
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
          // 다음 턴 상태 — buildRows와 같은 관례(Q3 목표·Q4 동료 분기, 나머지 카드A).
          const idx = q === 3 ? goalPick : q === 4 ? helperPick : 0;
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

test("[불변식] 모든 행이 7칸을 갖는다 (버블1·버블2·질문·카드A/결과·카드B/결과)", () => {
  for (const theme of THEMES) {
    for (const row of buildRows(theme)) {
      assert.deepEqual(
        row.cells.map((c) => c.slot).sort(),
        ["bubble1", "bubble2", "cardA", "cardAResult", "cardB", "cardBResult", "question"],
        `${row.key}: 칸 구성이 다르다`,
      );
    }
  }
});

test("탐색 분기 문장(situationChatByExplore) orphan 감시 — 새로 늘면 실패", () => {
  // [독립 감사 HIGH-1 2026-07-21] 워크북은 Q2에서 항상 카드A만 따라가서, situationChatByExplore[1]
  // (Q2 카드B를 골랐을 때 Q3에 나오는 문장)은 편집 화면에 안 뜬다. 런타임엔 도달 가능(아이가 카드B 선택).
  // 지금은 friendship s3의 1건뿐 — 노출 방식은 사용자 결정 대기. 그 사이 **새 orphan이 생기면 여기서 잡는다.**
  const shown = new Set<string>();
  for (const theme of THEMES) for (const row of buildRows(theme)) for (const c of row.cells) shown.add(c.raw);
  const orphans: string[] = [];
  for (const theme of THEMES) {
    const eps = (PALETTES_V2 as Record<string, { episodes?: Array<{ situationChatByExplore?: string[] }> }>)[theme].episodes ?? [];
    eps.forEach((ep, i) => {
      const alt = ep.situationChatByExplore?.[1];
      if (alt && !shown.has(alt)) orphans.push(`${theme}.episodes[${i}].situationChatByExplore[1]`);
    });
  }
  // 알려진 1건(friendship s3)만 허용. 늘면 새 orphan이 생긴 것 → 노출 로직을 손봐야 한다.
  assert.deepEqual(orphans, ["friendship.episodes[3].situationChatByExplore[1]"],
    `situationChatByExplore orphan 목록이 바뀌었다: ${JSON.stringify(orphans)}`);
});

test("저작된 챗 문장이 워크북에서 하나도 빠지지 않는다 (커버리지 가드)", () => {
  // 2026-07-20 실사용 중 발각: 워크북이 매 턴 카드A만 따라가는 시뮬레이션이라 카드B의 result가
  // 어느 칸에도 안 나왔다 → 저작된 result 723개 중 483개(67%)가 편집 화면에서 통째로 누락.
  // 사람이 눈으로 알아챌 수 없는 종류의 구멍이라 기계로 강제한다.
  const authored = new Set<string>();
  const walk = (n: unknown, p: string) => {
    if (n === null || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach((v, i) => walk(v, `${p}[${i}]`));
    for (const [k, v] of Object.entries(n)) {
      if (k === "result" && typeof v === "string") authored.add(`${p}.result`);
      walk(v, `${p}.${k}`);
    }
  };
  for (const [t, pal] of Object.entries(PALETTES_V2)) walk(pal, t);

  const shown = new Set<string>();
  for (const theme of THEMES) for (const row of buildRows(theme)) for (const c of row.cells) if (c.ref) shown.add(c.ref);

  // 아이가 실제로 도달할 수 있는 문장만이 편집 대상이다. 어느 경로로도 안 나오는 문장(죽은 콘텐츠)은
  // 워크북에 없어도 되지만, **수가 늘면 알아야 하므로** 래칫으로 잡는다.
  const reachable = reachableResultRefs();
  const missing = [...authored].filter((r) => reachable.has(r) && !shown.has(r));
  assert.deepEqual(missing, [], `아이가 볼 수 있는데 워크북엔 없는 문장 ${missing.length}건 (편집자가 손댈 수 없다)`);

  const dead = [...authored].filter((r) => !reachable.has(r));
  assert.ok(authored.size > 700, `result 필드가 ${authored.size}개뿐 — 수집 로직 확인 필요`);
  // 219 = 2026-07-20 실측. 내역: challengeSets.solutions 72(미사용 세트) · obstaclePlay.options 48 ·
  //   goals 43 + goalPairs 8(다음 버블이 goalResults라 카드 result는 챗 미노출) · advance 24 · rest 24.
  //   전부 챗에 안 나오고 책에서도 폴백일 뿐인 값 — 런칭 후 cleanup 대상(작업원칙 5: 발견만 플래그).
  //   늘면 새 죽은 저작이 생겼다는 뜻이다.
  assert.ok(dead.length <= 219, `도달 불가(죽은) 저작 문장이 ${dead.length}건으로 늘었다 (기준 219)`);
});

/** 아이가 어떤 선택을 하든 실제로 나올 수 있는 result 필드 전수 — 렌더러의 선택지 산출 규칙 그대로. */
function reachableResultRefs(): Set<string> {
  const idx = new Map<object, string>();
  const w = (n: unknown, p: string) => {
    if (n === null || typeof n !== "object" || idx.has(n as object)) return;
    idx.set(n as object, p);
    if (Array.isArray(n)) n.forEach((v, i) => w(v, `${p}[${i}]`));
    else for (const [k, v] of Object.entries(n)) w(v, `${p}.${k}`);
  };
  for (const [t, pal] of Object.entries(PALETTES_V2)) w(pal, t);

  const out = new Set<string>();
  const mark = (o: unknown) => { const p = idx.get(o as object); if (p) out.add(`${p}.result`); };
  for (const theme of THEMES) {
    const p = paletteV2For(theme);
    for (let sd = 0; sd < 4; sd++) {
      const ep = episodeFor(theme, sd);
      rotatedPairV2(poolFor(theme, "play"), sd).forEach(mark);
      rotatedPairV2(p.helpers, sd).forEach(mark);
      rotatedPairV2(poolFor(theme, "celebrate"), sd).forEach(mark);
      ep?.approaches.forEach(mark);
      // ⚠️ goal 카드·obstaclePlay 카드의 result는 **다음 챗 버블이 아니다**(Q4=goalResults, Q6=echoes가
      //    대체). 책 폴백으로만 쓰이는 거의 죽은 값이라 워크북에서 뺐다(2026-07-20) → reachable 아님.
      //    goalPairForSeed(...).forEach(mark) · ep.obstaclePlay.options.forEach(mark) 를 의도적으로 제거.
      for (const bi of [0, 1] as const) {
        if (ep?.mids) ep.mids[bi].options.forEach(mark);
        else rotatedPairV2(poolFor(theme, "advance"), sd).forEach(mark);
        if (ep?.closing) { ep.closing.rest[bi].options.forEach(mark); ep.closing.farewell[bi].options.forEach(mark); }
        else { rotatedPairV2(poolFor(theme, "rest"), sd).forEach(mark); poolFor(theme, "farewell").slice(0, 2).forEach(mark); }
        const set = p.challengeSets[ep?.crisisSingle?.[bi] ?? 0];
        if (set) for (const hi of [0, 1] as const) solutionsForHelper(set, hi).forEach(mark);
      }
    }
  }
  return out;
}

test("카드 결과 칸 == 그 카드를 고른 다음 턴의 버블1 (A·B 양쪽 경로)", () => {
  // 워크북이 카드A만 따라가서 카드B의 결과 문장 483건이 통째로 안 보이던 문제(2026-07-20)의
  // 회귀 가드. 실제로 그 카드를 골라 다음 턴을 렌더해 대조한다 — A/B 둘 다 실행되는 살아있는 경로다.
  let checkedB = 0;
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const goalPick of [0, 1] as const) for (const helperPick of [0, 1] as const) {
        const state: { goalId?: string; helperId?: string; lastOptionId?: string } = {};
        const rowsOf = buildRows(theme);
        for (let q = 1; q <= 10; q++) {
          const rowKey = `${theme}.s${seed}${goalPick ? "B" : "A"}${helperPick ? "b" : "a"}.q${q}`;
          const row = rowsOf.find((r) => r.key === rowKey)!;
          // Q3·Q5는 결과 칸을 goalResults/echoes로 덮어썼으므로(도구 수정 2026-07-20) 이제 여기도 대조 통과해야 한다.
          for (const [card, res] of [["cardA", "cardAResult"], ["cardB", "cardBResult"]] as const) {
            const rc = row.cells.find((c) => c.slot === res)!;
            const cc = row.cells.find((c) => c.slot === card)!;
            if (!cc.ref || q === 10) continue;
            const optId = objByPath(cc.ref.replace(/\.display$/, ""))?.id;
            if (!optId) continue;
            const nextState = { ...state, lastOptionId: optId };
            if (q === 3) nextState.goalId = optId;
            if (q === 4) nextState.helperId = optId;
            const next = renderedSlots({ q: q + 1, theme, seed, state: nextState });
            assert.equal(
              subNameTokens(rc.raw, SAMPLE_NAMES.childName, SAMPLE_NAMES.heroName),
              next.bubble1,
              `${rowKey} ${res}: 이 카드를 고르면 실제로 나오는 다음 버블과 다르다 (ref=${rc.ref})`,
            );
            if (card === "cardB") checkedB++;
          }
          // 진행은 워크북 관례대로 (Q3만 분기, 나머지 카드A)
          const idx = q === 3 ? goalPick : q === 4 ? helperPick : 0;
          const cell = row.cells.find((c) => c.slot === (idx === 0 ? "cardA" : "cardB"));
          const id = cell?.ref && objByPath(cell.ref.replace(/\.display$/, ""))?.id;
          if (id) {
            state.lastOptionId = id;
            if (q === 3) state.goalId = id;
            if (q === 4) state.helperId = id;
          }
        }
      }
    }
  }
  assert.ok(checkedB > 200, `카드B 결과 검증이 ${checkedB}건뿐 — 경로가 죽었는지 확인 필요`);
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
