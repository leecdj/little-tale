/**
 * gen_freewrite_en_brief.ts — 재저작 채택본의 영어판 브리핑 8권 생성.
 *
 *   npx tsx scripts/gen_freewrite_en_brief.ts <theme> <후보디렉토리> [출력디렉토리]
 *
 * 한국어를 고치면 영어도 한 쌍이다 — `check_en_consistency`가 **같은 한국어 줄은 같은 영어 줄**을
 * 요구하고(모험 8권의 「우리가 찾았다!」가 `We found it!`/`We got it!`으로 갈려 있던 사고),
 * 쪽별 줄 수도 1:1이어야 짝이 맞는다. 그래서 이 브리핑은 **코퍼스 정본 줄 지도**를 싣는다 —
 * 다른 책에서 이미 한 가지로 번역된 줄은 그대로 베끼게 한다.
 *
 * 🔴 **영어 후보도 한국어와 똑같이 `check_book_prose --file` 게이트를 태운다**
 * (2026-09-23 reviewer FAIL): 줄 정합 검증기만 믿었더니 «주인 없는 They» 차단 2건이
 * 생성물까지 구워졌다. `npm run verify`도 `en-consistency`도 그 규칙을 보지 않는다.
 * 검사는 `scripts/validate_freewrite_en.ts`가 한다.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { EN_DISTINCTIVE } from "../src/lib/appendix/wordDictionaryEn.ts";
import { listProseFiles, BOOK_PROSE_DIR } from "./bookProseFiles.ts";
import { paletteV2For } from "../supabase/functions/_shared/prompts/companionPalette.ts";

const THEME = process.argv[2];
const CAND = process.argv[3];
if (!THEME || !CAND) {
  console.error("사용: npx tsx scripts/gen_freewrite_en_brief.ts <theme> <후보디렉토리> [출력디렉토리]");
  process.exit(1);
}
const OUT = process.argv[4] ?? `/tmp/freewrite-${THEME}-en-brief`;
mkdirSync(OUT, { recursive: true });
const REPO_EN = `${BOOK_PROSE_DIR}/en`;

/**
 * 코퍼스 정본 지도 — 한 한국어 줄에 영어가 **하나뿐인** 것만 싣는다(갈린 줄은 강제하지 않는다).
 *
 * 🔴 **재저작 중인 테마는 정본의 재료가 될 수 없다**(2026-10-05 실사고).
 * 지도는 라이브 한국어와 라이브 영어를 **같은 쪽·같은 줄 번호로** 짝지어 만든다. 그런데
 * 한국어를 먼저 승격하고 이 생성기를 돌리면, 그 테마만 「**새** 한국어 ↔ **옛** 영어」가 짝이 되어
 * 지도가 통째로 틀린다 — 그리고 브리핑은 그것을 「반드시 이 영어를 그대로 쓰세요」로 넘긴다.
 * 우정 라운드에서 실제로 그렇게 됐고(이음말 어긋남 12건 + 조용히 밀린 줄들), 모험 라운드는
 * 승격 **전에** 뽑아서 깨끗했다 — 즉 **결과가 명령 순서에 달려 있었다.**
 * 순서에 안 흔들리게, 지금 재저작하는 테마는 재료에서 뺀다.
 */
const canon = new Map<string, string>();
{
  const diverged = new Set<string>();
  for (const f of listProseFiles(REPO_EN, 10)) {
    if (f.startsWith(`${THEME}-`)) continue;   // 이 테마는 지금 한·영이 어긋나 있을 수 있다
    const ko = JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${f}`, "utf8")).pages as string[];
    const en = JSON.parse(readFileSync(`${REPO_EN}/${f}`, "utf8")).pages as string[];
    for (let p = 0; p < Math.min(ko.length, en.length); p++) {
      const kl = ko[p].split("\n"), el = en[p].split("\n");
      if (kl.length !== el.length) continue;
      for (let i = 0; i < kl.length; i++) {
        if (diverged.has(kl[i])) continue;
        const prev = canon.get(kl[i]);
        if (prev === undefined) canon.set(kl[i], el[i]);
        else if (prev !== el[i]) { canon.delete(kl[i]); diverged.add(kl[i]); }
      }
    }
  }
}

const backgrounds = (paletteV2For(THEME) as any).backgrounds.map((b: any) => b.label ?? b) as string[];
for (let seed = 0; seed < 4; seed++) {
  for (const bi of [0, 1] as const) {
    const key = `${THEME}-s${seed}${bi === 0 ? "A" : "B"}`;
    const candFile = `${CAND}/${key}.json`;
    if (!existsSync(candFile)) { console.log(`— ${key}: 후보 없음`); continue; }
    const cand = JSON.parse(readFileSync(candFile, "utf8"));
    const oldEn = JSON.parse(readFileSync(`${REPO_EN}/${key}-10p.json`, "utf8"));
    const enWords = ((EN_DISTINCTIVE as any)[`${THEME}/${backgrounds[seed]}`] ?? [])
      .filter((e: any) => e.branch == null || e.branch === bi)
      .map((e: any) => e.word) as string[];
    const lines: string[] = [];
    for (const pg of cand.pages as string[]) {
      for (const line of pg.split("\n")) {
        const hit = canon.get(line);
        if (hit) lines.push(`  "${line}"  →  "${hit}"`);
      }
    }

    const brief = `[역할] 당신은 4~8세 그림책의 영어 번역 작가입니다. 부모가 소리 내어 읽어 주는 read-aloud 영어로, 아래 한국어 새 판의 재미(유머·긴장·리듬)를 살려 영어판을 만드세요.

[한국어 새 판 — 이것을 번역합니다]
${JSON.stringify({ pages: cand.pages }, null, 2)}

[기존 영어판 — 문체 참고용(구판 이야기라 그대로 쓰면 안 됩니다. 목소리·관례만 배우세요)]
${JSON.stringify({ pages: oldEn.pages }, null, 2)}

[반드시 지킬 것 — 기계 검사가 차단합니다]
1. 쪽 수 10, 그리고 **각 쪽의 줄 수가 한국어 판과 정확히 같아야** 합니다. i번째 줄 = 한국어 i번째 줄의 번역.
2. 토큰은 그대로: %PLAY_ACT% %APPROACH_ACT% %OBSTACLE_ACT% %MID_ACT% %SOL1_ACT% %CELEBRATE_ACT%를 같은 줄에 유지. %SOL1_ACT%는 그 줄에 홀로. 한국어의 {주인공:이가}·{주인공:이는}·{주인공:을를} 등은 영어에서 전부 bare {주인공} 으로(문장에 맞게 배치). %HELPER_가%·%HELPER_와%는 영어에서 %HELPER% 로.
3. 코퍼스 정본 줄 — 아래 한국어 줄이 나오면 **반드시 이 영어를 그대로** 사용하세요(다른 책들과 한 글자도 달라지면 안 됩니다):
${lines.length ? lines.join("\n") : "  (해당 없음)"}
4. 영어 부록 낱말 ${enWords.length}개가 본문 어딘가에 살아 있어야 합니다: ${enWords.join(" · ")}
5. 🔴 **주인 없는 They 금지**: 그 쪽에서 아무도 이름으로 불리지 않았는데 They로 문장을 열면 차단됩니다
   (다섯 살에게 they는 «여럿»이고 누구인지 보이지 않습니다). 쪽의 첫 줄은 「{주인공} and %HELPER% …」나
   「The two of them …」처럼 배우를 세우고, 그 뒤의 they는 그 줄이 받쳐 줍니다.
6. 표기: 굽은 따옴표 “ ” 와 아포스트로피 ’ 사용. 각 줄은 대문자로 시작(토큰·따옴표로 시작하는 줄 제외). 대시(—) 금지.
7. 이음말 정합: 한국어가 「그때·그러자·하지만」으로 이으면 영어도 이어야 하고, **한국어에 없는데 영어만 Then·But·And로 잇지 마세요**(게이트가 양방향으로 봅니다).
8. 어휘는 4~8세 read-aloud 수준의 쉬운 영어. 의성어는 영어 그림책 관례(Squelch!·Rustle!·Pop! 등)로.

[출력 형식]
JSON 객체 하나만: {"pages": ["...10개..."]} — 줄바꿈은 \\n. 다른 텍스트 없이.`;
    writeFileSync(`${OUT}/${key}.txt`, brief);
    console.log(`${key} — 정본 줄 ${lines.length} · EN 낱말 ${enWords.length}`);
  }
}
console.log(`\n영어 브리핑 → ${OUT}`);
