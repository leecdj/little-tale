#!/usr/bin/env node
/**
 * check_border_scale.mjs — **컬러 보더 값이 더 늘지 않게** 막는 정적 게이트.
 *
 * ## 왜 이게 있나
 * 2026-08-23 전수: 컬러 보더가 **46건 / 17종**이었다. 같은 색이 알파만 달리해 흩어져 있었고
 * (`border-primary`가 100·60·50·40·30·20 여섯 값), 역할은 서넛뿐이었다.
 *
 * ⚠️ **원본(re:feel) 규칙은 "컬러 보더 전면 금지"지만 우리는 그걸 이식하지 않았다.**
 * 그건 그쪽 사용자의 취향 판정("박스 라인 촌스럽다", 2026-08-20)이고, 우리 제품에는
 * 책 액자 금색 모서리처럼 **아이 화면의 의도된 모티프**가 있다. 헌장에서 가져올 것은
 * 색이 아니라 **자**다 — 그래서 "없앤다"가 아니라 "**늘지 않게 잠근다**"로 옮겼다.
 * (편집장 판정 2026-08-23: "알파를 정리한다 — 우리 식 3계층".)
 *
 * ## 우리 3계층 (권위 = `docs/DESIGN.md` §7.x)
 *   ① 중립 헤어라인  `border-border/60` 계열 — 지배적(126건), 이 게이트의 대상이 아니다
 *   ② 기능적 상태    선택·포커스·오류·빈 지면(dashed) — 컬러 허용, **역할당 한 값**
 *   ③ 장식 액센트    `border-gold` — 책 액자 모티프
 *
 * ## 무엇을 하나
 * 빅뱅으로 고치지 않는다. 지금 **고유값 종수**를 기준선으로 박고 늘면 실패시킨다.
 * 건수가 아니라 **종수**를 세는 이유: 같은 값을 더 쓰는 것은 일관성이고,
 * 새 값을 만드는 것이 드리프트다.
 *
 * ## 쓰는 법
 *   node scripts/check_border_scale.mjs          # 게이트 (npm run verify에 포함)
 *   node scripts/check_border_scale.mjs --list   # 어떤 값이 어디에 있는지
 *
 * ## 알려진 사각
 * 클래스 패턴만 잡는다. 인라인 `style={{ borderColor }}`·CSS 파일의 `border-color`는 못 잡는다.
 * 즉 "종수 = 전부"가 아니라 **주 경로를 막는 게이트**다.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 고유 **종수** 상한. 줄면 이 값을 내린다(올리지 않는다).
 * 16 = 2026-08-23 배치3-A6 직후. 착수 시점은 17이었고, dashed 빈 지면 여섯 곳이 세 값
 * (`/20`·`/40`·`/60`)으로 흩어져 있던 것을 한 값(`/60`)으로 모아 1종을 갚았다.
 * ⚠️ 올리는 커밋은 리뷰에서 반드시 사유를 묻는다 — 새 색·새 알파를 만들었다는 뜻이다.
 */
/**
 * [2026-10-07] 16 → **15**. 활자 게이트와 같은 교정이다 — 계기판 부품(`src/components/admin/`)이
 * 세어지고 있었고, `border-primary`의 일회성 알파 셋(`/25`·`/35`·`/45`)이 전부 거기서 나왔다.
 * (네 번째 제외분 `border-secondary`는 `AdminDashboard.tsx` 본문에서 나왔다 — 같은 계기판이고
 *  그 파일은 `SKIP_FILE`로 따로 빠진다. 19종 → 15종은 **부품 3 + 본체 1**이다.)
 * 제품 화면만 세면 15종이고, 기준선을 그 실측치에 붙인다.
 */
const BASELINE = 15;

const ROOT = 'src';
const SKIP_DIR = new Set(['_versions', 'node_modules']);
/**
 * 세는 대상에서 빼는 것:
 * - `/_design` — 토큰 전시장이라 값이 자료다(활자 게이트와 같은 이유).
 * - `src/lib/cardTone.ts` — **드리프트가 아니라 규율 있는 지도**다. 테마 여섯이 색만 다르고
 *   알파는 전부 같다(보더 `/50` · 밴드 `/25` · 타일 `/15` · 워시 `/40`). 한 역할·한 알파를
 *   색으로만 분기한 것이라, 이걸 "값 4종"으로 세면 **올바른 체계를 벌주게** 된다.
 *   그 정합은 `cardTone.test.ts`가 지킨다 — 값 대조가 아니라 **알파 규율 불변식**으로
 *   (모든 톤이 border`/50`·band`/25`·tile`/15`·wash`/40`). 그 테스트가 이 면제의 근거이므로
 *   **지우면 여기 구멍이 난다.** (아이 화면 테마색은 `docs/DESIGN.md` §7.5 계약.)
 * - 테스트 파일 — 값을 **주장**하는 자리지 쓰는 자리가 아니다.
 * - `/admin` 계기판 · `/play` 놀이 인덱스 — **제품 화면이 아니다**(App.tsx: 관리자 전용 ·
 *   「어디서도 링크되지 않는다」). 계기판은 상태색(좋음/경고/위험)을 쓰는 것이 일이라
 *   제품 팔레트의 종수로 세면 **읽히라고 쓴 색을 벌주게** 된다. 활자 게이트와 같은 기준:
 *   **「고치기 번거롭다」가 아니라 「아이·부모에게 안 보인다」**로만 뺀다.
 */
const SKIP_FILE = new Set([
  'src/pages/DesignPreview.tsx',
  'src/lib/cardTone.ts',
  'src/pages/AdminDashboard.tsx',
  'src/pages/PlayIndex.tsx',
]);
/** 계기판 부품도 함께 — `src/components/admin/`(활자 게이트와 같은 이유·같은 실측). */
const SKIP_PREFIX = ['src/components/admin/'];
const IS_TEST = /\.test\.tsx?$/;
/** 중립(border·input·muted·card·foreground)은 대상이 아니다 — 헤어라인은 ①계층이다. */
const COLOR_BORDER =
  /\bborder-(?:primary|secondary|accent|mint|sky|peach|gold|lilac|coral|destructive|hero)(?:\/\d+)?\b/g;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIR.has(entry)) continue;
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.tsx?$/.test(p)) out.push(p);
  }
  return out;
}

const hits = [];
for (const file of walk(ROOT)) {
  if (SKIP_FILE.has(file) || IS_TEST.test(file) || SKIP_PREFIX.some((p) => file.startsWith(p))) continue;
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(COLOR_BORDER)) hits.push({ file, line: i + 1, token: m[0] });
  });
}

const distinct = new Set(hits.map((h) => h.token));

if (process.argv.includes('--list')) {
  const byToken = new Map();
  for (const h of hits) byToken.set(h.token, (byToken.get(h.token) || 0) + 1);
  console.log('값별 사용:');
  for (const [t, n] of [...byToken.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(3)}  ${t}`);
  }
}

console.log(`컬러 보더: ${hits.length}건 / ${distinct.size}종 (기준선 ${BASELINE}종)`);

if (distinct.size > BASELINE) {
  console.error(`\n⛔ 컬러 보더 종수가 기준선을 넘었다 — 새 색이나 새 알파가 생겼다.`);
  console.error(`   같은 역할이면 이미 있는 값을 쓰고, 정말 새 역할이면 BASELINE을 올리며 사유를 남긴다.`);
  process.exit(1);
}
if (distinct.size < BASELINE) {
  console.log(`✅ 기준선보다 ${BASELINE - distinct.size}종 줄었다 — BASELINE을 ${distinct.size}로 내려 잠근다.`);
}
