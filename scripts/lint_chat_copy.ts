/**
 * lint_chat_copy.ts — companion 챗 카피 전수 린터. 48경로 × Q1~Q10을 실제 렌더해
 * 기계로 판정 가능한 원칙(P1·P6·P9·P14·P16·P17)을 **한 번에** 점검한다.
 * 사용: npx tsx scripts/lint_chat_copy.ts [theme|all]
 *
 * [왜 "한 번에"인가 2026-07-20]
 * 한 원칙만 보고 고치면 다른 원칙이 깨진다. 실제로 P15(감각 일치)를 고치다 P17(훅 중복)을
 * 깼고, 장르 어휘를 되살리다 P6(쉬운 어휘)을 깼다. 그래서 항목마다 전 원칙을 동시에 본다.
 *
 * [계약 vs 프록시 — 게이트 등급이 다르다]
 *   계약(존재=목표): DENY 어휘(편집장이 실제로 반려한 낱말), "어?" 중복, 같은 턴 훅 중복
 *     → 하드 실패로 다뤄도 게이밍 여지가 없다.
 *   프록시(존재≠품질): 한자어·추상어 패턴 추정, 문장 길이
 *     → 리포트만. 게이트로 만들면 어휘 회피로 통과한다(Goodhart).
 *
 * [기계가 못 보는 것 — 정직하게 남긴다]
 *   비문("저쪽만 웃음소리가 안 나"), 이야기 연속성, 재미. 이건 judge와 편집장 몫이다.
 */
import { PALETTES_V2 } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { allPaths, type Path } from "./render_chat_paths.ts";

/**
 * 금지 낱말 — 계약(하드). 출처는 둘뿐이고, 내가 임의로 추가하지 않는다:
 *   ① `docs/content/voice-bible.md` I3 (●●● 우선순위) — 문서에 있는데 코드가 강제하지 않아
 *      "살포시" 9곳·"샛길" 9곳이 살아 있었다(2026-07-20 judge 적발). 문서↔코드 간극을 여기서 잇는다.
 *   ② 편집장이 실제로 반려한 낱말 — 반려될 때마다 추가한다.
 */
const DENY: Array<[RegExp, string]> = [
  // ① voice-bible I3 — 문어체 부사·명사 금지, 몸으로 아는 말로
  [/사뿐히/, "사뿐히 (voice-bible I3)"],
  [/살포시/, "살포시 (voice-bible I3) → 살짝·가만히"],
  [/뉘엿뉘엿/, "뉘엿뉘엿 (voice-bible I3)"],
  [/길잡이/, "길잡이 (voice-bible I3)"],
  [/샛길/, "샛길 (voice-bible I3) → 작은 길"],
  [/맴돌/, "맴돌다 (voice-bible I3)"],
  [/머쓱/, "머쓱 (voice-bible I3)"],
  [/다급/, "다급 (voice-bible I3)"],
  // ② 편집장 반려 이력
  [/술렁이|술렁여|술렁였/, "술렁이다 (2026-07-20 반려 — 4-6세 어휘 아님)"],
  [/일렁이|일렁여|일렁였/, "일렁이다 (2026-07-20 반려 — 4-6세 어휘 아님)"],
  [/창턱/, "창턱 (2026-07-16 반려 → 창문 앞)"],
];
/** 어려울 가능성이 높은 패턴 — 프록시(리포트만). 오탐은 ALLOW로 뺀다. */
const HARD_HINT: Array<[RegExp, string]> = [
  [/[가-힣]{2}하게도|불구하고|~함으로써|에 의해/, "문어체"],
  [/안도|절망|고뇌|심상치|기색|여념|미묘|모종/, "추상 어휘"],
];
const ALLOW = /반짝|폴짝|살금|빙글|쫑긋|까르르/;

type Finding = { where: string; rule: string; detail: string; text: string; hard: boolean };

/**
 * [P1·P9는 이 린터에서 빼기로 했다 — 2026-07-20 실측 근거]
 * "서술어 없이 끝난 문장"을 어휘 규칙으로 잡으려 두 번 시도했다.
 *   1차(넓게): 오탐 427종 — 카드 라벨·정상 문장까지 전부 걸림.
 *   2차(좁게): 오탐 238종 — "울음소리가 들려!"의 "들려"를 서술어 아님으로 오판.
 * 한국어 2음절 서술어가 너무 흔해 형태소 분석 없이는 정밀도가 안 나온다.
 * **시끄러운 프록시는 없느니만 못하다** — 린터를 무시하게 만들기 때문이다.
 * → P1·P9는 judge와 편집장 몫으로 남긴다. 이 린터는 정밀한 것만 본다.
 */

const sentences = (s: string) => s.split(/(?<=[!?.…])\s*/).filter((x) => x.trim());
const tail = (s: string) => { const p = sentences(s); return p[p.length - 1] ?? s; };
/** 전환 감탄사 "어?" — **반드시 앵커가 있어야 한다.**
 *  앵커 없이 `/어[?!]/`로 쓰면 종결어미 `-었어!`·`-겠어?`까지 걸려 오탐이 된다
 *  (2026-08-03 실측: 계약 등급 15종이 전부 오탐, 진짜 위반 0건).
 *  감탄사는 문장 첫머리이거나 공백·따옴표·괄호 뒤에만 온다. */
const HOOK_EO = /(^|[\s"'“”(])어[?!]/;
const AUDIO = /소리|들려|들리|울음|훌쩍|낑낑|부스럭|속닥|노랫|조용/;
const VISUAL = /보여|보이|눈에 띄|반짝|빛나|깜빡|삐죽|꿈틀|움직여|숨었|기울어|놓여|매달려|닫혀|버둥/;
const mod = (s: string) => { const a = AUDIO.test(s), v = VISUAL.test(s);
  return a && v ? "both" : a ? "audio" : v ? "visual" : "neutral"; };

function lintPath(p: Path): Finding[] {
  const f: Finding[] = [];
  const at = (q: number) => `${p.theme}/시드${p.seed}${p.branch ? "B" : "A"}/Q${q}`;

  p.turns.forEach((t, i) => {
    const texts = [...t.say, t.question, ...t.cards.map((c) => c.display)];
    for (const text of texts) {
      for (const [re, why] of DENY) if (re.test(text))
        f.push({ where: at(t.q), rule: "P6 어휘", detail: why, text, hard: true });
      for (const [re, why] of HARD_HINT) if (re.test(text) && !ALLOW.test(text))
        f.push({ where: at(t.q), rule: "P6 어휘(추정)", detail: why, text, hard: false });
    }
    // P16 — 버블 사이 "어?" 중복 / P14 — 전환어 중복
    for (let k = 1; k < t.say.length; k++) {
      if (HOOK_EO.test(t.say[k - 1]) && /^어[?!]/.test(t.say[k]))
        f.push({ where: at(t.q), rule: "P16 어? 중복", detail: "직전 버블이 이미 어?로 전환", text: t.say[k], hard: true });
      if (/그런데|근데/.test(tail(t.say[k - 1])) && /^(그런데|근데)/.test(t.say[k]))
        f.push({ where: at(t.q), rule: "P14 전환어 중복", detail: "직전이 이미 전환어", text: t.say[k], hard: true });
    }
    // P15 — 턴 경계의 감각 일치. ⚠️ **모든 경계에 적용하면 오탐이다**(2026-07-20 실측):
    //   대부분의 경계는 "훅→발견"이 아니라 "선택→결과"라 감각이 달라도 정상이다.
    //     예) Q5 "앞이 안 보여!"(시각) → Q6 "첨벙첨벙! 물장구 소리에…"(청각) = 아이 선택의 결과. 정상.
    //   계약이 걸리는 건 직전 버블이 **정체를 감춘 채 약속만 던진** 경우뿐이다("어? 저쪽에 뭔가 ~").
    const prev = p.turns[i - 1];
    const promise = prev && (HOOK_EO.test(tail(prev.say[prev.say.length - 1]))
      || /뭔가|무슨|저쪽|저 앞|저기/.test(tail(prev.say[prev.say.length - 1])));
    if (prev && promise) {
      const h = mod(tail(prev.say[prev.say.length - 1])), y = mod(t.say[0]);
      if (h !== "neutral" && h !== "both" && y !== "neutral" && y !== "both" && h !== y)
        f.push({ where: at(t.q), rule: "P15 감각", detail: `훅=${h} → 버블=${y}`, text: t.say[0], hard: true });
    }
    // [P18 배경 모순 — 기계 검사 포기, 2026-07-20 실측]
    //   "이 시드 배경 아닌 배경어가 나오면 모순"으로 짜 봤으나:
    //     · 오탐 — "마법"(마법 테마 전반)·"나무"(어디에나 있음) 같은 일반 명사를 배경어로 오인
    //     · 미검출 — 정작 진짜 버그("깜깜 동굴"인데 "숲에 울려 퍼졌어")는 키가 1글자라 걸러짐
    //   배경어와 일반 명사를 가르는 건 사전이 아니라 장면 지식이다 → judge·편집장 몫.
    // P19 — 작별 대상의 선행사(P7의 기계 검사판). Q10 질문이 "X한테 인사할까?"라고 물으면
    //   X는 그 경로의 챗에 **이미 등장한 존재**여야 한다. 안 그러면 아이는 "쟤가 누구지?"가 된다.
    //   실제 원인은 두 갈래이고 둘 다 이 검사에 걸린다(2026-07-20 judge 4명 교차 확인):
    //     ① echoChat 축약이 뒤에서 참조할 정보절을 잘라냄 (P3 위반의 지연 발현)
    //     ② 엔딩 슬롯이 아이가 고르지 않은 분기의 캐릭터를 끌어옴
    if (t.q === 10) {
      const m = t.question.match(/([가-힣]{2,10}(?:\s[가-힣]{2,10})?)(?:한테|에게)/);
      if (m) {
        const who = m[1].replace(/^(우는|웃는|첫|저|그|이)\s*/, "");
        const before = p.turns.slice(0, 9).flatMap((x) => [...x.say, x.question, ...x.cards.map((c) => c.display)]).join(" ");
        // 2글자 이상 겹치면 등장한 것으로 본다(조사·수식 변형 흡수).
        const seenIt = who.length >= 2 && [...Array(who.length - 1)].some((_, k) => before.includes(who.slice(k, k + 2)));
        if (!seenIt)
          f.push({ where: at(10), rule: "P19 작별 대상 미등장", detail: `"${who}"가 Q1~Q9 챗에 없음`, text: t.question, hard: true });
      }
    }

    // P17 — 같은 턴 두 카드가 사실상 같은 문구
    const norm = (x: string) => x.replace(/^[^\p{L}\p{N}]+/u, "").replace(/[!?.…]+$/, "").trim();
    if (t.cards.length === 2 && norm(t.cards[0].display) === norm(t.cards[1].display))
      f.push({ where: at(t.q), rule: "P17 카드 중복", detail: "두 선택지가 같은 문구", text: t.cards[0].display, hard: true });
  });
  return f;
}

/**
 * 팔레트 문자열 **전수** 순회 — 경로 렌더가 못 보는 곳까지 본다.
 *
 * [왜 경로 렌더로는 부족한가 2026-08-03 실측]
 * `allPaths`는 all-A / all-B **극단 경로 48개**만 걷는다. 아이가 턴마다 섞어 고르면
 * 닿는 문장 중 상당수가 그 48경로에 안 나온다. 실제로 `살포시`(voice-bible I3 금지)가
 * `friendship.cs4.s0.result`에 살아 있었는데 DENY 게이트 적발이 **0건**이었다 —
 * 규칙이 틀린 게 아니라 **보는 범위가 좁았다.**
 * 그래서 DENY(계약 등급)만은 렌더가 아니라 저작 원본 전체에 건다.
 */
function* paletteStrings(node: unknown, ref = "", seen = new Set<unknown>()): Generator<{ ref: string; text: string }> {
  if (typeof node === "string") { yield { ref, text: node }; return; }
  if (!node || typeof node !== "object" || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) yield* paletteStrings(node[i], `${ref}[${i}]`, seen);
    return;
  }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === "id") continue; // 식별자는 아이가 보는 문장이 아니다
    yield* paletteStrings(v, ref ? `${ref}.${k}` : k, seen);
  }
}

const arg = process.argv[2] ?? "all";
const themes = arg === "all" ? Object.keys(PALETTES_V2) : [arg];
const paths = allPaths(themes);
const all = paths.flatMap(lintPath);
// 같은 문장이 여러 경로에 나오므로 (rule, text) 기준으로 접는다.
const seen = new Map<string, Finding & { n: number }>();
for (const x of all) {
  const k = `${x.rule}|${x.text}`;
  const hit = seen.get(k);
  if (hit) hit.n++; else seen.set(k, { ...x, n: 1 });
}
const rows = [...seen.values()].sort((a, b) => Number(b.hard) - Number(a.hard) || b.n - a.n);
const hard = rows.filter((r) => r.hard);

console.log(`\n경로 ${paths.length} · 턴 ${paths.length * 10} · 턴 경계 ${paths.length * 9}\n`);
for (const grp of [["🚨 계약 위반 (고쳐야 함)", hard], ["⚠️ 프록시 경고 (사람이 판단)", rows.filter((r) => !r.hard)]] as const) {
  console.log(`\n${grp[0]} — ${grp[1].length}종`);
  for (const r of grp[1].slice(0, 40))
    console.log(`  [${r.rule}] ${r.detail}  ×${r.n}경로  (${r.where} 외)\n     "${r.text}"`);
  if (grp[1].length > 40) console.log(`  … 외 ${grp[1].length - 40}종`);
}
// ── DENY 소스 전수 (렌더 밖까지) ──────────────────────────────────────────
const srcHits: Array<{ ref: string; text: string; why: string }> = [];
for (const theme of themes) {
  for (const { ref, text } of paletteStrings((PALETTES_V2 as Record<string, unknown>)[theme], theme)) {
    for (const [re, why] of DENY) if (re.test(text)) srcHits.push({ ref, text, why });
  }
}
console.log(`\n\n🚨 DENY 소스 전수 (48경로 밖 포함) — ${srcHits.length}건`);
for (const h of srcHits) console.log(`  [${h.why}]  ${h.ref}\n     "${h.text}"`);

// ── item ⊄ result (프록시) ────────────────────────────────────────────────
// 팔레트 주석의 계약: "item은 result에 실제 등장하는 명사(mustInclude 커버)".
// 문서에만 있고 코드가 안 봤다 — 워크북 편집이 result만 바꾸면 조용히 어긋난다(2026-08-03 실측 friendship 3건).
// **프록시로 둔다**: 어긋나도 `deriveGameStateV2`에 대안 텍스트 폴백이 있어 출력이 깨지진 않는다(계약 아님).
const itemMiss: string[] = [];
for (const theme of themes) {
  for (const [i, cs] of ((PALETTES_V2 as Record<string, { challengeSets?: Array<{ solutions?: Array<{ id: string; item: string; result?: string }> }> }>)[theme].challengeSets ?? []).entries()) {
    for (const s of cs.solutions ?? []) {
      const res = s.result ?? "";
      const toks = String(s.item).split(/\s+/).filter((t) => t.length >= 2);
      if (!(toks.length ? toks.some((t) => res.includes(t)) : res.includes(s.item)))
        itemMiss.push(`  ${s.id} (cs${i})\n     item="${s.item}" 인데 result에 없음: "${res}"`);
    }
  }
}
if (itemMiss.length) {
  console.log(`\n⚠️ item ⊄ result (프록시 — 콜백 소품이 결과문에 안 나옴) — ${itemMiss.length}건`);
  console.log(itemMiss.join("\n"));
}

console.log(`\n합계 — 계약 위반 ${hard.length}종 / 프록시 경고 ${rows.length - hard.length}종 / DENY 소스 ${srcHits.length}건 / item⊄result ${itemMiss.length}건`);
if (hard.length || srcHits.length) process.exitCode = 1;
