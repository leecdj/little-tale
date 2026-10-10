import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * adminChartWiring.test.ts — 계기판의 **차트 색 계약**과 **열 보존**을 잠근다.
 *
 * ## 왜 (2026-10-07)
 * 편집장: 「차트랑 시각적인 요소를 많이 넣어. 데이터도 눈에 바로 보이게」.
 * 그래서 색을 계산했는데(`--chart-1..4`), 브랜드 파스텔로 되돌아가는 건 **조용하다** —
 * 화면은 예쁘게 뜨고 테스트도 안 깨진다. 안 갈리는 건 색맹인 사람뿐이 아니다:
 * `--accent`↔`--secondary`는 **정상 시력에서도 ΔE 8.5**(하한 15)라 누구에게나 같아 보인다.
 *
 * 표를 막대로 바꿀 때 더 조용한 사고가 하나 더 있다: **열이 사라진다.**
 * 실제로 미리보기·비중·판정 색이 한 번 유실됐다(reviewer 2026-10-07). 눈으로는
 * "깔끔해졌다"로 보이므로 그 유실은 테스트만 잡을 수 있다.
 *
 * 🔴 이 검사는 「이 문자열이 있는가」이고 그것이 **곧 목표**다 — 프록시가 아니라 계약이다.
 *    값의 근거는 `dataviz` 검증기이고, 절차는 `.claude/skills/dashboard/SKILL.md`에 있다.
 *    막대 **폭**의 동작(0건=0%)은 소스 문자열이 아니라 `src/lib/rankBars.test.ts`가 실행해 본다.
 */
const SRC = readFileSync("src/pages/AdminDashboard.tsx", "utf8");
const CSS = readFileSync("src/index.css", "utf8");
const code = SRC.split("\n").filter((l) => !l.trim().startsWith("*") && !l.trim().startsWith("//")).join("\n");

/** 소스 구간을 자른다. 앵커가 하나라도 없으면 **실패** — 개명되면 가드가 파일 전체를 보게 되는 사고를 막는다. */
function slice(from: string, to: string): string {
  const i = code.indexOf(from);
  assert.notEqual(i, -1, `앵커가 없다: ${from} — 개명했다면 이 가드도 같이 고쳐라`);
  const j = code.indexOf(to, i + from.length);
  assert.notEqual(j, -1, `닫는 앵커가 없다: ${to} — 개명했다면 이 가드도 같이 고쳐라`);
  return code.slice(i, j);
}

/**
 * `style={{ … }}` 객체를 **중괄호 짝을 세어** 꺼낸다.
 *
 * 🔴 왜 정규식이 아닌가: `/style=\{\{([^}]*)\}\}/`는 객체 안에 `${…}`가 하나라도 있으면
 *    영영 매칭되지 않는다. 그 가드는 「통과」가 아니라 **빈 검사**였다(2026-10-07 변이 테스트에서
 *    글자에 시리즈 색을 넣어도 안 깨졌다). 그래서 손으로 센다.
 */
function styleObjects(body: string): string[] {
  const out: string[] = [];
  const marker = "style={{";
  let at = body.indexOf(marker);
  while (at !== -1) {
    let depth = 2;  // `{{` 둘을 이미 열었다
    let k = at + marker.length;
    for (; k < body.length && depth > 0; k++) {
      if (body[k] === "{") depth++;
      else if (body[k] === "}") depth--;
    }
    out.push(body.slice(at + marker.length, k - 2));
    at = body.indexOf(marker, k);
  }
  return out;
}

test("🔴 차트 색은 전부 METRIC_COLOR를 거친다 — 섹션마다 손으로 고르면 「방문」이 색을 잃는다", () => {
  // 1) 색 토큰 리터럴(`'chart-N'`)은 METRIC_COLOR 정의 **한 곳**에만 있다.
  const map = slice("const METRIC_COLOR = {", "} as const;");
  const outside = code.replace(map, "");
  const stray = outside.match(/['"`]chart-[0-9]/g) ?? [];
  assert.deepEqual(stray, [], `METRIC_COLOR 밖에서 색을 직접 골랐다: ${stray.join(", ")}`);

  // 2) `var(--X)`의 X는 **UI 토큰이거나 METRIC_COLOR 템플릿**뿐이다. 브랜드 파스텔은 0건.
  const allowed = new Set(["border", "card", "muted-foreground", "foreground", "muted", "background"]);
  const bad: string[] = [];
  for (const m of code.matchAll(/var\(--([^)]+)\)/g)) {
    const name = m[1];
    if (name.startsWith("${")) continue;  // `--${color}` / `--${METRIC_COLOR.x}` = 경유한 것
    if (!allowed.has(name)) bad.push(name);
  }
  assert.deepEqual(bad, [], `차트가 안 거친 색 토큰을 쓴다: ${bad.join(", ")}`);
});

test("🔴 지표→색 매핑이 고정이다 — 같은 뜻은 같은 색", () => {
  const map = slice("const METRIC_COLOR = {", "} as const;");
  const want: Record<string, string> = {
    payment: "chart-1", visit: "chart-2", book: "chart-3", step: "chart-4",
  };
  for (const [metric, token] of Object.entries(want)) {
    assert.match(map, new RegExp(`${metric}:\\s*'${token}'`), `${metric}이 ${token}이 아니다`);
  }
  // 두 지표가 같은 색을 쓰면 그 차트에서 둘은 같은 것이 된다.
  const used = [...map.matchAll(/'(chart-[0-9])'/g)].map((m) => m[1]);
  assert.equal(new Set(used).size, used.length, `색이 겹친다: ${used.join(", ")}`);

  // 방문·결제가 섞인 차트(시간대별)와 일별 추세는 이 매핑을 그대로 쓴다.
  assert.match(code, /name="방문" fill=\{`hsl\(var\(--\$\{METRIC_COLOR\.visit\}\)\)`\}/);
  assert.match(code, /name="결제" fill=\{`hsl\(var\(--\$\{METRIC_COLOR\.payment\}\)\)`\}/);
  assert.match(code, /label: '방문', color: METRIC_COLOR\.visit/);
  assert.match(code, /label: '책 화면 열림', color: METRIC_COLOR\.step/);
  assert.match(code, /label: '결제', color: METRIC_COLOR\.payment/);
});

test("🔴 네 토큰이 계산된 값 그대로다 — 눈으로 고쳐 쓰지 않는다", () => {
  const want: Record<string, string> = {
    '--chart-1': '14 78% 48%', '--chart-2': '205 82% 42%',
    '--chart-3': '158 62% 30%', '--chart-4': '42 85% 40%',
  };
  for (const [k, v] of Object.entries(want)) {
    assert.ok(CSS.includes(`${k}: ${v};`), `${k}가 ${v}가 아니다 — 바꾸려면 dataviz 검증기를 돌려라`);
  }
  // 🔴 다섯째를 만들지 않는다. 라일락은 스카이와 색각 ΔE 0.6으로 붙는다.
  assert.ok(!CSS.includes('--chart-5'), '다섯째 차트 색이 생겼다 — 「기타」로 접거나 차트를 쪼갠다');
});

test("🔴 항목 비교는 표가 아니라 가로 막대다 — 숫자를 읽어서 비교하게 두지 않는다", () => {
  // 표가 맞는 자리는 둘뿐: 로그인 방식(3줄 분포)·실험(군별 수치 대조).
  const tables = (code.match(/<table/g) ?? []).length;
  assert.ok(tables <= 2, `표가 ${tables}개 — 유입경로·시장·책 언어·화풍은 RankBars로 간다`);
  assert.match(code, /function RankBars\(/, "가로 막대 컴포넌트가 사라졌다");
  // [2026-10-09 정합 감사] 유입경로는 막대가 아니라 «광고별 단계 줄»(`SourceLine`)로 갔다 — 비교 대상이 꼬리표끼리가
  //   아니라 한 꼬리표 안의 단계 사슬이라서다. 그래도 표(<table>)는 아니다(폰 가로 스크롤 0).
  for (const k of ['sourceGroups.map', 'markets.map', 'bookLangs.map', 'artStyles.map']) {
    assert.ok(code.includes(k), `${k}가 없다 — 리팩터 시 이 가드도 갱신`);
  }
});

test("🔴 표를 막대로 바꿀 때 열이 사라지지 않았다 — 책 열림·비중·판정 색", () => {
  // 유입경로·시장: 방문/미리보기/결제/결제율 네 숫자가 전부 남아야 한다.
  // 유입경로·시장 둘 다 같은 세 열이다 — 분모 구분은 안내문이 진다(아래 전용 테스트).
  assert.equal((code.match(/columns=\{\['책 열림', '결제', '산 비율'\]\}/g) ?? []).length, 1,
    "시장에서 「책 열림」 열이 사라졌다");
  // 🔴 머리글만 보고 끝내지 않는다 — `cells`가 머리글보다 짧으면 RankBars가 `—`로 조용히 채운다.
  // [2026-10-09] 유입경로 줄은 방문·머묾·시작·결제창·결제 다섯 칸을 다 그린다.
  // [2026-10-10 지시서 1-4] «결제벽» → «결제창»: 이제 두 길 합(1분 결제창 + 15분 챗 결제벽).
  for (const cell of ["cell('visits', '방문')", "cell('engaged', '머묾')", "cell('start', '시작')", "cell('paywall', '결제창')", "cell('paid', '결제')"]) {
    assert.ok(code.includes(cell), `광고별 줄의 칸이 안 그려진다: ${cell}`);
  }
  for (const cell of ["String(m.previews)", "String(m.payments)", "pct(m.conversion)"]) {
    assert.ok(code.includes(cell), `시장별 셀이 안 그려진다: ${cell}`);
  }

  // 책 언어: 비중 + 수요 판정 색(10% 선). 색이 사라지면 `bookLangDemand`가 죽은 import가 된다.
  assert.match(code, /VERDICT_CLASS\[bookLangDemand\(b\.share\)\]/, "책 언어 비중의 판정 색이 사라졌다");

  // 화풍: 권수·비중·결제가 열로 남고, 막대는 **결제율**이다(권수는 무작위 배정이라 균등).
  assert.match(code, /columns=\{\['권수', '비중', '결제'\]\}/, "화풍에서 권수·비중 열이 사라졌다");
  assert.match(code, /barHead="결제율"/, "화풍 막대가 결정 지표(결제율)가 아니다");

  // 막대가 머리글이 말하는 바로 그 값인지 — 머리글만 맞고 값이 다르면 차트가 거짓말한다.
  for (const [head, expr] of [
    ['방문(시장)', 'value: m.visits'],
    ['권수(책 언어)', 'value: b.books'], ['결제율(화풍)', 'value: a.conversion ?? 0'],
  ] as const) {
    assert.ok(code.includes(expr), `${head} 막대가 다른 값을 그린다 — 「${expr}」가 없다`);
  }
  for (const cell of ["String(a.books)", "pct(a.share)", "String(a.paid)"]) {
    assert.ok(code.includes(cell), `화풍 셀이 안 그려진다: ${cell}`);
  }
  // 머리글 개수 = 셀 개수. 타입이 못 막는 자리라 여기서 센다.
  const pairs: [string, number][] = [
    ["columns={['책 열림', '결제', '산 비율']}", 3],
    ["columns={['비중']}", 1],
    ["columns={['권수', '비중', '결제']}", 3],
  ];
  for (const [decl, n] of pairs) {
    const i = code.indexOf(decl);
    assert.notEqual(i, -1, `열 선언이 없다: ${decl}`);
    const j = code.indexOf("cells: [", i);
    assert.notEqual(j, -1, `${decl} 뒤에 cells가 없다`);
    const k = code.indexOf("]", code.indexOf("}", code.lastIndexOf("{ text:", code.indexOf("}))", j))));
    const cells = (code.slice(j, k).match(/\{ text:/g) ?? []).length;
    assert.equal(cells, n, `${decl}는 셀 ${n}개여야 하는데 ${cells}개다 — 모자라면 화면에 「—」가 뜬다`);
  }
  // 얇은 표본에 판정 색을 칠하지 않는 안전장치.
  assert.match(code, /artStyleReadiness\(artStyles\) === 'readable'/, "얇은 표본에도 결제율 색을 칠한다");
  assert.match(code, /VERDICT_CLASS\[conversionVerdict\(a\.conversion\)\]/, "화풍 결제율 판정 색이 사라졌다");
});

test("🔴 「산 비율」마다 분모를 말하는 문구가 곁에 있다 — 없으면 같은 이름이 거짓이 된다", () => {
  /**
   * 유입경로는 `landing_view`가 분모이고 시장은 `preview_reached`가 분모다(SQL 실측).
   * 둘을 같은 말로 부르면 둘 중 하나는 반드시 틀린 말이 된다(검수 2026-10-07).
   */
  // 🔴 열 머리글은 48px라 긴 이름이 잘린다(브라우저 실측 2026-10-07). 그래서 분모는
  //    **전폭인 안내문**이 말하고 열 이름은 짧게 둔다. 안내문이 사라지면 여기서 걸린다.
  assert.ok(code.includes('방문→시작 {rate'),
    '광고별 줄이 제 비율의 분모(방문)를 말하지 않는다');
  assert.ok(code.includes('시장별 (방문자) — 책 화면이 열린 100명 중 결제까지 간 비율'),
    '시장 소제목이 제 분모를 말하지 않는다 — 그 열의 분모는 책 화면 열림이다');
  // 🔴 맨 윗줄은 **분모가 다르다**(`story_start_clicked`). 종전엔 시장 소제목과 같은 문자열을
  //    단정해 맨 윗줄 라벨을 지워도 통과하는 빈 검사였다(검수 2026-10-07).
  assert.ok(code.includes('만들기 누른 100명 중 몇 명이 사나'),
    '「오늘」 맨 윗줄이 제 분모를 말하지 않는다 — 그 분모는 story_start_clicked다');
  assert.match(code, /story_start_clicked[\s\S]{0,200}payment_confirmed[\s\S]{0,200}paid \/ started/,
    '맨 윗줄이 「만들기 누름」을 분모로 쓰지 않는다');
  assert.ok(!code.includes("'결제율'"), '분모를 말하지 않는 「결제율」이 돌아왔다');
});

test("🔴 막대가 무슨 값인지 글자로 말한다 — 길이만 보고 추측하게 두지 않는다", () => {
  const body = slice("function RankBars(", "function Section(");
  assert.match(body, /\{barHead\}/, "막대 머리글이 안 그려진다");
  assert.match(body, /\{labelHead\}/, "항목 열 머리글이 안 그려진다");
  assert.match(body, /columns\.map/, "보존 열이 안 그려진다");
  // 호출부 네 곳 전부 머리글을 준다(타입이 필수로 강제하지만, 빈 문자열 우회를 막는다).
  const heads = [...code.matchAll(/barHead="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(heads.length, 3, `barHead가 ${heads.length}개 — 시장·책 언어·화풍 세 섹션 전부 필요하다`);
  assert.deepEqual(heads.filter((h) => h.trim() === ""), [], "빈 머리글이 있다");
});

test("값은 막대 **밖**에 글자 토큰으로 — 막대 색 위에 숫자를 얹지 않는다", () => {
  const body = slice("function RankBars(", "function Section(");
  assert.match(body, /text-foreground/, "값이 글자 토큰을 안 입는다");
  // inline style에 `color:`가 있으면 글자가 시리즈 색을 입은 것이다(dataviz 비협상 조항).
  const styles = styleObjects(body);
  assert.ok(styles.length >= 1, "style={{…}}를 하나도 못 찾았다 — 이 가드가 빈 검사가 됐다");
  for (const st of styles) {
    assert.ok(!/\bcolor:/.test(st), `글자에 시리즈 색을 썼다: ${st.trim()}`);
  }
  // 시리즈 색이 쓰이는 자리는 막대 배경 한 곳뿐.
  const bg = [...body.matchAll(/background:\s*`hsl\(var\(--\$\{([^}]+)\}\)\)`/g)].map((m) => m[1]);
  assert.deepEqual(bg, ["color"], "막대 배경이 color prop을 안 쓴다");
});

test("🔴 0건에 막대 조각을 그리지 않는다 — 폭 계산은 검증된 순수 함수로", () => {
  const body = slice("function RankBars(", "function Section(");
  assert.match(body, /rankBarWidth\(r\.value, top\)/, "폭을 직접 계산한다 — rankBars.ts를 거쳐라");
  assert.ok(!/Math\.max\(\s*2\s*,/.test(body), "0건에도 2% 막대를 그린다(없는 것을 있는 것으로 보이게 한다)");
  assert.match(body, /rankBarTop\(/, "기준값을 직접 계산한다 — 0 나눗셈 가드가 거기 있다");
  assert.match(body, /rankBarSort\(rows\)/, "정렬을 직접 한다 — rankBars.ts를 거쳐라(오름차순 뒤집힘은 화면으로 안 보인다)");
  assert.ok(!/\.sort\(/.test(body), "RankBars 안에서 정렬한다 — 실행 검증이 안 되는 자리다");
});
