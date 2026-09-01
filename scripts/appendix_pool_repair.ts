/**
 * appendix_pool_repair.ts — 부록 낱말 풀을 **산문에 맞춰 다시 짜는** 산출기.
 *
 * ## 왜 (2026-09-01 · 편집장 회신 「안 A′ 이관」)
 * 부록은 아이에게 «네 책에서 나온 낱말»이라고 말한다. 그런데 재저작(v4)이 산문을 갈아엎는
 * 동안 사전은 그대로 남았고, 그 주장을 지키던 게이트 2건은 2026-08-07에 «전환기 보류»로
 * 꺼진 뒤 다시 켜지지 않았다. 실측하니 **라이브 15쪽에서 아이가 받는 5낱말 중 24%가 그 책에
 * 없었다**(240개 중 58개 · 36/48권).
 *
 * 원인은 「범용어」 — 어느 책에나 실린다고 가정한 10개가 재저작을 못 넘겼다. 다시 뽑을 수도
 * 없다: **48권 전부에 있는 표제어는 「그때」 하나**(불용어)다. 그래서 범용 칸을 없애고,
 * 살아남은 낱말을 «그 책에 실제로 나올 때만» 그 배경 풀에 섞는다(안 A′ — 48/48 성립).
 *
 * ## 무엇을 하나
 * 이 스크립트는 **파일을 고치지 않는다.** 후보 산문을 읽어 배경·분기마다
 *   - 그 배경 고유어 중 **죽은 것**(산문에 없는 것) → 제거 / 한 분기만 살았으면 `branch` 태그
 *   - 공유 낱말 중 **살아 있는 것** → 그 배경 풀에 꽂을 `sh(id[, branch])` 목록
 * 을 계산해 **편집 지시서**로 낸다. 반영은 사람(또는 AI)이 `wordDictionary.ts`에 한다.
 *
 * ⚠️ **판정은 10쪽·15쪽 «양쪽»에서 살아 있는 낱말만 통과시킨다.** 전환기에 사전이 한쪽
 *    장수에만 참이면, 컷오버를 누르는 순간 부록이 다시 거짓말을 시작한다. 양쪽에서 참인
 *    것만 쓰면 이 수정은 컷오버를 기다리지 않아도 되고, 눌러도 그대로 참이다.
 *
 *   node scripts/appendix_pool_repair.ts            # 지시서
 *   node scripts/appendix_pool_repair.ts --check    # 성립 여부만 (0/1 종료코드)
 */
import { readFileSync } from "node:fs";
import {
  appendixThemes, appendixBackgroundsFor, distinctiveWordsFor, sharedWordEntries,
} from "../src/lib/appendix/wordDictionary.ts";
import type { WordEntry } from "../src/lib/appendix/appendixTypes.ts";

/** 사전이 참이어야 하는 장수 전부. 전환기라 둘이다. */
const COUNTS = [15, 10] as const;
/** 아이가 받는 낱말 수 · 조각 게임(U9)이 요구하는 3음절+ 개수. */
const NEED_WORDS = 5;
const NEED_LONG = 3;

const DIR = "docs/content/book-prose-candidates";
const proseOf = (theme: string, seed: number, branch: number, count: number): string | null => {
  const f = `${DIR}/${theme}-s${seed}${branch === 0 ? "A" : "B"}-${count}p.json`;
  try { return (JSON.parse(readFileSync(f, "utf8")).pages as string[]).join(" "); } catch { return null; }
};

/** 그 분기 책의 산문 — **등록된 장수 전부**를 이어 붙이지 않고 «각각»에 다 있어야 참이다. */
function aliveIn(word: string, theme: string, seed: number, branch: number): boolean {
  return COUNTS.every((c) => {
    const p = proseOf(theme, seed, branch, c);
    return p === null ? false : p.includes(word);
  });
}

type Plan = {
  key: string; theme: string; bg: string; seed: number;
  keep: Array<{ e: WordEntry; branch?: 0 | 1 }>;
  drop: WordEntry[];
  add: Array<{ e: WordEntry; branch?: 0 | 1 }>;
};

function planFor(theme: string, bg: string, seed: number): Plan {
  const key = `${theme}/${bg}`;
  const plan: Plan = { key, theme, bg, seed, keep: [], drop: [], add: [] };

  /** 그 엔트리가 살아 있는 분기 — 이미 분기 꼬리표가 있으면 그 분기만 묻는다. */
  const livesIn = (e: WordEntry): Array<0 | 1> =>
    ([0, 1] as const).filter((b) => (e.branch === undefined || e.branch === b) && aliveIn(e.word, theme, seed, b));

  for (const e of distinctiveWordsFor(theme, bg)) {
    const live = livesIn(e);
    if (live.length === 0) plan.drop.push(e);
    else if (live.length === 2) plan.keep.push({ e });
    else plan.keep.push({ e, branch: live[0] });
  }
  /* 공유 낱말은 **이미 배경 풀에 꽂혀 있을 수 있다**(위 루프가 그것도 훑는다).
     아직 안 꽂혔는데 살아 있는 것만 «삽입»으로 낸다 — 그래야 이 스크립트를 다시 돌려도
     같은 지시가 두 번 나오지 않는다(멱등). */
  const already = new Set(distinctiveWordsFor(theme, bg).map((e) => e.id));
  for (const e of sharedWordEntries()) {
    if (already.has(e.id)) continue;
    const live = livesIn(e);
    if (live.length === 0) continue;
    plan.add.push(live.length === 2 ? { e } : { e, branch: live[0] });
  }
  return plan;
}

const plans: Plan[] = [];
for (const theme of appendixThemes()) {
  appendixBackgroundsFor(theme).forEach((bg, seed) => plans.push(planFor(theme, bg, seed)));
}

/** 재편 후 그 분기가 실제로 받는 풀. */
const poolAfter = (p: Plan, b: 0 | 1): WordEntry[] =>
  [...p.keep, ...p.add].filter((x) => x.branch === undefined || x.branch === b).map((x) => x.e);

const shortfalls: string[] = [];
for (const p of plans) for (const b of [0, 1] as const) {
  const pool = poolAfter(p, b);
  const long = pool.filter((w) => w.syllables.length >= 3);
  if (pool.length < NEED_WORDS) shortfalls.push(`${p.key}/${b === 0 ? "A" : "B"} 낱말 ${pool.length} < ${NEED_WORDS}`);
  else if (long.length < NEED_LONG) shortfalls.push(`${p.key}/${b === 0 ? "A" : "B"} 3음절+ ${long.length} < ${NEED_LONG}`);
}

if (process.argv.includes("--check")) {
  if (shortfalls.length) { console.error(`🔴 미달 ${shortfalls.length}건\n` + shortfalls.map((s) => "  " + s).join("\n")); process.exit(1); }
  console.log(`✅ 48경로 전부 성립 (낱말 ${NEED_WORDS}+ · 3음절 ${NEED_LONG}+ · 장수 ${COUNTS.join("·")} 양쪽)`);
  process.exit(0);
}

const totalDrop = plans.reduce((a, p) => a + p.drop.length, 0);
const totalTag = plans.reduce((a, p) => a + p.keep.filter((k) => k.branch !== undefined).length, 0);
const totalAdd = plans.reduce((a, p) => a + p.add.length, 0);
console.log(`# 부록 낱말 풀 재편 지시서  (장수 ${COUNTS.join("·")} 양쪽에서 참인 것만)\n`);
console.log(`제거 ${totalDrop}개 · 분기 꼬리표 ${totalTag}개 · 공유어 삽입 ${totalAdd}개\n`);

for (const p of plans) {
  const a = poolAfter(p, 0).length, b = poolAfter(p, 1).length;
  console.log(`── ${p.key}   A=${a} B=${b}`);
  if (p.drop.length) console.log(`   제거   ${p.drop.map((e) => `${e.word}(${e.id})`).join(" ")}`);
  const tagged = p.keep.filter((k) => k.branch !== undefined);
  if (tagged.length) console.log(`   분기   ${tagged.map((k) => `${k.e.word}→${k.branch}`).join(" ")}`);
  if (p.add.length) console.log(`   삽입   ${p.add.map((k) => `sh("${k.e.id}"${k.branch !== undefined ? `, ${k.branch}` : ""}) /* ${k.e.word} */`).join("  ")}`);
}
console.log(shortfalls.length ? `\n🔴 미달 ${shortfalls.length}건\n${shortfalls.map((s) => "  " + s).join("\n")}` : `\n✅ 48경로 전부 성립`);
