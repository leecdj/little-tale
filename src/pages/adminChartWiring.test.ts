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

  // [2026-10-11] 시간대·일별 차트는 «개요» 패널로 옮겼다 — 같은 뜻은 같은 색(방문=chart-2 · 결제=chart-1)을 그 패널이 지킨다.
  const OV = readFileSync("src/components/admin/OverviewPanel.tsx", "utf8");
  assert.match(OV, /label="방문" color="hsl\(var\(--chart-2\)\)"/);
  assert.match(OV, /label="결제" color="hsl\(var\(--chart-1\)\)"/);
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



test("🔴 「산 비율」마다 분모를 말하는 문구가 곁에 있다 — 없으면 같은 이름이 거짓이 된다", () => {
  /* [2026-10-13] «일일 점검» 맨 윗줄은 «돈» 탭과 겹쳐 뺐다. 남은 비율은 지표 사전이 분모를 말한다(«방문 → 결제» = 결제 ÷ 방문). */
  const defs = readFileSync("src/lib/metricDefs.ts", "utf8");
  assert.match(defs, /conversion: \{[\s\S]{0,400}formula: "결제 ÷ 방문 × 100"/, "«방문 → 결제»의 분모가 사전에 없다");
  assert.match(defs, /ofVisits: \{[\s\S]{0,400}formula: "그 단계 ÷ 광고 방문 × 100"/, "퍼널 큰 %의 분모가 사전에 없다");
  assert.ok(!code.includes("'결제율'"), '분모를 말하지 않는 「결제율」이 돌아왔다');
});

test("🔴 [핵심만 패널] 항목 비교는 표가 아니라 가로 막대 · 값은 막대 밖 글자 토큰 · 0건엔 막대 없음", () => {
  /* 종전 RankBars 가드의 뜻을 «단계 상세» 패널의 BarRow로 옮겼다(편집장 2026-10-07 «차트로 한눈에»). */
  const OPS = readFileSync("src/components/admin/OpsPanels.tsx", "utf8");
  assert.ok(!/<table/.test(OPS), "단계 상세·매출 패널에 표가 생겼다 — 막대로");
  const bar = OPS.slice(OPS.indexOf("function BarRow("), OPS.indexOf("export function FunnelDetailPanel"));
  assert.match(bar, /value > 0 \? Math\.max\(1\.5/, "0건에도 막대를 그린다 — 없는 것을 있는 것으로 보이게 한다");
  assert.match(bar, /\{w > 0 && </, "0건 막대를 막지 않는다");
  assert.match(bar, /text-foreground">\{label\}/, "값이 막대 밖 글자 토큰이 아니다");
  for (const st of styleObjects(bar)) assert.ok(!/\bcolor:/.test(st), `글자에 시리즈 색을 썼다: ${st.trim()}`);
});



