/**
 * check_theme_pipeline.ts — **한 테마를 끝까지 내려면 무엇이 남았는가**를 센다.
 *
 * ## 왜 만들었나 (2026-08-23)
 * 가족 8권을 한국어 → 그림 연출 → 영어 → 부록까지 끝냈는데, **그 절차가 아무 데도 안 적혀
 * 있었다.** 커밋 메시지와 내 머릿속에만 있었고, 다음 테마를 시작하는 사람(다음 세션의 나
 * 포함)은 무엇이 필요한지 다시 알아내야 한다.
 *
 * 그리고 더 나쁜 것 — **빠진 것이 조용하다.** 영어 부록 사전이 없는 테마는 영어를 골라도
 * 한국어 낱말로 조용히 떨어지고(`selectAppendixWords`), 미번역 산문도 한국어로 폴백한다
 * (`companionBook.ts`). 어느 쪽도 화면에 «빠졌다»고 안 뜬다. 그래서 **세는 자**를 둔다.
 *
 * ## 무엇을 세나 — 한 테마가 «끝났다»의 정의
 * 이 목록이 곧 절차다. 순서도 이 순서다(`docs/content/theme-pipeline.md`가 각 칸의 방법).
 *
 * ⚠️ **품질은 안 센다.** 파일이 있는지, 개수가 맞는지, 규격 이름인지만 본다 —
 *    «좋은 책인가»는 편집장과 judge의 몫이고, 그걸 이 자가 대신하면 통과가 거짓이 된다.
 *
 * ## 🔴 이 자가 아직 **못 세는 것** — 미리보기 티저 (2026-08-24 발견)
 * `previewTeaserProse.ts`는 «아이가 읽는 티저 텍스트»(파일 주석)인데 **언어 인자가 아예 없다**
 * (`deterministicTeaserProse({theme, variationSeed, goalOptionId, heroName})`). 그래서 영어를
 * 고른 가족 책도 **결제 전 티저는 한국어**로 뜬다 — 이 표가 family를 ✅로 부르는데도 그렇다.
 * 칸으로 세우지 **않은** 이유: 영어 저작이 0건이라 세우는 순간 family가 반쪽이 되어 `--strict`가
 * `npm run verify`를 통째로 막는다. 그리고 그 전에 결정이 하나 필요하다 —
 * **티저는 «책의 언어»인가 «결제 전 부모용 카피»인가**(부록이 그은 선: 아이가 노는 면은 그 책의
 * 언어, 부모가 조작·결제하는 면은 한국어). 결정이 나면 여기 칸을 하나 더 세운다. BACKLOG에 등재.
 *
 * 사용: node scripts/check_theme_pipeline.ts [--lang en] [--theme family] [--strict]
 *   기본은 **보고만** 한다(exit 0) — 미착수 테마가 많은 것은 결함이 아니라 진행 상태다.
 *   `--strict`는 «시작한 테마가 절반만 되어 있으면» 실패한다(반쪽이 라이브로 새는 것을 막는다).
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { PROSE_FILE_RE } from "./bookProseFiles.ts";
import { PAGE_ANCHORS } from "../supabase/functions/_shared/pipeline/storyStructure.ts";

const THEMES = ["family", "adventure", "friendship", "growth", "magic", "nature"] as const;
const BOOKS_PER_THEME = 8;          // 4배경 × 2분기
const DIR = "docs/content/book-prose-candidates";

const argv = process.argv.slice(2);
const arg = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
const lang = arg("--lang") ?? "en";
const onlyTheme = arg("--theme");
const strict = argv.includes("--strict");

interface Row { theme: string; ko: number; koStray: string[]; koOther: string[]; translated: number; enOther: string[]; palette: number; extras: boolean; appendix: number; }

/** 그 테마의 한국어 저작본. 규격 이름(`<theme>-s<0-3><A|B>-<장수>p.json`)만 센다 — 자[尺]는 `bookProseFiles`. */
/**
 * 진행 칸은 **라이브 계약 장수**로 센다. 「규격 밖」은 *아무 장수도 아닌* 이름만 가리킨다.
 *
 * 🔴 왜 (10장 전환 · 2026-08-30): 두 벌 병존에서는 **설계된 다른 장수의 후보가 옆에 사는 것이
 *    정상**이다(Phase 3가 10쪽을 저작하는 동안 라이브는 15쪽). 그걸 「규격 밖」으로 막으면
 *    `--strict`가 붉어져 **저작을 시작하는 순간 verify가 죽는다.** 반대로 `nature-s0A-v5.json`
 *    처럼 장수를 아예 안 밝힌 이름은 여전히 «게이트·생성기가 못 읽는» 진짜 사고다.
 *    설계된 장수 = `PAGE_ANCHORS`의 키(골격이 있는 장수만 «설계됐다»고 본다).
 */
const DESIGNED_COUNTS = new Set(Object.keys(PAGE_ANCHORS).map(Number));
function koBooks(theme: string): { count: number; stray: string[]; other: string[] } {
  const all = readdirSync(DIR).filter((f) => f.startsWith(`${theme}-`) && f.endsWith(".json"));
  const ok = PROSE_FILE_RE;
  const declared = (f: string) => Number(f.match(/-(\d+)p\.json$/)?.[1] ?? 0);
  return {
    count: all.filter((f) => ok.test(f)).length,
    stray: all.filter((f) => !ok.test(f) && !DESIGNED_COUNTS.has(declared(f))),
    other: all.filter((f) => !ok.test(f) && DESIGNED_COUNTS.has(declared(f))),
  };
}

const src = {
  extras: existsSync("supabase/functions/_shared/prompts/companionSceneExtras.ts")
    ? readFileSync("supabase/functions/_shared/prompts/companionSceneExtras.ts", "utf8") : "",
  appendix: existsSync("src/lib/appendix/wordDictionaryEn.ts")
    ? readFileSync("src/lib/appendix/wordDictionaryEn.ts", "utf8") : "",
  /* [구멍 메움 2026-08-24] 산문만 세면 «✅ 8/8 번역»인데 **제목·요약·카드 조각이 한국어**인
     책이 나간다 — 그 셋은 팔레트에서 오고 별도 파일에 산다. 정확히 이 게이트가 막으려던
     «반쪽이 조용하다»라 산문과 같은 자리에서 센다. 생성기 = gen_palette_i18n.ts. */
  palette: existsSync("supabase/functions/_shared/prompts/companionPaletteI18n.ts")
    ? readFileSync("supabase/functions/_shared/prompts/companionPaletteI18n.ts", "utf8") : "",
};

const rows: Row[] = THEMES.filter((t) => !onlyTheme || t === onlyTheme).map((theme) => {
  const ko = koBooks(theme);
  const langDir = `${DIR}/${lang}`;
  /** 번역본도 한국어와 **같은 자**로 센다 — 라이브 장수만 «번역됨»이고, 설계된 다른 장수(10쪽 저작 중)는
   *  «전환 중 — 정상»이다. 2026-08-31 실측: 영어 10쪽 첫 권을 넣자 `family 9/8`이 되어 `--strict`가
   *  «반쪽»으로 verify를 죽였다 — 한국어 쪽이 2026-08-30에 겪은 것과 같은 병. */
  const enAll = existsSync(langDir)
    ? readdirSync(langDir).filter((f) => f.startsWith(`${theme}-`) && f.endsWith(".json")) : [];
  const declaredEn = (f: string) => Number(f.match(/-(\d+)p\.json$/)?.[1] ?? 0);
  const translated = enAll.filter((f) => PROSE_FILE_RE.test(f)).length;
  const enOther = enAll.filter((f) => !PROSE_FILE_RE.test(f) && DESIGNED_COUNTS.has(declaredEn(f)));
  return {
    theme,
    ko: ko.count,
    koStray: ko.stray,
    koOther: ko.other,
    translated,
    enOther,
    /** 팔레트 i18n — 그 테마 키(`"family.play.0"` 꼴)가 몇 개인가. 0이면 제목·카드 조각이 한국어로 나간다.
     *  ⚠️ **바닥선은 없다 — «0이 아니면 통과»다**(검수 지적 2026-08-24). 그래서 누가 절반을 지워도
     *     이 자는 ✅라고 말한다. 바닥선을 안 건 이유: 테마마다 카드 수가 달라 한 숫자로 못 잠그고,
     *     지금 표본이 family 하나뿐이라 잠글 값의 근거가 없다. 두 번째 테마가 끝나면 그때 정한다. */
    palette: (src.palette.match(new RegExp(`"${theme}\\.`, "g")) ?? []).length,
    /** 조연 등재 — 그 테마 이름이 표에 있는가(`FAMILY_S2_B_EXTRAS` 같은 상수). */
    extras: new RegExp(theme, "i").test(src.extras),
    /** 부록 그 언어 사전 — `"<theme>/배경"` 키가 몇 개인가(4배경이 목표). */
    appendix: (src.appendix.match(new RegExp(`"${theme}/`, "g")) ?? []).length,
  };
});

const mark = (ok: boolean, partial = false) => (ok ? "✅" : partial ? "◐" : "·");
console.log(`테마 파이프라인 — 언어 ${lang}\n`);
console.log("  테마         한국어  그림연출  번역   팔레트  부록사전");
for (const r of rows) {
  console.log(
    `  ${r.theme.padEnd(11)} ${mark(r.ko === BOOKS_PER_THEME)} ${String(r.ko).padStart(2)}/8` +
    `   ${mark(r.extras).padStart(4)}` +
    `     ${mark(r.translated === BOOKS_PER_THEME, r.translated > 0)} ${String(r.translated).padStart(2)}/8` +
    `  ${mark(r.palette > 0)} ${String(r.palette).padStart(3)}` +
    `   ${mark(r.appendix === 4, r.appendix > 0)} ${r.appendix}/4` +
    (r.koOther.length ? `   ◐ 다른 장수 후보 ${r.koOther.length}건(전환 중 — 정상)` : "") +
    (r.enOther.length ? ` · ${lang} ${r.enOther.length}건` : "") +
    (r.koStray.length ? `   ⚠️ 규격 밖 파일: ${r.koStray.join(", ")}` : ""),
  );
}

const done = rows.filter((r) => r.ko === BOOKS_PER_THEME && r.extras && r.translated === BOOKS_PER_THEME && r.palette > 0 && r.appendix === 4);
/**
 * «시작했다»에서 **팔레트 i18n은 뺀다** (2026-09-01).
 *
 * 이 게이트가 막는 것은 «반쪽이 라이브로 새는 것»이다. 그런데 팔레트만 옮긴 상태는 이제 **못 샌다** —
 * 조립부가 «그 언어 산문이 있는 권»에서만 그 언어를 쓰도록 바뀌었다(`companionBook.ts`의 `bookLang`,
 * 테스트 `langFallbackWhole.test.ts`가 48경로 전수로 잠근다). 전에는 산문이 한국어로 폴백해도 카드
 * 조각만 영어로 들어가 **한 쪽에 두 언어가 섞였고**, 그때 이 열을 «시작»으로 세는 것이 옳았다.
 *
 * 🔴 자를 느슨하게 한 것이 아니라 **재던 위험이 사라진 것**이다 — 위 테스트가 없어지면 이 예외도
 *    함께 되돌려야 한다. 나머지 열(그림연출·번역·부록)은 그대로 «시작»으로 센다.
 */
const started = rows.filter((r) => !done.includes(r) && (r.extras || r.translated > 0 || r.appendix > 0));
console.log(`\n  끝난 테마 ${done.length}/${rows.length}${done.length ? ` (${done.map((r) => r.theme).join(", ")})` : ""}`);
if (started.length) console.log(`  🔴 시작했는데 안 끝난 테마 ${started.length}: ${started.map((r) => r.theme).join(", ")}`);
console.log(`\n  다음 칸을 채우는 법 = docs/content/theme-pipeline.md`);

/**
 * `--strict`는 **반쪽**만 막는다.
 * 미착수(전부 비어 있음)는 결함이 아니라 «아직 안 했다»이고, 그걸 실패로 만들면
 * 이 게이트가 늘 붉어서 아무도 안 본다. 반쪽은 다르다 — 라이브에서 조용히 폴백한다.
 */
const strayThemes = rows.filter((r) => r.koStray.length);
if (strict && (started.length || strayThemes.length)) {
  if (started.length) console.error(`\n❌ 반쪽인 테마가 있다 — 라이브에서 조용히 한국어로 폴백한다.`);
  if (strayThemes.length) console.error(`❌ 규격 밖 파일 — 게이트·생성기가 못 읽는다: ${strayThemes.flatMap((r) => r.koStray).join(", ")}`);
  process.exit(1);
}
