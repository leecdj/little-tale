/**
 * validate_freewrite_en.ts — 영어 재저작본을 조립·검증한다(후보 파일 형태로 출력).
 *
 *   npx tsx scripts/validate_freewrite_en.ts <theme> <한국어후보디렉토리> <영어산출디렉토리> [조립출력디렉토리]
 *
 * 검사 6종:
 *   ① 쪽 수 10 · 쪽별 줄 수가 한국어와 1:1       ② 토큰 6종이 계약 쪽에 실재
 *   ③ 코퍼스 정본 줄 일치(같은 한국어 = 같은 영어)  ④ 영어 부록 표제어 생존
 *   ⑤ 표기(굽은 따옴표·대문자 시작·대시 금지·한국어 조사형 잔존)
 *   ⑥ 🔴 `check_book_prose --file` 실행 — **이것이 빠져서 reviewer가 FAIL을 냈다**(2026-09-23):
 *      줄 정합만 보고 넘겼더니 «주인 없는 They» 차단 2건이 생성물까지 구워졌다.
 *      `npm run verify`도 `check_en_consistency`도 그 규칙을 보지 않는다 — 여기서 본다.
 *
 * 통과분은 `sourceKo`를 주입해 `<조립출력>/\<key\>-10p.json` 으로 쓴다(리포 후보 형식 그대로).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { EN_DISTINCTIVE } from "../src/lib/appendix/wordDictionaryEn.ts";
import { listProseFiles, BOOK_PROSE_DIR } from "./bookProseFiles.ts";
import { paletteV2For } from "../supabase/functions/_shared/prompts/companionPalette.ts";

const THEME = process.argv[2];
const KO_DIR = process.argv[3];
const EN_DIR = process.argv[4];
if (!THEME || !KO_DIR || !EN_DIR) {
  console.error("사용: npx tsx scripts/validate_freewrite_en.ts <theme> <한국어후보> <영어산출> [조립출력]");
  process.exit(1);
}
const OUT = process.argv[5] ?? `/tmp/freewrite-${THEME}-en-assembled`;
mkdirSync(OUT, { recursive: true });
const REPO_EN = `${BOOK_PROSE_DIR}/en`;

const canon = new Map<string, string>();
{
  const diverged = new Set<string>();
  for (const f of listProseFiles(REPO_EN, 10)) {
    /* 🔴 [2026-10-09] 브리핑 생성기(`gen_freewrite_en_brief.ts`)와 같은 규칙 — 재저작 중인 테마는 정본 재료에서 뺀다.
       한국어를 먼저 승격하면 그 테마만 «새 한국어 ↔ 옛 영어»가 짝이 되어, 새 영어가 줄마다 «정본 불일치»로 찍혔다
       (마법 복원 라운드 실측: 8권 전부 수십 건). 생성기만 고치고 검증기는 안 고쳐 둔 반쪽 수선이었다. */
    if (f.startsWith(`${THEME}-`)) continue;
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

const TOKEN_PAGE: Record<string, number> = {
  "%PLAY_ACT%": 0, "%APPROACH_ACT%": 1, "%OBSTACLE_ACT%": 4,
  "%MID_ACT%": 5, "%SOL1_ACT%": 7, "%CELEBRATE_ACT%": 9,
};
const backgrounds = (paletteV2For(THEME) as any).backgrounds.map((b: any) => b.label ?? b) as string[];
let failed = 0;

for (let seed = 0; seed < 4; seed++) {
  for (const bi of [0, 1] as const) {
    const key = `${THEME}-s${seed}${bi === 0 ? "A" : "B"}`;
    const enFile = `${EN_DIR}/${key}.json`;
    if (!existsSync(enFile)) { console.log(`— ${key}: 미수거`); continue; }
    const ko = JSON.parse(readFileSync(`${KO_DIR}/${key}.json`, "utf8"));
    const en = JSON.parse(readFileSync(enFile, "utf8"));
    const issues: string[] = [];
    if (!Array.isArray(en.pages) || en.pages.length !== ko.pages.length) {
      console.log(`❌ ${key}: pages ${en.pages?.length} ≠ ${ko.pages.length}`); failed++; continue;
    }
    for (let p = 0; p < ko.pages.length; p++) {
      const kl = (ko.pages[p] as string).split("\n"), el = (en.pages[p] as string).split("\n");
      if (kl.length !== el.length) issues.push(`p${p + 1} 줄수 ${el.length}≠${kl.length}`);
      for (let i = 0; i < Math.min(kl.length, el.length); i++) {
        const want = canon.get(kl[i]);
        if (want && el[i] !== want) issues.push(`p${p + 1}L${i + 1} 정본 불일치: "${el[i].slice(0, 34)}"`);
        if (/^[a-z]/.test(el[i])) issues.push(`p${p + 1}L${i + 1} 소문자 시작`);
        if (/—/.test(el[i])) issues.push(`p${p + 1}L${i + 1} 대시`);
        if (/"/.test(el[i])) issues.push(`p${p + 1}L${i + 1} 곧은따옴표`);
      }
    }
    for (const [t, pg] of Object.entries(TOKEN_PAGE)) {
      if (!(en.pages[pg] as string).includes(t)) issues.push(`${t} p${pg + 1} 부재`);
    }
    const full = en.pages.join(" ");
    if (/%HELPER_[가와]%/.test(full)) issues.push("한국어 조사형 %HELPER_가/와% 잔존(영어는 %HELPER%)");
    if (/\{주인공:[^}]+\}/.test(full)) issues.push("조사형 {주인공:*} 잔존(영어는 bare {주인공})");
    const words = ((EN_DISTINCTIVE as any)[`${THEME}/${backgrounds[seed]}`] ?? [])
      .filter((e: any) => e.branch == null || e.branch === bi).map((e: any) => e.word) as string[];
    const dead = words.filter((w) => !full.toLowerCase().includes(w.toLowerCase()));
    if (dead.length) issues.push(`EN 낱말 소실: ${dead.join(", ")}`);

    const assembled = {
      theme: THEME, background: ko.background, branch: ko.branch, label: ko.label,
      pages: en.pages, language: "en", sourceKo: ko.pages,
    };
    const outFile = `${OUT}/${key}-10p.json`;
    writeFileSync(outFile, JSON.stringify(assembled, null, 2));
    /* ⑥ 영어도 한국어와 똑같이 차단 게이트를 태운다 — 이 줄이 없어서 회귀가 샜다. */
    try {
      const r = execFileSync("npx", ["tsx", "scripts/check_book_prose.ts", "--file", outFile],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      const line = `${r}`.split("\n").find((l) => l.includes("차단")) ?? "";
      if (!/차단 0/.test(line)) issues.push(`--file 게이트: ${line.trim()}`);
    } catch (e: any) {
      const out = `${e.stdout ?? ""}${e.stderr ?? ""}`;
      issues.push(`--file 게이트 차단: ${out.split("\n").filter((l) => l.includes("❌")).join(" / ")}`);
    }
    if (issues.length) { failed++; console.log(`❌ ${key}: ${issues.length}건\n   ${issues.join("\n   ")}`); }
    else console.log(`✅ ${key} 클린`);
  }
}
console.log(`\n조립본 → ${OUT}${failed ? ` · ❌ ${failed}권 결함` : " · 전권 클린"}`);
if (failed) process.exit(1);
