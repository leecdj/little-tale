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
 * 사용: node scripts/check_theme_pipeline.ts [--lang en] [--theme family] [--strict]
 *   기본은 **보고만** 한다(exit 0) — 미착수 테마가 많은 것은 결함이 아니라 진행 상태다.
 *   `--strict`는 «시작한 테마가 절반만 되어 있으면» 실패한다(반쪽이 라이브로 새는 것을 막는다).
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";

const THEMES = ["family", "adventure", "friendship", "growth", "magic", "nature"] as const;
const BOOKS_PER_THEME = 8;          // 4배경 × 2분기
const DIR = "docs/content/book-prose-candidates";

const argv = process.argv.slice(2);
const arg = (flag: string) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
const lang = arg("--lang") ?? "en";
const onlyTheme = arg("--theme");
const strict = argv.includes("--strict");

interface Row { theme: string; ko: number; koStray: string[]; translated: number; extras: boolean; appendix: number; }

/** 그 테마의 한국어 저작본. 규격 이름(`<theme>-s<0-3><A|B>-15p.json`)만 센다. */
function koBooks(theme: string): { count: number; stray: string[] } {
  const all = readdirSync(DIR).filter((f) => f.startsWith(`${theme}-`) && f.endsWith(".json"));
  const ok = /^[a-z]+-s[0-3][AB]-15p\.json$/;
  return { count: all.filter((f) => ok.test(f)).length, stray: all.filter((f) => !ok.test(f)) };
}

const src = {
  extras: existsSync("supabase/functions/_shared/prompts/companionSceneExtras.ts")
    ? readFileSync("supabase/functions/_shared/prompts/companionSceneExtras.ts", "utf8") : "",
  appendix: existsSync("src/lib/appendix/wordDictionaryEn.ts")
    ? readFileSync("src/lib/appendix/wordDictionaryEn.ts", "utf8") : "",
};

const rows: Row[] = THEMES.filter((t) => !onlyTheme || t === onlyTheme).map((theme) => {
  const ko = koBooks(theme);
  const langDir = `${DIR}/${lang}`;
  const translated = existsSync(langDir)
    ? readdirSync(langDir).filter((f) => f.startsWith(`${theme}-`) && f.endsWith(".json")).length : 0;
  return {
    theme,
    ko: ko.count,
    koStray: ko.stray,
    translated,
    /** 조연 등재 — 그 테마 이름이 표에 있는가(`FAMILY_S2_B_EXTRAS` 같은 상수). */
    extras: new RegExp(theme, "i").test(src.extras),
    /** 부록 그 언어 사전 — `"<theme>/배경"` 키가 몇 개인가(4배경이 목표). */
    appendix: (src.appendix.match(new RegExp(`"${theme}/`, "g")) ?? []).length,
  };
});

const mark = (ok: boolean, partial = false) => (ok ? "✅" : partial ? "◐" : "·");
console.log(`테마 파이프라인 — 언어 ${lang}\n`);
console.log("  테마         한국어  그림연출  번역   부록사전");
for (const r of rows) {
  console.log(
    `  ${r.theme.padEnd(11)} ${mark(r.ko === BOOKS_PER_THEME)} ${String(r.ko).padStart(2)}/8` +
    `   ${mark(r.extras).padStart(4)}` +
    `     ${mark(r.translated === BOOKS_PER_THEME, r.translated > 0)} ${String(r.translated).padStart(2)}/8` +
    `  ${mark(r.appendix === 4, r.appendix > 0)} ${r.appendix}/4` +
    (r.koStray.length ? `   ⚠️ 규격 밖 파일: ${r.koStray.join(", ")}` : ""),
  );
}

const done = rows.filter((r) => r.ko === BOOKS_PER_THEME && r.extras && r.translated === BOOKS_PER_THEME && r.appendix === 4);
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
