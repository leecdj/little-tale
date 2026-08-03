/**
 * check_hook_payoff.ts — Q1 훅 ↔ 다음 버블(sense) 대조 뷰. 판정은 하지 않는다(출력만).
 * 사용: npx tsx scripts/check_hook_payoff.ts [theme|all]
 *
 * [왜 필요한가 2026-07-20]
 * playActions는 시드별 로테이션이라 **훅 1개가 시드 4개를 전부 만난다**. 그래서 훅의 감각
 * (청각/시각)이 특정 시드에만 맞으면 나머지 시드에서 "소리가 나 → (그림만 보임)" 불일치가 난다.
 * 사람이 24×24를 눈으로 대조할 수 없어 놓쳐 왔다(편집장 지적 2026-07-20).
 *
 * [의도적으로 assert 하지 않는다]
 * 감각 분류는 어휘 휴리스틱이라 프록시다. 게이트로 만들면 Goodhart(어휘 회피로 통과) 위험 →
 * 표만 뽑고 판정은 사람(편집장)이 한다. companion-copy-review P15·P16 절차에서 이 뷰를 본다.
 */
import { PALETTES_V2, paletteV2For, rotatedPairV2 } from "../supabase/functions/_shared/prompts/companionPalette.ts";

const AUDIO = /소리|들려|들리|울음|훌쩍|낑낑|부스럭|속닥|노랫|조용해/;
const VISUAL = /보여|보이|눈에 띄|반짝|빛나|깜빡|삐죽|꿈틀|움직여|숨었|기울어|놓여|매달려|닫혀|버둥/;

/** 훅/버블의 감각을 청각·시각·중립으로 분류. 둘 다면 both. */
function modality(s: string): "audio" | "visual" | "both" | "neutral" {
  const a = AUDIO.test(s), v = VISUAL.test(s);
  return a && v ? "both" : a ? "audio" : v ? "visual" : "neutral";
}
/** 훅은 마지막 문장이 다음 턴을 끈다 — 그 문장만 본다. */
function hookTail(result: string): string {
  const parts = result.split(/(?<=[!?.…])\s*/).filter(Boolean);
  return parts[parts.length - 1] ?? result;
}
const M = { audio: "청각", visual: "시각", both: "청+시", neutral: "중립" } as const;

/** 훅(중립이면 항상 통과) vs payoff 감각이 어긋나는가. */
function mismatch(h: ReturnType<typeof modality>, p: ReturnType<typeof modality>): boolean {
  if (h === "neutral" || h === "both" || p === "neutral" || p === "both") return false;
  return h !== p;
}

const arg = process.argv[2] ?? "all";
const themes = arg === "all" ? Object.keys(PALETTES_V2) : [arg];
let badSense = 0, badEh = 0, badDup = 0;

for (const theme of themes) {
  const p = paletteV2For(theme) as any;
  if (!p?.playActions) continue;
  console.log(`\n═══ ${theme}`);

  const senses = (p.episodes ?? []).map((e: any) => String(e.senseChat ?? e.sense ?? ""));
  console.log("  [다음 버블 = 시드별 sense]");
  senses.forEach((s: string, i: number) => console.log(`    시드${i} ${M[modality(s)]}  ${s}`));

  console.log("  [Q1 훅 → 시드별 대조]");
  for (const o of p.playActions) {
    const tail = hookTail(String(o.result ?? ""));
    const hm = modality(tail);
    // 이 훅이 실제로 노출되는 시드만 대조한다(로테이션).
    const seeds = senses.map((_: string, i: number) => i)
      .filter((i: number) => rotatedPairV2(p.playActions, i).some((x: any) => x.id === o.id));
    const bad = seeds.filter((i: number) => mismatch(hm, modality(senses[i])));
    // ⚠️ 앵커 필수 — 앵커 없이 `/어[?!]/`로 쓰면 종결어미 `-었어!`("시작했어!"·"풀었어!")까지 걸린다.
    //    2026-08-03 실측: 이 줄 때문에 P16 적발 6경로가 전부 오탐이었다(lint_chat_copy에도 같은 버그가 있었다).
    //    전환 감탄사 "어?"는 문장 첫머리이거나 공백·따옴표·괄호 뒤에만 온다.
    const ehHook = /(^|[\s"'“”(])어[?!]/.test(String(o.result ?? ""));
    const ehSeeds = ehHook ? seeds.filter((i: number) => /^어[?!]/.test(senses[i])) : [];
    badSense += bad.length; badEh += ehSeeds.length;
    console.log(`    ${o.id.padEnd(22)} ${M[hm]}  ${o.bookFrag ? "bookFrag O" : "bookFrag X"}  노출시드[${seeds.join(",")}]`);
    console.log(`      훅: ${tail}`);
    if (bad.length) console.log(`      ❌ 감각 불일치 시드 ${bad.join(",")} (P15)`);
    if (ehSeeds.length) console.log(`      ❌ "어?" 중복 시드 ${ehSeeds.join(",")} (P16)`);
  }

  // [P17 2026-07-20] 같은 턴에 뜨는 두 카드의 훅이 같으면 아이의 선택이 다음 문장을 못 바꾼다.
  //   감각 일치(P15)만 보면 중립어로 수렴하다 이 함정에 빠진다 — 실제로 빠졌다(몰입 심판 실측).
  console.log("  [같은 턴 두 카드의 훅 — 서로 달라야 한다]");
  senses.forEach((_: string, i: number) => {
    const pair = rotatedPairV2(p.playActions, i) as any[];
    const t0 = hookTail(String(pair[0]?.result ?? "")), t1 = hookTail(String(pair[1]?.result ?? ""));
    const norm = (x: string) => x.replace(/^(그런데|근데)\s*/, "").replace(/[!?.…]+$/, "").trim();
    if (norm(t0) === norm(t1)) { badDup++; console.log(`    ❌ 시드${i} 훅 중복 (P17): "${t0}" ≡ "${t1}"`); }
  });
}
console.log(`\n합계 — 감각 불일치 ${badSense}경로 · "어?" 중복 ${badEh}경로 · 같은턴 훅 중복 ${badDup}시드`);
