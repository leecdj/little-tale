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
  for (const id of ['ads', 'journey', 'product', 'tests', 'money', 'today', 'dict']) {
    assert.ok(ids.includes(id), `'${id}' 탭에 절이 하나도 없다 — 열면 빈 화면이다`);
  }
  // 탭 하나에 블록이 여럿일 수 있다(파일 순서를 지키려고) — 그래도 선언된 넷 밖은 없어야 한다.
  const declared = [...SRC.matchAll(/\{ id: '([a-z]+)', label:/g)].map((m) => m[1]);
  // 🔴 [2026-10-11 편집장 «토스·세일즈포스 수준 개편»] 맨 앞에 한눈에·손님 여정·광고를 더했다(그 전: 2026-10-07에 셋으로 줄인 넷).
  // 🔴 [2026-10-13 편집장 «어드민이 보기 어렵다 — 날짜 대신 테스트로»] 광고 테스트(지금 테스트·테스트 비교) + 운영. «광고 성과» 탭은 «지금 테스트»가 됐다.
  // 🔴 [2026-10-13 편집장 «데이터 다 지우고 지금부터 — 필요 없는 건 빼고 중복 섹션 없애기»] 성과 넷 + 운영 셋.
  // 🔴 [2026-10-22 계기판 회신 B] «두 테스트» 탭을 성과 묶음에 더했다(제품 반응 다음).
  assert.deepEqual(declared, ['ads', 'journey', 'product', 'tests', 'money', 'today', 'mkt', 'dict']);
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
  /**
    * 🔴 2026-10-07 전문용어를 걷어냈다(편집장: 「더 직관적이고 쉽게」). 제목을 또 바꾸면
    * 여기도 같이 고쳐야 한다 — 그게 이 가드의 값이다. 「퍼널·이탈·전환율·LTV」는 돌아오지 않는다.
    */
  /* [2026-10-11 «핵심만»] 단계 상세·매출·수익은 패널 하나씩이 됐다(겹치던 «손님이 지나가는 순서»→고객 여정, «광고별로 어디서 새나»→광고 성과,
     시간대·해외·그림체 실험·날마다 추이는 뺐다 — 추이는 «개요»). 이 이름들이 사라지면 그 탭이 빈다. */
  const REQUIRED = [
    '문제·경보',
    '광고', '손님 흐름 — 랜딩부터 결제까지', '제품 반응 — 15분 챗 · 게임 · 테마', '돈 — 결제 · 매출 · 다시 사나 · 입소문', '지표 사전',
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

test("🔴 [핵심만] 단계 상세·매출·수익은 패널 하나씩 — 겹치는 절을 되살리지 않는다", () => {
  /* 편집장 2026-10-11 «너무 복잡하고 지저분 — 핵심만». 한 숫자의 원본은 한 탭(`metricDefs` home)이다. */
  for (const [tab, panel] of [["journey", "<FunnelDetailPanel"], ["product", "<FunnelDetailPanel"], ["money", "<RevenuePanel"]] as const) {
    const block = codeOnly.split(`{tab === '${tab}' && (<>`)[1]?.split('</>)}')[0] ?? '';
    assert.ok(block.includes(panel), `${tab} 탭이 ${panel}을 안 그린다`);
    assert.equal((block.match(/<Section[\s>]/g) ?? []).length, 1, `${tab} 탭에 절이 하나가 아니다 — 겹치는 절이 돌아왔나`);
  }
  const OPS = readFileSync("src/components/admin/OpsPanels.tsx", "utf8");
  for (const t of ["몇 번째 질문까지 남나", "챗 속 게임", "어떤 이야기(테마)가 팔리나", "① 구매자", "② 입소문", "③ 가입"]) {
    assert.ok(OPS.includes(t), `핵심 칸이 사라졌다: ${t}`);
  }
});

test("🔴 [반폭] 매출·수익 칸은 3단을 넘지 않는다 — 금액이 카드 밖으로 넘친다", () => {
  /* [2026-10-11 «핵심만»] 사업 탭의 2단 배치를 걷고 «매출·수익» 패널 하나로 바꿨다. 넘침 가드는 그 패널의 격자로 옮긴다:
     «19,800원» 같은 금액 칸은 3단까지(1024px에서 4단이면 카드를 뚫었다 — 검수 실측 2026-10-07). */
  const OPS = readFileSync("src/components/admin/OpsPanels.tsx", "utf8");
  const rev = OPS.slice(OPS.indexOf("export function RevenuePanel"));
  assert.ok(rev.length > 500, "RevenuePanel을 못 잘랐다 — 이 가드가 빈 검사가 됐다");
  assert.ok(!/grid-cols-4/.test(rev), "매출·수익에 4단 격자가 있다 — 금액이 넘친다");
});

test("🔴 [이름] 절 제목이 heading이다 — 접힘을 없애며 summary가 쥐던 이름을 잃었다", () => {
  assert.match(codeOnly, /aria-labelledby=\{`\$\{sectionId\(title\)\}-h`\}/, 'section에 접근 가능한 이름이 없다');
  assert.match(codeOnly, /<h2 id=\{`\$\{sectionId\(title\)\}-h`\}/, '절 제목이 heading이 아니다');
});

/** 화면에 뜨면 안 되는 낱말. 주석에는 써도 된다 — 그 말이 정확한 자리가 있다. */
const BANNED = ['퍼널', '전환율', '이탈', '생사선', 'LTV', '폴백', '귀속',
                '객단가', '단위경제', '분모', '분자', '커버리지',
                /* 🔴 계기판에서는 「미리보기」라고 부르지 않는다 — ADR-0049로 「무료 미리보기
                   3장」이 폐지돼(2026-09-05 라이브) 그 말이 가리키던 것이 더는 없다.
                   제품의 다른 화면(책장 카드·챗 탭)에는 아직 그 낱말이 남아 있다. */
                '미리보기'];

test("🔴 [말투] 화면 문구에 전문용어가 없다 — 편집장이 읽는 말로만 쓴다", () => {
  /**
   * 편집장 2026-10-07: 「"살아남는가 · 전환율 / 생사선 4.66%" 이런 거 좀 더 쉽게.
   * 전체적으로 admin 페이지 더 직관적이고 쉽게 표현해라.」
   *
   * 🔴 왜 가드가 필요한가: 전문용어는 **쓰는 사람에게 편해서** 돌아온다. 「전환율」이
   *    「100명 오면 몇 명이 사나」보다 짧기 때문이다. 짧은 쪽이 이기지 않게 막는다.
   * 주석에는 써도 된다(그 말이 정확한 자리가 있다) — **화면에 뜨는 문구**만 본다.
   */
  const noComments = SRC
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')   // JSX 주석 블록
    .replace(/\/\*[\s\S]*?\*\//g, '')          // 일반 블록 주석
    .split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  const found = BANNED.filter((w) => noComments.includes(w));
  assert.deepEqual(found, [], `화면 문구에 전문용어가 돌아왔다: ${found.join(' · ')}`);
  // 주석까지 지워 버리면 이 가드가 빈 검사가 된다 — 본문이 남아 있는지 확인한다.
  assert.ok(noComments.length > 20000, '주석을 지우고 나니 본문이 거의 없다 — 가드가 망가졌다');
});

test("🔴 [말투] 화면에 뜨는 문구는 lib에도 있다 — 거기까지 본다", () => {
  /**
   * 🔴 계기판 파일만 보면 샌다(검수 2026-10-07): `experiments.ts`의 판정 사유와
   * `adminDashboard.ts`의 단계 이름(`STAGE_LABEL`)은 **그대로 화면에 뜬다.**
   * 그래서 두 파일의 **한글이 든 문자열 리터럴**만 뽑아 같은 낱말로 검사한다
   * (코드 식별자·주석은 보지 않는다).
   */
  for (const f of ['src/lib/experiments.ts', 'src/lib/adminDashboard.ts']) {
    const raw = readFileSync(f, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    const literals = [...raw.matchAll(/'([^'\\\n]*[가-힣][^'\\\n]*)'|"([^"\\\n]*[가-힣][^"\\\n]*)"|`([^`\\\n]*[가-힣][^`\\\n]*)`/g)]
      .map((m) => m[1] ?? m[2] ?? m[3]);
    assert.ok(literals.length >= 5, `${f}에서 한글 문구를 ${literals.length}개만 찾았다 — 이 가드가 빈 검사가 됐다`);
    const bad = literals.filter((t) => BANNED.some((w) => t.includes(w)));
    assert.deepEqual(bad, [], `${f}의 화면 문구에 전문용어가 있다: ${bad.join(' · ')}`);
  }
});

test("🔴 [숫자] 손익분기 문장은 상수에서 나온다 — 손으로 쓴 반올림이 판정과 어긋났다", () => {
  /**
   * 4.66을 「5%」로 반올림해 적었더니 4.66~4.99% 구간에서 **판정 색은 「괜찮음」인데
   * 문장은 「낮다」**가 되어 화면이 자기모순이었다(검수 2026-10-07).
   */
  assert.ok(!/\b[0-9.]+%보다 낮으면 팔수록/.test(codeOnly),
    '손익분기를 단정하는 문장이 돌아왔다 — PRODUCT.md가 그 값을 「낡았다」고 폐기했다');
  // 🔴 맨 윗줄에 **색을 칠하지 않는다.** 판정선이 폐기된 값이고 분모까지 바뀌어서,
  //    그 색은 근거 없는 빨강이 된다(근거 없는 초록과 대칭인 거짓 — 검수 2026-10-07).
  assert.ok(!/conversionVerdict\(conversion\)/.test(codeOnly),
    '맨 윗줄이 폐기된 판정선으로 색을 칠한다 — 다시 잰 뒤에 되돌려라');
});

test("🔴 [첫 화면] «광고»가 기본이고, «일일 점검»엔 숫자 카드가 없다(겹침 0)", () => {
  /* [2026-10-13] 첫 화면 = «광고»(지금 광고만). 결제·매출은 «돈»이 원본 — 일일 점검의 숫자 카드는 겹쳐 뺐다. */
  assert.match(codeOnly, /useState<TabId>\('ads'\)/, "기본 탭이 ads가 아니다");
  assert.match(codeOnly.split("{tab === 'ads' && (<>")[1]?.split("</>)}")[0] ?? "", /<TestPanel/, "«광고»에 광고 판이 없다");
  assert.match(codeOnly.split("{tab === 'money' && (<>")[1]?.split("</>)}")[0] ?? "", /<OverviewPanel/, "«돈»에 결제·매출 판이 없다");
  const today = codeOnly.split("{tab === 'today' && (<>").slice(1).map((b) => b.split("</>)}")[0]).join("");
  assert.equal((today.match(/<KpiCard/g) ?? []).length, 0, "«일일 점검»에 숫자 카드가 돌아왔다 — «돈»·«광고»와 겹친다");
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

test("🔴 [정직] 단계 막대의 차례는 DB rank가 아니라 화면이 정한 순서다", () => {
  /* [2026-10-11] 종전 FunnelBars(FUNNEL_CHAIN)는 «고객 여정» 흐름도로 갔다 — 차례는 journeyModel의 고정 목록(SHARED_STEPS 등)이 쥔다. */
  const JF = readFileSync("src/components/admin/JourneyFlow.tsx", "utf8");
  assert.match(JF, /stepsOf\(c, SHARED_STEPS\)/, "흐름도가 차례를 고정 목록에서 안 가져온다");
  assert.ok(!/\.rank\b/.test(JF), "흐름도가 DB rank로 줄을 세운다 — 챗 10문항·샛길이 섞이던 사고");
  assert.ok(!/rows\.filter\(\(r\) => r\.rank < 99\)/.test(codeOnly), "rank 99 필터가 되살아났다");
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

test("🔴 [중복 0] 패널의 숫자 카드는 그 지표의 «원본 탭»에서만 그린다 — 같은 숫자가 두 탭에 뜨지 않게", () => {
  /* 편집장 2026-10-11 «데이터도 중복되지 않게». 원본 탭은 지표 사전(metricDefs `home`)이 정한다. */
  const DEFS = readFileSync("src/lib/metricDefs.ts", "utf8");
  const homeOf = (id: string) => DEFS.match(new RegExp(`\\n  ${id}: \\{[\\s\\S]*?home: "([^"]+)"`))?.[1];
  const files: [string, string, RegExp][] = [
    ["src/components/admin/OverviewPanel.tsx", "한눈에", /<Tile id="([a-zA-Z]+)"/g],
    ["src/components/admin/OpsPanels.tsx", "", /<Stat id="([a-zA-Z]+)"/g],
  ];
  for (const [file, fixedHome, re] of files) {
    const src = readFileSync(file, "utf8");
    const ops = file.endsWith("OpsPanels.tsx");
    const funnelPart = ops ? src.slice(src.indexOf("export function FunnelDetailPanel"), src.indexOf("export function RevenuePanel")) : "";
    for (const m of src.matchAll(re)) {
      const id = m[1];
      const home = fixedHome || (funnelPart.includes(m[0]) && src.indexOf(m[0]) < src.indexOf("export function RevenuePanel") ? "단계 상세" : "매출·수익");
      assert.equal(homeOf(id), home, `${file}의 «${id}» 카드 — 원본 탭이 «${homeOf(id)}»인데 «${home}»에 그린다(중복)`);
    }
  }
});
