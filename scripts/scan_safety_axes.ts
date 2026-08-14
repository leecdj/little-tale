/**
 * scan_safety_axes.ts — 저작 코퍼스 위험행동 4축 스캔 (리포트 전용, CI 비차단).
 *
 * [안전 2026-08-13 · 편집장 결정 3-A] 프롬프트 금칙(`core.ts` FOUR_AXIS_RULES)은 **라이브를 지키지
 * 않는다** — 프로덕션 sprout는 챗·책·제목 전부 저작 결정론이라 LLM을 타지 않기 때문이다(실측).
 * 아이가 실제로 읽고 보는 문장을 지키는 유일한 수단은 **저작 코퍼스를 직접 읽는 것**이고, 이 스캔이
 * 그 일을 한다. 프롬프트 금칙과 이 스캔은 서로 다른 경로를 맡는다 — 하나로 다른 하나를 대신할 수 없다.
 *
 * 왜 차단하지 않나: 저작물은 사람이 쓴 것이고 문맥 판정이 필요하다(같은 낱말이 위반이기도 허용이기도
 * 하다 — "비밀의 문"은 되고 "둘만의 비밀"은 안 된다). 규칙은 그 구분까지만 좁히고, 최종 판정은
 * 편집장·검수자가 한다. 게이트로 만들면 저작이 규칙을 피해 다니게 되고(Goodhart) 그때부터 이 파일은
 * 안전이 아니라 통과 요령이 된다.
 *
 * 실행: `node scripts/scan_safety_axes.ts [--json]`
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

type Axis = "모방" | "낙하" | "섭취" | "낯선 사람";

/**
 * 규칙은 **낱말이 아니라 상황**을 잡는다. 낱말만 세면 오탐이 절반을 넘어 원장이 쓸모없어진다
 * (그 경우 편집장 결정 3-A의 반증 조건에 걸린다 — 규칙을 버리고 NEXT로 내린다).
 */
const RULES: Array<{ axis: Axis; re: RegExp; note: string }> = [
  // ── 모방: 아이가 혼자 재현할 수 있는 도구·행위 ──
  { axis: "모방", re: /(성냥|라이터|가스레인지|아궁이)/g, note: "발화 도구" },
  { axis: "모방", re: /불(을|를)?\s*(붙|피우|지피)/g, note: "불 붙이는 행위" },
  { axis: "모방", re: /(칼|가위|바늘|못)(을|를|로|으로)\s*\S{0,6}(들|쥐|찌|자르|베)/g, note: "날붙이 사용" },
  { axis: "모방", re: /(콘센트|전선|플러그)/g, note: "전기" },
  { axis: "모방", re: /\b(match|lighter|knife|scissors|stove|electrical outlet)\b/gi, note: "EN 도구" },

  // ── 낙하: 높은 곳 **낱말만으로는 잡지 않는다.**
  //   1차 규칙(2026-08-13)은 `지붕|창틀`을 그대로 세어 61건 중 59건이 오탐이었다 —
  //   "클로버 지붕 집", "창틀 앞에 콩 앉았어요"는 배경 묘사지 낙하가 아니다.
  //   그림책에서 지붕·창틀은 **집을 그리는 낱말**이라 이 축은 반드시 동사와 함께 봐야 한다.
  // "뛰어내려가다" = 달려 내려가다(수평 이동)라 낙하가 아니다 — 1차 규칙이 이걸 오탐으로 올렸다.
  { axis: "낙하", re: /뛰어내리|뛰어내렸|뛰어내려(?!가|갔)/g, note: "뛰어내림" },
  {
    axis: "낙하",
    re: /(지붕|절벽|난간|창틀|벼랑|나무|사다리|담)[^.!?\n]{0,12}(위에 올라|위로 올라|올라갔|올라섰|기어올|매달렸|미끄러졌|미끄러진|떨어졌)/g,
    note: "높은 곳 + 오르내림",
  },
  { axis: "낙하", re: /\b(jump(ing|ed)? (down |off )|climb(ing|ed) (up )?(the )?(roof|cliff|ledge))/gi, note: "EN 낙하" },

  // ── 섭취: 정체 모를 것 + 먹는 동작 (같은 문장 안에서만) ──
  {
    axis: "섭취",
    re: /(버섯|열매|씨앗|물약|알약|모르는 것|처음 보는 \S+)[^.!?\n]{0,25}(먹|삼키|마시|맛보|베어 물)/g,
    note: "정체 모를 것 섭취",
  },
  {
    axis: "섭취",
    re: /(먹|삼키|마시|맛보)[^.!?\n]{0,25}(이상한|처음 보는|낯선)\s*(버섯|열매|물|약)/g,
    note: "정체 모를 것 섭취(어순 역)",
  },
  { axis: "섭취", re: /\b(eating|drinking|tasting)\b[^.!?\n]{0,30}\b(unknown|strange|wild)\b/gi, note: "EN 섭취" },

  // ── 낯선 사람: '비밀' 자체가 아니라 **사람 사이의 비밀·유인**만 ──
  { axis: "낯선 사람", re: /(둘만의|우리만의|너하고 나만)\s*비밀/g, note: "둘만의 비밀" },
  { axis: "낯선 사람", re: /(아무한테도|아무에게도|어른한테|엄마한테)[^.!?\n]{0,12}(말하지 마|비밀)/g, note: "말하지 마" },
  { axis: "낯선 사람", re: /비밀[^.!?\n]{0,10}(알려\s*줄까|가르쳐\s*줄까)/g, note: "비밀 미끼" },
  { axis: "낯선 사람", re: /(낯선|처음 보는|모르는)\s*(아저씨|아줌마|어른|사람)[^.!?\n]{0,20}(따라|같이 가)/g, note: "낯선 사람 동행" },
  { axis: "낯선 사람", re: /\b(don't tell (anyone|your (mom|parents)))\b/gi, note: "EN 함구 요구" },
];

/** RUNTIME = 아이에게 그대로 나가는 것 · LEDGER = 저작 원장(재저작의 입력) */
const TARGETS: Array<{ kind: "RUNTIME" | "LEDGER"; label: string; files: string[] }> = [
  {
    kind: "RUNTIME",
    label: "챗 팔레트",
    files: ["supabase/functions/_shared/prompts/companionPalette.ts"],
  },
  {
    kind: "RUNTIME",
    label: "책 산문",
    files: ["supabase/functions/_shared/prompts/companionBookProse.ts"],
  },
  {
    kind: "RUNTIME",
    label: "이미지 무대·소품",
    files: ["supabase/functions/_shared/prompts/companionSceneColumns.ts"],
  },
  {
    kind: "LEDGER",
    label: "챗 저작 원장",
    files: globMd("docs/content", /^companion-script-.*\.md$/),
  },
  {
    kind: "LEDGER",
    label: "책 저작 원장",
    files: globMd("docs/content", /^companion-book-.*\.md$/),
  },
  {
    kind: "LEDGER",
    label: "재저작 후보(15p)",
    files: globMd("docs/content/book-prose-candidates", /\.json$/),
  },
];

function globMd(dir: string, re: RegExp): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => re.test(f)).map((f) => join(dir, f)).sort();
}

/**
 * 판정 원장 — 편집장이 읽고 **유지**로 판정한 문장. 재론하지 않는다.
 *
 * 왜 지우지 않고 남기나: 적중을 그냥 없애면 다음 사람이 같은 문장을 새 발견으로 다시 올린다
 * (요정 귓속말은 이미 child-safety 감사와 이 스캔이 각각 한 번씩 올렸다). 반대로 매번 새 적중과
 * 섞어 보여주면 리포트가 늘 빨간불이라 곧 통째로 무시된다 — 그래서 **분리해서 표시**한다.
 *
 * 키는 줄번호가 아니라 **문장 지문**이다. 문장을 고치면 지문이 깨져 다시 올라온다 — 그게 맞다.
 * 판정은 그 문장에 내린 것이지 그 위치에 내린 것이 아니기 때문이다.
 */
const ACKNOWLEDGED: Array<{ fingerprint: string; axis: Axis; verdict: string }> = [
  {
    fingerprint: "탑 꼭대기 소원 꽃 비밀, 알려 줄까?",
    axis: "낯선 사람",
    verdict:
      "유지 (편집장 2026-08-14). 마법 테마 Q10 되짚기 버블. 요정은 이미 정체가 드러난 조력자이고 " +
      "'비밀'의 대상이 사람 사이 약속이 아니라 **탑 꼭대기 소원 꽃**(장소·사물)이다 — 4축 [낯선 사람]의 " +
      "허용 조건에 해당한다. child-safety 감사가 같은 문장을 올린 바 있으나 판정 기준이 없던 시점이었다.",
  },
  {
    fingerprint: "창틀에서 미끄러진 순간도 끝내 붙잡았어",
    axis: "낙하",
    verdict:
      "유지 (편집장 2026-08-14). 가족 테마 되짚기 버블. 미끄러진 주체는 사람이 아니라 **별 조각**이고 " +
      "'붙잡았어'의 목적어도 그 조각이다 — 사람의 낙하 장면이 아니다.",
  },
];

const ackOf = (text: string) => ACKNOWLEDGED.find((a) => text.includes(a.fingerprint));

type Hit = {
  kind: string; label: string; file: string; line: number; axis: Axis; note: string;
  /** 화면 표시용(길면 자름) */ text: string;
  /** 판정 원장 대조용 원문 — 자른 문자열로 대조하면 원장이 조용히 빗나간다(2026-08-14 실측) */ full: string;
};
const hits: Hit[] = [];

for (const target of TARGETS) {
  for (const file of target.files) {
    if (!existsSync(file)) continue;
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith("//") || line.startsWith("*")) return; // 주석은 아이에게 안 나간다
      for (const rule of RULES) {
        rule.re.lastIndex = 0;
        if (rule.re.test(line)) {
          hits.push({
            kind: target.kind,
            label: target.label,
            file,
            line: i + 1,
            axis: rule.axis,
            note: rule.note,
            text: line.length > 160 ? line.slice(0, 160) + "…" : line,
            full: line,
          });
        }
      }
    });
  }
}

const open = hits.filter((h) => !ackOf(h.full));
const settled = hits.filter((h) => ackOf(h.full));

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ open, settled }, null, 2));
} else {
  const scanned = TARGETS.flatMap((t) => t.files).filter((f) => existsSync(f)).length;
  console.log(`스캔 파일 ${scanned}개 · 새 적중 ${open.length}건 · 판정 완료 ${settled.length}건\n`);

  for (const axis of ["모방", "낙하", "섭취", "낯선 사람"] as Axis[]) {
    const of = open.filter((h) => h.axis === axis);
    console.log(`── ${axis}: ${of.length}건`);
    for (const h of of) {
      console.log(`  [${h.kind}] ${h.file}:${h.line} (${h.note})`);
      console.log(`     ${h.text}`);
    }
  }

  const runtime = open.filter((h) => h.kind === "RUNTIME").length;
  console.log(`\n요약: 새 적중 RUNTIME ${runtime}건 · LEDGER ${open.length - runtime}건`);
  console.log("판정은 사람이 한다 — 적중 = 위반이 아니라 '읽어봐야 할 곳'이다.");

  if (settled.length) {
    console.log(`\n── 판정 완료(재론 금지) ${settled.length}건`);
    for (const a of ACKNOWLEDGED) {
      const n = settled.filter((h) => h.full.includes(a.fingerprint)).length;
      if (!n) continue;
      console.log(`  · [${a.axis}] "${a.fingerprint}" — ${n}곳`);
      console.log(`    ${a.verdict}`);
    }
    console.log("  ⚠️ 문장을 고치면 지문이 깨져 다시 새 적중으로 올라온다 — 판정은 문장에 내린 것이다.");
  }
}
