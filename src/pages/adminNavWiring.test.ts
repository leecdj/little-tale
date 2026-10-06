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
  // 🔴 종전 정규식 `<KpiCard[^/]*onClick=`은 sub의 `${a}/${b}`에서 끊겨 재도입을 못 잡았다(검수 지적).
  //    그래서 «KpiCard가 버튼인가»를 정의부에서 직접 본다 — 누를 게 없는 칸이 눌러 보이면 안 된다.
  // 🔴 KpiCard **자신의 본문만** 자른다. 종전엔 `function Section(`까지 잘라서, 그 사이에 들어온
  //    `SectionIndex`(진짜 버튼이 맞다)의 onClick을 KpiCard의 것으로 오해해 빨개졌다.
  const defStart = codeOnly.indexOf("function KpiCard(");
  const def = codeOnly.slice(defStart, codeOnly.indexOf("function sectionId(", defStart));
  assert.ok(def.length > 50, "KpiCard 정의를 못 찾았다 — 리팩터 시 이 가드도 갱신");
  assert.ok(!/<button/.test(def), "KpiCard가 다시 <button>이 됐다 — 눌러 보이는데 아무 일도 안 일어난다");
  assert.ok(!/onClick/.test(def), "KpiCard에 onClick이 돌아왔다 — 이동은 탭이 한다");
});

test("🔴 [탭] 모든 절이 탭 하나에 속한다 — 탭 밖에 떠다니는 절이 없다", () => {
  const ids = [...codeOnly.matchAll(/\{tab === '([a-z]+)' && \(<>/g)].map((m) => m[1]);
  // 🔴 «블록이 몇 개냐»로 세지 않는다 — 합치면 줄고 쪼개면 는다. 계약은 **선언된 탭마다
  //    블록이 적어도 하나 있다**는 것이다(없으면 그 탭은 영영 빈 화면이다).
  for (const id of ['today', 'funnel', 'money']) {
    assert.ok(ids.includes(id), `'${id}' 탭에 절이 하나도 없다 — 열면 빈 화면이다`);
  }
  // 탭 하나에 블록이 여럿일 수 있다(파일 순서를 지키려고) — 그래도 선언된 넷 밖은 없어야 한다.
  const declared = [...SRC.matchAll(/\{ id: '([a-z]+)', label:/g)].map((m) => m[1]);
  // 🔴 넷이다 — 2026-10-07에 다섯(제품)에서 셋으로 줄였다(편집장: 「비슷한 건 합치고」).
  assert.deepEqual(declared, ['today', 'funnel', 'money', 'mkt']);
  for (const id of ids) {
    assert.ok(declared.includes(id), `TABS에 없는 탭 '${id}'을 쓴다 — 영영 안 보이는 절이 된다`);
  }
  const opens = (codeOnly.match(/&& \(<>/g) ?? []).length;
  const closes = (codeOnly.match(/<\/>\)\}/g) ?? []).length;
  assert.equal(opens, closes, "탭 블록의 여닫이 수가 다르다");
});

test("🔴 [조용한 손실] 탭 블록 **밖**에 떠 있는 절이 0개다", () => {
  /**
   * 종전 가드는 탭 id와 여닫이 수만 봐서, 절 하나를 통째로 지우거나 탭 밖으로 빼도 통과했다
   * (검수 지적 2026-10-07). 탭 밖에 있으면 **모든 탭에 뜬다** — 구조가 조용히 무너진다.
   * 그래서 본문을 탭 블록 기준으로 잘라, 밖에 남은 `<Section`을 센다.
   */
  const main = codeOnly.slice(codeOnly.indexOf("<main className="));
  let outside = 0, depth = 0;
  for (const line of main.split("\n")) {
    if (/&& \(<>/.test(line)) depth++;
    else if (/<\/>\)\}/.test(line)) depth = Math.max(0, depth - 1);
    else if (/<Section[\s>]/.test(line) && depth === 0) outside++;
  }
  assert.equal(outside, 0, `탭 밖에 뜬 절이 ${outside}개 — 모든 탭에 중복으로 뜬다`);
  /**
   * 🔴 개수가 아니라 **이름**으로 못박는다(2026-10-07). 종전 `>= 15`는 절을 합칠 때마다
   * 오탐이고, 정작 «어느 절이 사라졌나»는 말해 주지 못했다. 합쳐서 사라진 제목은
   * 아래 「합쳐진 절의 본문」이 따로 지킨다.
   */
  const titles = [...main.matchAll(/title="([^"]+)"/g)].map((m) => m[1]);
  const REQUIRED = [
    '에러·경보',
    '퍼널 — 사람이 지나가는 순서', '게임 진입 — 아이가 조작을 시작하나',
    '질문별 이탈 — 몇 번째에서 지치나', '테마별',
    '유입경로별', '일별 추세', '사용자 (정식 가입)',
    '돈이 남고 퍼지나', '해외 — 열 가치가 있나', '실험 — 무작위 배정 결과',
  ];
  const missing = REQUIRED.filter((t) => !titles.includes(t));
  assert.deepEqual(missing, [], `사라진 절: ${missing.join(' · ')}`);
});

test("🔴 [접힘 0] 눌러서 여는 칸이 없다 — 접힌 칸은 «안 본 칸»이 된다", () => {
  // 편집장 2026-10-07 「클릭해서 열리는 게 아니라 깔끔하게 열리게」.
  assert.ok(!/<details/.test(codeOnly), "아코디언이 돌아왔다 — 접힌 절은 안 본 절이 된다");
  assert.ok(!/<summary/.test(codeOnly), "summary가 돌아왔다 — Section은 늘 열려 있다");
  assert.match(codeOnly, /function Section\(\{[\s\S]{0,600}<section\s[\s\S]{0,120}id=\{sectionId\(title\)\}/,
    "Section이 <section>으로 렌더되지 않는다");
});

test("🔴 [합쳐진 절] 합치면서 본문이 사라지지 않았다", () => {
  /**
   * 아홉 절을 여섯으로 합쳤다(편집장: 「중복되는 건 빼고」). 합쳐진 쪽은 제목이 `title=`에서
   * 사라지므로 위 가드가 못 본다 — **본문이 살아 있는지**를 여기서 따로 센다.
   */
  const merged: [string, string][] = [
    ['시간대별', 'hourly.length === 0'],
    ['책 언어별', 'bookLangs.length === 0'],
    ['단위경제', 'unit?.signup_to_pay_hours'],
    ['A/B 실험', 'expRows.length > 0'],
  ];
  for (const [what, probe] of merged) {
    assert.ok(codeOnly.includes(probe), `${what} 본문이 사라졌다 — 「${probe}」가 없다`);
  }
  // 카드 안에 카드를 넣지 않는다 — 합친 쪽은 구분선 블록으로 내린다.
  const money = codeOnly.split("{tab === 'money' && (<>")[1]?.split('</>)}')[0] ?? '';
  assert.ok(money.length > 1000, 'money 탭 본문을 못 잘랐다 — 이 가드가 빈 검사가 됐다');
  assert.equal((money.match(/<Section[\s>]/g) ?? []).length, 6,
    '사업 탭 절이 여섯이 아니다 — 늘릴 거면 편집장의 「중요한 것만」을 먼저 확인하라');
});

test("🔴 [반폭] 2단 안의 KPI 격자는 4단이 아니다 — 숫자가 카드 밖으로 넘친다", () => {
  /**
   * `sm:grid-cols-4`는 **뷰포트** 기준인데, `lg:columns-2` 안의 카드는 **반폭**이다.
   * 1024~1279px에서 한 칸이 79px이 되어 「19,800원」이 카드 테두리를 뚫었다(검수 실측 2026-10-07).
   * 🔴 소스 가드는 레이아웃을 못 본다 — 그래서 **이 조합 자체**를 금지한다.
   *    실제 넘침 여부는 1024·1280·1440·390에서 `scrollWidth <= clientWidth`로 따로 실측한다.
   */
  const money = codeOnly.split("{tab === 'money' && (<>")[1]?.split('</>)}')[0] ?? '';
  assert.ok(money.length > 1000, 'money 탭 본문을 못 잘랐다 — 이 가드가 빈 검사가 됐다');
  const col = money.indexOf('lg:columns-2');
  assert.notEqual(col, -1, '2단 배치가 사라졌다 — 바꿨다면 이 가드도 같이 고쳐라');
  const inside = money.slice(col);
  assert.ok(!/sm:grid-cols-4/.test(inside), '반폭 카드 안에 4단 격자가 있다 — 1024px에서 숫자가 넘친다');
  assert.ok(!/sm:grid-cols-3/.test(inside), '반폭 카드 안에 3단 격자가 있다 — 같은 이유로 넘친다');
});

test("🔴 [이름] 절 제목이 heading이다 — 접힘을 없애며 summary가 쥐던 이름을 잃었다", () => {
  assert.match(codeOnly, /aria-labelledby=\{`\$\{sectionId\(title\)\}-h`\}/, 'section에 접근 가능한 이름이 없다');
  assert.match(codeOnly, /<h2 id=\{`\$\{sectionId\(title\)\}-h`\}/, '절 제목이 heading이 아니다');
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

test("🔴 [마케팅] 현황판도 탭 셋으로 갈린다 — 한 장 스크롤로 되돌아가지 않게", () => {
  const raw = readFileSync("src/components/admin/MarketingDashboardPanel.tsx", "utf8");
  // 🔴 주석을 뺀 **실행되는 코드**만 본다 — 이 파일의 머리말이 `allow-scripts`를 «넣지 말라»고
  //    이름으로 언급하므로, 날것으로 검사하면 근거 주석 때문에 가드가 늘 빨개진다.
  const panel = raw.replace(/\/\*[\s\S]*?\*\//g, "").split("\n")
    .filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.match(panel, /MKT_TABS\.map/, "마케팅 탭을 렌더하지 않는다");
  assert.match(panel, /sandbox=""/, "격리가 풀렸다");
  assert.ok(!/allow-scripts|allow-same-origin/.test(panel), "sandbox에 allow-*가 들어왔다");
  // 🔴 1.6MB 파싱은 useMemo 한 번. 탭마다 다시 하면 폰에서 눈에 띄게 끊긴다.
  assert.match(panel, /useMemo\(\(\) => \(dash \? splitDocument/, "탭을 누를 때마다 다시 파싱한다");
  const lib = readFileSync("src/lib/marketingSections.ts", "utf8");
  assert.match(lib, /isUsableSplit/, "빈 탭이 생겨도 그대로 내보낸다 — fail-open이 없다");
});
