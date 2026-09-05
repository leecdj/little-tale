/**
 * check_en_appendix.ts — **영어 부록 낱말이 그 책에 실제로 있는가.**
 *
 * ## 왜 생겼나 (검수 2026-09-05)
 * 부록은 아이에게 «이 책 전용 낱말 다섯»이라고 말한다. 영어책에서는 그 다섯 중
 * **47/240(19.6%)이 그 책에 없다.** 한국어는 같은 자로 0이다 — 2026-09-01에 「범용어」
 * 칸(«어느 책에나 있겠지»)을 버렸기 때문이고, 영어는 그 칸을 아직 쓴다.
 * 그리고 **그것을 재는 자가 없었다.** 이 파일이 그 자다.
 *
 * ## 왜 `*.test.ts`가 아니라 스크립트인가
 * `.husky/pre-commit`이 `npm test`를 돌리고 `node --test`는 하위 폴더의 `*.test.ts`를 전부 자동으로 줍는다.
 * 이 자는 **빨간 채로 태어나야** 하는데(측정이 곧 기준선이다) 테스트로 만들면 커밋이 안 되고
 * `--no-verify`는 금지다. 같은 길을 간 선례가 있다 — `check_child_korean.ts`.
 * 초록이 되면 `npm run verify` + `*.test.ts` 양쪽에 건다(계획 Phase 5).
 *
 * ## 재는 것 — 다섯 자
 *  1. 범용 칸이 없다            (`role: "universal"` 0건)
 *  2. 표제어 실재               (배경 풀의 모든 표제어가 그 책 산문에 있다)
 *  3. 아이가 받는 다섯이 그 책에  (**세 호출 경로 전부**)
 *  4. 운 보장                   (다섯 중 운 가족을 가진 낱말 ≥ 1 — 3장이 운 놀이다)
 *  5. 한국어 강등 0             (`appendixWordLanguage() === "en"`)
 *
 * ## 🔴 세 호출 경로를 다 도는 이유
 * 라이브가 부르는 방식이 하나가 아니다. 한 방식만 재면 그 자는 아이가 실제로 받는 것을
 * 못 본다 — `wordArt.test.ts`가 같은 종류의 결함을 두 번 고쳤다.
 *   ⓐ 본문 없이 `branch:0`  — `PreviewStory` **로딩 중**(`whole`이 아직 undefined). 풀이 그대로 나온다
 *   ⓑ `branch:0` + 본문     — `PreviewStory`(스키마에 분기가 없어 언제나 0)
 *   ⓒ `branch:b` + 본문     — `SampleBookViewer`(샘플 책은 분기를 안다)
 *
 *   node scripts/check_en_appendix.ts          # 사람이 읽는 보고 + 종료코드
 */
import {
  appendixThemes,
  appendixBackgroundsFor,
} from "../src/lib/appendix/wordDictionary.ts";
import {
  EN_DISTINCTIVE,
  EN_UNIVERSAL,
  enDistinctiveWordsFor,
} from "../src/lib/appendix/wordDictionaryEn.ts";
import {
  selectAppendixWords,
  appendixWordLanguage,
} from "../src/lib/appendix/selectAppendixWords.ts";
import { isPlayableRime } from "../src/lib/appendix/rimeBank.ts";
import { enLiveProse } from "../src/lib/appendix/enProse.ts";

/**
 * 그 낱말이 **그 책에 있는가** — 이 자의 핵심 판정어.
 *
 * ## ① 낱말 경계를 본다 (`includes` 금지)
 * 한국어에서는 `includes`가 옳았다 — 조사가 낱말 **뒤에** 붙으므로 「진흙탕」은
 * 「진흙탕에」 안에서 온전하다. 영어는 부분문자열이 **딴 낱말**을 문다. 실측:
 *   `cry` ⊂ **crystal** · `bug` ⊂ **ladybug** · `toe` ⊂ **tiptoe** · `sand` ⊂ **sandbox**
 * 이걸 놓치면 그 넷은 어느 Phase도 안 건드려 최종 「0/240」에도 그대로 남는다.
 *
 * ## ② 복수형·과거형은 «있다»로 센다 [편집장 결정 2026-09-05 · 안 B]
 * 굴절이 다 나쁜 게 아니다 — `toe`의 증거 문장 「A fish swam between …'s **toes**.」는
 * 멀쩡하다. 반면 `mud`의 증거 문장 「The path across was all **muddy**.」는 거짓이다
 * (`bookQuoteFor`가 그 문장을 뽑아 화면에 띄우고 읽어 준다 — 언어 가드 없음).
 * 편집장이 그은 선이 정확히 그 사이를 지난다: **복수형과 과거형만** 같은 낱말로 본다.
 *   허용   toes · whispered · footsteps · counted · dripped · sleeves
 *   불허   muddy · crunchy · bumpy (형용사화) · crystal · ladybug · sandbox (딴 낱말)
 * ⚠️ `-ing`·`-ly`·`-er`는 **안 센다.** 편집장이 지정한 것은 복수형·과거형 둘뿐이다.
 *
 * 대소문자는 안 가린다 — 줄머리 대문자화(`finish()`)가 판정을 뒤집으면 안 된다.
 * ⚠️ 런타임 매처 둘(`inThisBook`·`bookQuoteFor`)은 **대소문자를 구분**한다. 그래서 이 자가
 *    초록이어도 런타임이 못 찾는 자리가 남을 수 있다(오늘 5건, 전부 범용어 → Phase 1에 소멸).
 */
export function inBook(prose: string, word: string): boolean {
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const b = esc(word);
  const last = word.slice(-1);
  const forms = [b, `${b}s`, `${b}es`, `${b}ed`, `${b}d`];
  /* 자음 + y → ies (`bunny` → `bunnies`) */
  if (/[^aeiou]y$/i.test(word)) forms.push(`${esc(word.slice(0, -1))}ies`);
  /* 단모음 + 단자음 → 자음 중복 + ed (`drip` → `dripped`) */
  if (/[aeiou][bcdfghjklmnpqrstvwxz]$/i.test(word)) forms.push(`${b}${last}ed`);
  return new RegExp(`\\b(${forms.join("|")})\\b`, "i").test(prose);
}

/** 한 경로 = (테마, 배경, 시드, 분기) + 그 책 산문. */
export interface EnPath {
  theme: string;
  bg: string;
  seed: number;
  branch: 0 | 1;
  prose: string;
  /** 보고에 찍는 이름 — `nature/s1A` */
  tag: string;
}

/** 저작된 영어 경로 전부. 산문이 없는 경로는 빠진다. */
export function enPaths(): EnPath[] {
  const out: EnPath[] = [];
  for (const theme of appendixThemes()) {
    const bgs = appendixBackgroundsFor(theme);
    for (let seed = 0; seed < bgs.length; seed++) {
      for (const branch of [0, 1] as const) {
        const prose = enLiveProse(theme, bgs[seed], seed, branch);
        if (!prose) continue;
        out.push({
          theme,
          bg: bgs[seed],
          seed,
          branch,
          prose,
          tag: `${theme}/s${seed}${branch ? "B" : "A"}`,
        });
      }
    }
  }
  return out;
}

/** 세 호출 경로. `branch`는 선택기에 넘길 값이고 `p.branch`는 그 책의 진짜 분기다. */
const CALL_SHAPES = [
  { key: "ⓐ", label: "본문 없이 branch:0 (PreviewStory 로딩 중)", withProse: false, liveBranch: false },
  { key: "ⓑ", label: "branch:0 + 본문 (PreviewStory)", withProse: true, liveBranch: false },
  { key: "ⓒ", label: "branch:b + 본문 (SampleBookViewer)", withProse: true, liveBranch: true },
] as const;

function setFor(p: EnPath, shape: (typeof CALL_SHAPES)[number]) {
  return selectAppendixWords({
    theme: p.theme,
    background: p.bg,
    branch: shape.liveBranch ? p.branch : 0,
    language: "en",
    prose: shape.withProse ? p.prose : undefined,
  });
}

export interface GateResult {
  name: string;
  ok: boolean;
  /** 사람이 읽는 한 줄 요약 */
  summary: string;
  /** 빨간 항목들 — 최대 몇 개만 찍는다 */
  detail: string[];
}

/** 자 1 — 「범용」 칸이 없다. ⚠️ 배경 풀 안에 남아 있어도 잡아야 한다. */
export function gateNoUniversal(): GateResult {
  const all = [...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL];
  const bad = all.filter((e) => e.role === "universal");
  return {
    name: "1. 범용 칸이 없다",
    ok: bad.length === 0,
    summary: `role:"universal" ${bad.length}건`,
    detail: bad.slice(0, 8).map((e) => `${e.id}(${e.word})`),
  };
}

/** 자 2 — 배경 풀의 모든 표제어가 그 책 산문에 있다(= 제거 대상). */
export function gateHeadwordsAlive(paths: EnPath[]): GateResult {
  let dead = 0;
  const badPaths: string[] = [];
  for (const p of paths) {
    const miss = enDistinctiveWordsFor(p.theme, p.bg, p.branch).filter(
      (e) => !inBook(p.prose, e.word),
    );
    dead += miss.length;
    if (miss.length) badPaths.push(`${p.tag}(${miss.length})`);
  }
  return {
    name: "2. 표제어가 그 책 산문에 실재",
    ok: dead === 0,
    summary: `제거 대상 ${dead}표제어 · ${badPaths.length}/${paths.length} 경로`,
    detail: badPaths.slice(0, 10),
  };
}

/** 자 3 — 아이가 받는 다섯이 전부 그 책에 있다. 세 호출 경로 전부. */
export function gateFiveInBook(paths: EnPath[]): GateResult {
  const lines: string[] = [];
  let allOk = true;
  for (const shape of CALL_SHAPES) {
    let words = 0;
    let miss = 0;
    const badPaths: string[] = [];
    let nulls = 0;
    for (const p of paths) {
      const set = setFor(p, shape);
      /* 🔴 세어서 찍는다 — `null`은 «그 경로에 부록이 안 붙는다»는 뜻이라 위반 0으로 읽히면
         회귀가 무증상이 된다. 풀을 깎는 Phase 3에서 정확히 이 축이 눌린다. */
      if (!set) { nulls++; continue; }
      const gone = set.all.filter((w) => !inBook(p.prose, w.word));
      words += set.all.length;
      miss += gone.length;
      if (gone.length) badPaths.push(p.tag);
    }
    if (miss) allOk = false;
    if (nulls) allOk = false;
    lines.push(
      `${shape.key} ${miss}/${words} · 어긋난 경로 ${badPaths.length}/${paths.length}` +
        (nulls ? ` · 🔴 세트 없음 ${nulls}` : "") +
        `  — ${shape.label}`,
    );
  }
  return {
    name: "3. 아이가 받는 다섯이 그 책에 있다",
    ok: allOk,
    summary: lines[0].split("—")[0].trim() + " …(세 경로)",
    detail: lines,
  };
}

/**
 * 자 4 — 다섯 중 운 가족을 가진 낱말이 하나 이상(3장이 운 놀이다).
 *
 * 🔴 **세 호출 경로를 전부 본다** — 자 3과 같은 이유다. 오늘은 세 경로의 답이 같지만,
 *    재매핑이 풀 크기를 바꾸면 `pick()`의 보폭이 바뀌어 ⓑ·ⓒ의 다섯이 갈라진다.
 *    한 경로만 재는 자는 그때 눈을 감는다.
 */
export function gateRimePlayable(paths: EnPath[]): GateResult {
  const lines: string[] = [];
  let allOk = true;
  for (const shape of CALL_SHAPES) {
    const bad: string[] = [];
    for (const p of paths) {
      const set = setFor(p, shape);
      if (set && !set.all.some((w) => isPlayableRime(w.rime))) bad.push(p.tag);
    }
    if (bad.length) allOk = false;
    lines.push(`${shape.key} 운 없는 경로 ${bad.length}/${paths.length}${bad.length ? " — " + bad.slice(0, 6).join(" ") : ""}`);
  }
  return {
    name: "4. 3장(운 모으기)이 선다",
    ok: allOk,
    summary: lines.map((l) => l.split(" — ")[0]).join(" · "),
    detail: lines,
  };
}

/**
 * 자 5 — 한국어로 강등되지 않는다.
 *
 * 🔴 **이 자가 없으면 오진한다.** 강등된 경로는 한국어 낱말을 받으므로 영어 산문 대조에서
 *    전부 빨갛게 나온다 — 원인이 「낱말이 그 책에 없다」로 뒤바뀐다.
 *    강등은 `isEnglishSet()`이 «분기 풀 ≥ 5 − EN_UNIVERSAL_COUNT»를 못 넘을 때 일어난다.
 */
export function gateNoKoreanFallback(paths: EnPath[]): GateResult {
  const bad: string[] = [];
  for (const p of paths) {
    for (const branch of [0, p.branch] as const) {
      const lang = appendixWordLanguage({
        theme: p.theme,
        background: p.bg,
        branch,
        language: "en",
      });
      if (lang !== "en") bad.push(`${p.tag}(branch:${branch})`);
    }
  }
  return {
    name: "5. 한국어로 강등되지 않는다",
    ok: bad.length === 0,
    summary: `강등 ${bad.length}건`,
    detail: [...new Set(bad)].slice(0, 10),
  };
}

export function runGates(): GateResult[] {
  const paths = enPaths();
  return [
    gateNoUniversal(),
    gateHeadwordsAlive(paths),
    gateFiveInBook(paths),
    gateRimePlayable(paths),
    gateNoKoreanFallback(paths),
  ];
}

function main() {
  const paths = enPaths();
  const results = runGates();

  console.log(`\n영어 부록 낱말 정합 — 저작된 경로 ${paths.length}개\n`);
  for (const r of results) {
    console.log(`${r.ok ? "✅" : "🔴"} ${r.name} — ${r.summary}`);
    for (const d of r.detail) console.log(`      ${d}`);
  }

  const red = results.filter((r) => !r.ok);
  if (red.length === 0) {
    console.log("\n✅ 다섯 자 전부 통과 — 아이가 받는 영어 낱말은 전부 그 책의 낱말이다\n");
    return;
  }
  console.log(
    `\n🔴 ${red.length}/${results.length} 자가 빨갛다 — 계획 = docs/superpowers/plans/2026-09-05-en-appendix-prose-alignment.md\n`,
  );
  process.exitCode = 1;
}

/** 임포트만으로는 안 돈다 — 스크립트로 불렀을 때만(검수 중 실사고 방지). */
if (import.meta.url === `file://${process.argv[1]}`) main();
