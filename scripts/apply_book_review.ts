/**
 * apply_book_review.ts — 통독 검수판 회신을 **기계로** 반영한다(Phase 5).
 *
 *   node scripts/apply_book_review.ts <회신.txt>            # 기본 = 미리보기(파일 안 건드림)
 *   node scripts/apply_book_review.ts <회신.txt> --apply     # 실제 반영 + gen_book_prose 재생성
 *
 * ## 이 도구가 지키는 약속
 * 편집장이 말한 것이 **하나도 안 새고, 하나도 안 불어나게** 한다. 그래서 산출의 마지막이 언제나
 * **되돌림 표**다 — 「받은 지적 N건 → 적용 A · 보류 B(사유) · 그림 접수 C」. 숫자가 안 맞으면
 * 그 자리에서 보인다. 「반영했습니다」라는 말만 남는 반영은 검증이 아니다.
 *
 * ## 글과 그림은 반영처가 다르다 — 그래서 갈라서 받는다
 *   글  → 후보 JSON(`docs/content/book-prose-candidates/`) **리터럴 외과 치환**.
 *         통째 재직렬화 금지(한 쪽 수정이 44줄 diff로 보인다). 480쪽 전수에서 리터럴 치환이
 *         유일하게 잡히는 것을 확인했다(2026-09-05).
 *   그림 → **자동 반영하지 않는다.** 편집장 결정 3-A(판별 규율)를 타야 한다:
 *         ①프롬프트 원문 대조(0원) → 안 갈리면 ②그 쪽만 3장 재롤. 그 뒤에야 프롬프트를 고친다.
 *         여기서는 지적을 **판별 카드**로 만들어 놓기만 한다.
 *
 * ## 권 단위 격리
 * 한 권이 게이트에 걸려도 나머지는 반영한다(워크북 왕복과 같은 규율). 걸린 권은 사유와 함께
 * 통째로 보류 — 반쯤 반영된 권이 제일 나쁘다.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { checkProse, ALLOWED_TOKENS, type Finding } from "./check_book_prose.ts";
import { BOOK_PROSE_DIR, BOOK_PAGE_COUNT, proseFileName } from "./bookProseFiles.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REVIEW_DIR = process.env.BOOK_REVIEW_DIR ?? resolve(homedir(), "dev/wonder-words-ai-review-48");

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith("--"));
const doApply = argv.includes("--apply");
if (!file || !existsSync(file)) {
  console.error("사용: node scripts/apply_book_review.ts <회신.txt> [--apply]");
  process.exit(1);
}

const raw = readFileSync(file, "utf8").trim();
const headMatch = /통독 회신 v1 · ([a-z]+) · base ([0-9a-f]+)/.exec(raw);
const jsonStart = raw.indexOf("{");
if (jsonStart < 0) {
  console.log("지적 0건 회신 — 반영할 것이 없다.");
  process.exit(0);
}
type BookReply = { 판정?: string; 메모?: string; 글?: Record<string, string>; 그림?: Record<string, string> };
let reply: Record<string, BookReply>;
try { reply = JSON.parse(raw.slice(jsonStart)); }
catch (e) { console.error(`🔴 회신 JSON을 못 읽는다: ${(e as Error).message}`); process.exit(1); }

const headRev = headMatch?.[2];
const nowRev = execFileSync("git", ["-C", ROOT, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
if (headRev && headRev !== nowRev) {
  console.warn(`⚠️ 회신의 base(${headRev})와 현재 HEAD(${nowRev})가 다르다 — 그 사이 저작이 움직였다면 겹침을 확인할 것.\n`);
}

const tokensOf = (s: string) => (s.match(/%[A-Z0-9_가-힣]+%|\{[^}]+\}/g) ?? []).sort().join("|");

type Outcome = { key: string; applied: number[]; held: number[]; unchanged: number[]; reasons: string[]; warns: string[]; art: number };
const outcomes: Outcome[] = [];
const artCards: string[] = [];
let receivedText = 0, receivedArt = 0;

for (const [key, r] of Object.entries(reply)) {
  const o: Outcome = { key, applied: [], held: [], unchanged: [], reasons: [], warns: [], art: 0 };
  const path = `${BOOK_PROSE_DIR}/${proseFileName(key)}`;
  const abs = resolve(ROOT, path);

  // ── 그림 지적: 판별 카드로만 접수 ──
  for (const [pageStr, note] of Object.entries(r.그림 ?? {})) {
    receivedArt++; o.art++;
    const page = Number(pageStr);
    const pad = String(page).padStart(2, "0");
    const bookJson = `${REVIEW_DIR}/${key}/book.json`;
    let shot = "?", action = "?", cast = "?";
    if (existsSync(bookJson)) {
      const b = JSON.parse(readFileSync(bookJson, "utf8")) as { pages: { page: number; shot?: string; action?: string; cast?: string[] }[] };
      const p = b.pages.find((x) => x.page === page);
      shot = p?.shot ?? "-"; action = (p?.action ?? "-").slice(0, 100); cast = (p?.cast ?? []).join(",") || "-";
    }
    artCards.push([
      `### ${key} p${page}`,
      `- **편집장 지적**: ${note}`,
      `- 샷 \`${shot}\` · cast \`${cast}\``,
      `- 연출 지시: ${action}`,
      `- 프롬프트 원문: \`${REVIEW_DIR}/${key}/prompts/p${pad}.txt\``,
      `- 1단(0원) — 위 원문에 지적된 지시가 **실제로 들어갔는지** 대조한다.`,
      `- 2단 — 안 갈리면: \`node scripts/render_book_review.ts ${key} --pages=${page} --reroll=3\``,
      `- 판정: [ ] 프롬프트 결함(어디: ____)  [ ] 이번 판 운  [ ] 저작(글) 문제`,
      "",
    ].join("\n"));
  }

  // ── 글 수정 ──
  const edits = Object.entries(r.글 ?? {});
  receivedText += edits.length;
  if (edits.length) {
    if (!existsSync(abs)) { o.reasons.push(`후보 JSON 없음: ${path}`); outcomes.push(o); continue; }
    const text = readFileSync(abs, "utf8");
    const cand = JSON.parse(text) as { theme: string; background: string; branch?: number; pages: string[] };
    const next = [...cand.pages];
    for (const [pageStr, to] of edits) {
      const page = Number(pageStr);
      const from = cand.pages[page - 1];
      if (from === undefined) { o.held.push(page); o.reasons.push(`p${page}: 그런 쪽이 없다`); continue; }
      if (!to.trim()) { o.held.push(page); o.reasons.push(`p${page}: 빈 쪽 — 삭제는 이 도구로 못 한다`); continue; }
      // 원문과 같으면 「적용」으로 세지 않는다 — 되돌림 표의 숫자가 실제 변경과 어긋나면
      // 표 자체가 못 믿을 것이 된다(판이 dirty한 쪽만 보내므로 실전에선 드물다).
      if (to === from) { o.unchanged.push(page); continue; }
      if (tokensOf(from) !== tokensOf(to)) {
        o.held.push(page);
        o.reasons.push(`p${page}: 바뀌는 자리(칩)가 달라졌다 — 원래 ${tokensOf(from) || "없음"} / 회신 ${tokensOf(to) || "없음"}`);
        continue;
      }
      const bad = (to.match(/%[A-Z0-9_가-힣]+%/g) ?? []).filter((t) => !(ALLOWED_TOKENS as readonly string[]).includes(t));
      if (bad.length) { o.held.push(page); o.reasons.push(`p${page}: 모르는 토큰 ${bad.join(", ")}`); continue; }
      next[page - 1] = to;
      o.applied.push(page);
    }
    if (next.length !== BOOK_PAGE_COUNT) {
      o.reasons.push(`쪽 수 ${next.length} (계약 ${BOOK_PAGE_COUNT})`);
      o.held.push(...o.applied); o.applied = [];
    } else if (o.applied.length) {
      const gate = (pages: string[]) => checkProse({
        theme: cand.theme, background: cand.background,
        branch: (cand.branch ?? 0) as 0 | 1, pages,
      });
      const findings: Finding[] = gate(next);
      const blocks = findings.filter((f) => f.level === "BLOCK");
      // 🔴 경고는 **편집이 새로 만든 것만** 낸다. 책마다 문체 지표 경고가 열 줄씩 붙는데,
      //    그건 이 편집 탓이 아니라 그 권의 원래 성질이다. 전부 흘리면 48권치가 쌓여
      //    진짜 신호가 묻힌다(파일럿 실측: 한 낱말 수정에 경고 10건).
      const before = new Set(gate(cand.pages).map((f) => `[${f.gate}] ${f.detail}`));
      o.warns.push(...findings
        .filter((f) => f.level === "WARN")
        .map((f) => `[${f.gate}] ${f.detail}`)
        .filter((w) => !before.has(w)));
      if (blocks.length) {
        // 권 단위 격리 — 반쯤 반영된 권이 제일 나쁘다.
        o.reasons.push(...blocks.map((f) => `[${f.gate}] ${f.detail}`));
        o.held.push(...o.applied); o.applied = [];
      } else if (doApply) {
        let out = text;
        for (const page of o.applied) {
          const encFrom = JSON.stringify(cand.pages[page - 1]);
          const hits = out.split(encFrom).length - 1;
          if (hits !== 1) {
            o.reasons.push(`p${page}: 원문이 파일에 ${hits}번 나온다 — 리터럴 치환이 위험해 통째 보류`);
            o.held.push(...o.applied); o.applied = []; out = text; break;
          }
          out = out.replace(encFrom, JSON.stringify(next[page - 1]));
        }
        if (o.applied.length) writeFileSync(abs, out);
      }
    }
  }
  outcomes.push(o);
}

// ── 되돌림 표 ──
const appliedN = outcomes.reduce((a, o) => a + o.applied.length, 0);
const heldN = outcomes.reduce((a, o) => a + o.held.length, 0);
const sameN = outcomes.reduce((a, o) => a + o.unchanged.length, 0);
console.log(`\n═══ 되돌림 표 ${doApply ? "(반영함)" : "(미리보기 — 파일 안 건드림)"} ═══`);
console.log(`받은 글 수정 ${receivedText}건 → 적용 ${appliedN} · 보류 ${heldN}${sameN ? ` · 원문과 동일 ${sameN}` : ""}`);
console.log(`받은 그림 지적 ${receivedArt}건 → 판별 카드 ${artCards.length}장 (자동 반영 안 함 — 규율 3-A)`);
if (receivedText !== appliedN + heldN + sameN) console.log(`🔴 숫자가 안 맞는다 — ${receivedText} ≠ ${appliedN}+${heldN}+${sameN}`);
console.log("");
for (const o of outcomes) {
  const r = reply[o.key];
  const bits = [
    o.applied.length ? `글 적용 p${o.applied.join(",")}` : "",
    o.held.length ? `보류 p${[...new Set(o.held)].join(",")}` : "",
    o.unchanged.length ? `무변경 p${o.unchanged.join(",")}` : "",
    o.art ? `그림 ${o.art}건` : "",
    r?.판정 ? `판정 ${r.판정}` : "",
  ].filter(Boolean).join(" · ");
  console.log(`${o.key.padEnd(16)} ${bits || "변경 없음"}`);
  for (const x of o.reasons) console.log(`    🔴 ${x}`);
  for (const x of o.warns) console.log(`    ⚠️  ${x}`);
  if (r?.메모) console.log(`    📝 ${r.메모}`);
}

// ── 그림 판별 카드 ──
if (artCards.length) {
  const outDir = resolve(ROOT, "docs/content/art-review");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const cardPath = `${outDir}/${headMatch?.[1] ?? "round"}-${stamp}.md`;
  writeFileSync(cardPath, [
    `# 그림 판별 카드 — ${headMatch?.[1] ?? ""} ${stamp}`, "",
    `편집장 지적 ${artCards.length}건. **판별 규율 3-A**를 순서대로 탄다:`,
    `1단 프롬프트 원문 대조(0원) → 2단 그 쪽만 3장 재롤 → 그 뒤에 프롬프트를 고친다.`,
    `결론이 난 건은 \`docs/content/editor-art-ledger.md\`로 옮긴다(원장이 다음 라운드의 규칙이 된다).`, "",
    ...artCards,
  ].join("\n"));
  console.log(`\n그림 판별 카드: ${cardPath}`);
}

if (doApply && appliedN) {
  console.log(`\n[재생성] gen_book_prose.ts — 엔진이 읽는 파일은 생성물이다`);
  execFileSync("npx", ["tsx", "scripts/gen_book_prose.ts"], { stdio: "inherit", cwd: ROOT });
}
if (!doApply && (appliedN || heldN)) console.log(`\n실제 반영: 같은 명령에 --apply`);
