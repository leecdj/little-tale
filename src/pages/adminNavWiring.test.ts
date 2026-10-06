import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * adminNavWiring.test.ts — 계기판의 **동선 계약**을 잠근다.
 *
 * ## 왜 (2026-10-06~07 · 편집장 실사용 두 번)
 *   ① 「유입경로 창 자체가 없어」 — 숫자 칸 넷이 «눌러야 아래가 바뀌는 숨은 토글»이었고,
 *      바뀐 절은 접힌 채로 나왔다. 버튼은 정상 동작하는데 화면상 증상이 0이었다.
 *   ② 「너무 한 페이지에 많은 걸 보여주려고 하지 말고 진짜 직관적인 대시보드처럼」 —
 *      절 14개가 한 줄로 쌓여 있었다.
 *
 * 둘 다 **에러도 안 나고 기존 테스트도 안 깨진다.** 그래서 「이 구조가 코드에 있는가」로
 * 잠근다 — 프록시가 아니라 계약이다.
 */
const SRC = readFileSync("src/pages/AdminDashboard.tsx", "utf8");
const codeOnly = SRC.split("\n").filter((l) => !l.trim().startsWith("*") && !l.trim().startsWith("//")).join("\n");

test("🔴 [숨은 토글 0] 숫자 카드가 화면을 바꾸지 않는다 — 이동은 탭으로만", () => {
  assert.ok(!/const \[focus, setFocus\]/.test(codeOnly), "focus 상태가 되살아났다 — 숨은 토글의 뿌리다");
  assert.ok(!/pickFocus\(/.test(codeOnly), "pickFocus가 되살아났다");
  const cards = codeOnly.match(/<KpiCard[^/]*onClick=/g) ?? [];
  assert.deepEqual(cards, [], "KpiCard에 onClick이 붙었다 — 누르면 뭔가 바뀌는데 그걸 말해 주는 표시가 없다");
});

test("🔴 [탭] 모든 절이 탭 하나에 속한다 — 탭 밖에 떠다니는 절이 없다", () => {
  const ids = [...codeOnly.matchAll(/\{tab === '([a-z]+)' && \(<>/g)].map((m) => m[1]);
  assert.ok(ids.length >= 6, `탭 블록이 ${ids.length}개뿐이다 — 재구성 시 이 가드도 갱신`);
  const declared = [...SRC.matchAll(/\{ id: '([a-z]+)', label:/g)].map((m) => m[1]);
  assert.deepEqual(declared, ['today', 'funnel', 'source', 'growth', 'money', 'mkt']);
  for (const id of ids) {
    assert.ok(declared.includes(id), `TABS에 없는 탭 '${id}'을 쓴다 — 영영 안 보이는 절이 된다`);
  }
  // 열고 닫는 수가 같아야 한다(한쪽이 모자라면 빌드가 깨지지만, 수를 세어 두면 의도가 남는다).
  const opens = (codeOnly.match(/&& \(<>/g) ?? []).length;
  const closes = (codeOnly.match(/<\/>\)\}/g) ?? []).length;
  assert.equal(opens, closes, "탭 블록의 여닫이 수가 다르다");
});

test("🔴 [첫 화면] 「오늘」이 기본이고, 거기 쌓인 카드가 적다", () => {
  assert.match(codeOnly, /useState<TabId>\('today'\)/, "기본 탭이 today가 아니다");
  const today = codeOnly.split("{tab === 'today' && (<>")[1]?.split("</>)}")[0] ?? "";
  const cards = (today.match(/<KpiCard/g) ?? []).length;
  assert.ok(cards > 0 && cards <= 4, `「오늘」 탭의 숫자 카드가 ${cards}개 — 넷을 넘기면 첫 화면이 아니다`);
});

test("🔴 [따라감] 탭을 바꾸면 맨 위로 올린다 — 긴 탭에서 짧은 탭으로 가면 빈 화면처럼 보인다", () => {
  assert.match(codeOnly, /tabTouched\.current = true;\s*\n?\s*setTab\(next\)/);
  assert.match(codeOnly, /window\.scrollTo\(\{ top: 0/);
  assert.match(codeOnly, /if \(!tabTouched\.current\) return;/, "첫 렌더에도 스크롤이 튄다");
});

test("차례에 든 단계는 전부 사람 말 이름을 갖는다 — 없으면 기계이름이 화면에 뜬다", () => {
  const chain = readFileSync("src/lib/funnelChain.ts", "utf8");
  const block = chain.split("FUNNEL_CHAIN: readonly string[] = [")[1].split("];")[0];
  const stages = [...block.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
  assert.ok(stages.length >= 6, `차례에서 ${stages.length}개만 읽혔다 — 가드 갱신 필요`);
  const labels = readFileSync("src/lib/adminDashboard.ts", "utf8");
  const missing = stages.filter((st) => !labels.includes(`${st}:`));
  assert.deepEqual(missing, [], `라벨 없는 단계: ${missing.join(", ")}`);
});

test("🔴 [정직] 퍼널 막대가 DB rank가 아니라 FUNNEL_CHAIN을 쓴다", () => {
  assert.match(codeOnly, /funnelChainRows\(rows\)/, "퍼널 막대가 차례를 직접 매긴다");
  assert.ok(
    !/rows\.filter\(\(r\) => r\.rank < 99\)/.test(codeOnly),
    "rank 99 필터가 되살아났다 — 챗 10문항이 통째로 사라지고 샛길이 단계로 들어온다",
  );
  assert.match(codeOnly, /funnelSideRows\(rows\)/, "샛길을 따로 안 보여준다");
});
