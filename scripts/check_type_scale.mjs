#!/usr/bin/env node
/**
 * check_type_scale.mjs — 임의 활자 크기가 **더 늘지 않게** 막는 정적 게이트.
 *
 * ## 왜 이게 있나
 * 2026-08-23 전수: `src/`에 임의 활자 크기가 **156건 / 22종**(9px~36px)이었다.
 * Tailwind 표준 스케일 위에 22단짜리 그림자 스케일이 하나 더 얹혀 있던 셈이고,
 * 그래서 랜딩 한 뷰포트에 활자가 6종(데스크탑 7종) 나왔다.
 *
 * ## 무엇을 하나 — 주 경로를 막는 게이트다 (완전한 계약은 아니다 — 아래 "알려진 사각")
 * **빅뱅으로 고치지 않는다.** 지금 건수를 기준선(BASELINE)으로 박아 두고,
 * 그보다 **늘면 실패**시킨다. 줄면 기준선을 내리라고 알려준다.
 * 화면을 만질 때 그 화면 것만 갚는 방식(re:feel §0-3 "임의값 상환 원칙")을 강제한다.
 *
 * ## 쓰는 법
 *   node scripts/check_type_scale.mjs           # 게이트 (npm run verify에 포함)
 *   node scripts/check_type_scale.mjs --list    # 어디에 남았는지 파일별로 본다
 *
 * ⚠️ 기준선을 올리는 커밋은 리뷰에서 반드시 사유를 묻는다. 기본은 **내려가기만** 한다.
 *
 * ## 알려진 사각 (알고 쓸 것)
 * `text-[Npx]` **클래스 패턴만** 잡는다. 인라인 `style={{ fontSize: … }}`은 못 잡고,
 * 실제로 `src/components/games/` 등에 그 경로가 이미 있다(이 게이트 이전부터). 즉 이건
 * 완전한 계약이 아니라 **주 경로를 막는 게이트**다 — 우회하려는 유인이 낮은 내부 린트라
 * 지금은 이 정도로 충분하다고 판단했지만, "0건 = 임의 활자 없음"으로 읽지는 말 것.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 이 수보다 많아지면 실패. 줄면 이 값을 내린다(올리지 않는다).
 * 146 = 2026-08-23 배치3-B1 직후(배치2 직후는 148. B1이 두 건을 갚았다 — `LegalLayout`의 본문
 * 15px 한 줄을 `text-base`로 옮겨 1건 갚았다 — 그 한 줄이 약관·개인정보 지면의 본문 72요소를
 * 잡고 있었고, `ProductInfo`의 부가세 문구 11px도 함께 갚았다). 최초 전수는 156이었고 그중 `/_design` 갤러리 3건은
 * 아래 SKIP_FILE로 빠졌으며, 배치1의 F3(랜딩 차별점 카피)에서 2건, 배치2의 F4
 * (`SelectableTile` 타일 라벨 10px)와 F6(`CharacterPreviewPanel` 킥커 11px)에서
 * 각 1건씩을 갚았다.
 *
 * ⚠️ **이 검사는 주석과 코드를 구분하지 않는다.** 정규식이 파일 전체를 훑으므로
 * "`text-[11px]`를 고쳤다"고 주석에 그 클래스를 문자 그대로 적으면 **그 주석이 다시
 * 세어져** 방금 갚은 1건이 상쇄된다. 배치2에서 실제로 그랬다 — F6이 코드에서는 갚혔는데
 * 게이트 수치는 149에 머물렀고, 주석 표기를 바꾸자 148로 내려갔다.
 * 수정 이력을 남길 때는 클래스명을 그대로 쓰지 말고 "임의값 11px"처럼 풀어 쓴다.
 *
 * 141 = 2026-08-30 랜딩 활자 확대(편집장 회신)에서 5건을 갚았다 — 랜딩이 쓰던
 * 임의값 11px 두 곳(왜 Little Tale 킥커·혜택 칩), 14.5px 두 곳(선언문 도입줄·MomentsList
 * 여섯 줄), 15px 한 곳(왜 Little Tale 본문)이 전부 표준 스케일로 올라갔다.
 * 목업 내부(ChoiceDemo 말풍선 등)의 같은 값은 범위 밖이라 그대로 남아 있다.
 */
/**
 * 133 = 2026-09-30 「살아 있는 무대」 말풍선(찢은 종이)이 임의값 2건을 **새로** 들였다.
 * 갚지 않고 올린 이유: 무대 말풍선 본문 크기는 **편집장이 시안에서 고른 확정 수치**이고
 * (ADR-0060 「무대 좌표계」 표 · 폰 20 / 데스크톱 22), 표준 스케일에 데스크톱 값에 맞는
 * 칸이 없다(스케일은 20 다음이 곧 24다). 무대는 움직이는 영상 위라 한 단 키운 값이고,
 * 채팅 본문이 이미 임의값을 쓰는 것과 같은 계열이다 — docs/DESIGN.md §2 에 등재했다.
 * ⚠️ 무대 수치를 바꾸면 ADR-0060 표·DESIGN §2·이 기준선 셋을 같이 고친다.
 */
/**
 * 134 = 2026-09-30 무대 「톡!」이 임의값 1건을 들였다(확정 시안 `.next` 의 본문 크기).
 * 표준 스케일에 그 칸이 없다(스케일은 14 다음이 16이다). 시안 값이라 내가 반올림하지 않는다.
 * ⚠️ 같은 날 데스크톱용으로 한 건을 더 지어냈다가 **되돌렸다** — 시안에는 크기가 하나뿐이고,
 *    화면이 커진다고 키우는 것은 내 판단이었다. 확정값을 늘리려면 시안을 먼저 고친다.
 */
/**
 * [2026-10-07] 134 → **123**. 숫자가 줄어든 것은 코드를 고쳐서가 아니라 **자의 사정권을
 * 바로잡아서**다 — 계기판(`/admin`+`src/components/admin/`)과 놀이 인덱스(`/play`)는
 * 아이·부모가 보는 화면이 아니다. 그 셋을 빼니 **제품 화면의 실제 수는 123**이었다.
 * 🔴 기준선은 **실측치에 붙여 둔다.** 134로 두면 제품 화면이 11건을 더 들일 자리를
 *    미리 비워 주는 셈이고, 그러면 이 자는 다음 드리프트를 못 잡는다.
 */
const BASELINE = 123;

const ROOT = 'src';
const SKIP_DIR = new Set(['_versions', 'node_modules']);
/**
 * 제품 화면이 **아닌** 것들 — 이 자는 「아이·부모가 보는 화면의 활자 일관성」을 지킨다.
 *
 * - `/_design` 갤러리는 토큰 전시장이라 임의값이 **자료**다.
 * - `/admin` 계기판은 관리자 전용이다(App.tsx: 「본인만 보는 화면」·DB가 allowlist로 막는다).
 *   숫자를 빽빽이 읽는 화면이라 활자 스케일이 제품과 다른 것이 **맞다**.
 * - `/play` 놀이 인덱스는 실기기 검증용이고 App.tsx 주석이 「어디서도 링크되지 않는다」고 못박는다.
 *
 * 🔴 **빼는 기준은 「고치기 번거롭다」가 아니라 「아이·부모에게 안 보인다」**이다.
 *    제품 흐름에서 도달하는 화면은 아무리 숫자가 커도 여기 넣지 않는다 — 그 순간 이 자는
 *    제 구실을 잃고, 다음에 진짜 제품 화면이 토큰을 어겨도 기준선 안에 숨는다.
 *    (2026-10-07: 기준선 134에 168건이 걸려 있었는데 **초과분 34가 전부 `/admin` 한 화면**이었다.
 *     기준선을 168로 올리는 길도 있었지만, 그러면 제품 화면 34건이 들어올 자리를 미리 비워 주는 셈이다.)
 */
const SKIP_FILE = new Set([
  'src/pages/DesignPreview.tsx',
  'src/pages/AdminDashboard.tsx',
  'src/pages/PlayIndex.tsx',
]);
/** 화면 하나가 아니라 **부품까지** 빼야 한다 — 계기판은 `src/components/admin/`에 조각이 산다.
 *  파일로만 뺐다가 `admin/TodayPlanner.tsx`가 그대로 세어졌다(2026-10-07 실측). */
const SKIP_PREFIX = ['src/components/admin/'];
const ARBITRARY_FONT_SIZE = /\btext-\[[0-9]+(?:\.[0-9]+)?px\]/g;

/** @returns {string[]} */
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
  if (SKIP_FILE.has(file) || SKIP_PREFIX.some((p) => file.startsWith(p))) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(ARBITRARY_FONT_SIZE)) {
      hits.push({ file, line: i + 1, token: m[0] });
    }
  });
}

const total = hits.length;
const distinct = new Set(hits.map((h) => h.token));

if (process.argv.includes('--list')) {
  const byFile = new Map();
  for (const h of hits) byFile.set(h.file, (byFile.get(h.file) || 0) + 1);
  console.log('파일별 임의 활자 크기:');
  for (const [f, n] of [...byFile.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(4)}  ${f}`);
  }
  console.log('\n종류별:');
  const byToken = new Map();
  for (const h of hits) byToken.set(h.token, (byToken.get(h.token) || 0) + 1);
  for (const [t, n] of [...byToken.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${String(n).padStart(4)}  ${t}`);
  }
}

console.log(`임의 활자 크기: ${total}건 / ${distinct.size}종 (기준선 ${BASELINE})`);

if (total > BASELINE) {
  console.error(
    `\n❌ 임의 활자 크기가 기준선보다 ${total - BASELINE}건 늘었다.\n` +
      `   새 화면은 Tailwind 스케일(text-xs/sm/base/lg/xl…)을 쓴다.\n` +
      `   꼭 필요하면 토큰을 추가하고 docs/DESIGN.md §2에 기록한 뒤 기준선을 함께 올린다.\n` +
      `   어디에 있는지: node scripts/check_type_scale.mjs --list\n`,
  );
  process.exit(1);
}

if (total < BASELINE) {
  console.log(
    `✅ 기준선보다 ${BASELINE - total}건 줄었다 — scripts/check_type_scale.mjs의 BASELINE을 ${total}로 내려 잠근다.`,
  );
}
