/**
 * apply_transition_reply.ts — 편집장 회신을 후보 JSON에 **외과 반영**한다.
 *
 *   node scripts/apply_transition_reply.ts <회신.json> [--dry]
 *
 * ## 세 가지 연산
 * - **축 1 삽입** — 한국어 줄 «머리»에 이음말을 얹고, **영어 짝 줄에도 같은 뜻을 얹는다.**
 *   한 쪽만 고치면 그 자리가 곧바로 축 2 결함이 된다(줄이 짝이라 기계가 바로 잡는다).
 * - **되살림 교체** — 이미 이음말이 있는 줄. 편집장이 **다른** 말을 적었으면 교체하고,
 *   **같은** 말을 적었으면 「이대로 맞다」는 확인이므로 **손대지 않는다**
 *   (같은 말을 앞에 또 붙이면 「그런데 그런데」가 된다 — 편집장이 지적한 바로 그 결함).
 * - **축 2 KO만** — 한국어엔 표지가 있는데 영어가 흘린 자리. **영어만** 고친다.
 *
 * ## 한↔영 대응은 지어내지 않는다 — 코퍼스가 스스로 쓰는 것을 쓴다 (실측 2026-09-04)
 *   그때 → Just then (107/141) · 그런데 → But (38/42) · 하지만 → But (25/25)
 *   그러자·그러고는·그러곤·그러다·그럼 → Then · 드디어/마침내 → Finally · 어느새 → Soon
 * 영어 관례도 코퍼스에서 읽었다: `Just then, ` + 소문자 · `But ` + 소문자.
 *
 * ## 예산 (A안 계약)
 * 줄은 안 늘어난다(머리 흡수). 글자만 는다 — **102자를 넘기면 반영하지 않고 보고**한다
 * (`check_book_prose`의 분량(글자) 차단선).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { BOOK_PROSE_DIR } from "./bookProseFiles.ts";
import { koHead, charsOf } from "./bookTransitionRules.ts";

const [replyPath] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const DRY = process.argv.includes("--dry");
if (!replyPath) { console.error("사용: node scripts/apply_transition_reply.ts <회신.json> [--dry]"); process.exit(1); }

/** 코퍼스 실측 대응 — 새 말을 만들지 않는다. */
export const KO_TO_EN: Record<string, string> = {
  "그때": "Just then,", "그런데": "But", "하지만": "But", "그래도": "But",
  "그러자": "Then", "그러고는": "Then", "그러곤": "Then", "그러다": "Then", "그럼": "Then",
  "그리고": "And", "드디어": "Finally,", "마침내": "Finally,", "어느새": "Soon,", "이윽고": "Soon,",
};
/** 영어 줄 머리에 이미 서 있는 전환어 — 교체할 때 걷어낸다. */
const EN_HEAD_RE = /^(Just then,|All at once,|But|And then|And|Then,|Then|Suddenly,|Suddenly|Soon,|Soon|Finally,|Finally|At last,|At last|Now,|Now|So)\s+/;
/** 이름은 소문자로 내리지 않는다(인물이 사라진다 — check_en_consistency NAME_MAP). */
const PROPER = /^(I|I'|Badugi|Dangdang)\b/;

/** 영어 줄 머리에 이음말을 얹는다 — 뒤따르는 첫 낱말은 소문자로 내린다. */
export function prependEn(line: string, en: string): string {
  const lead = line.match(/^\s*[“"']?/)?.[0] ?? "";
  let body = line.slice(lead.length).replace(EN_HEAD_RE, "");
  if (!/^[{%]/.test(body) && !PROPER.test(body)) body = body.charAt(0).toLowerCase() + body.slice(1);
  return `${lead}${en} ${body}`;
}
/** 한국어 줄 머리에 이음말을 얹는다 — 이미 있으면 그것을 갈아 끼운다. */
export function prependKo(line: string, ko: string): string {
  const lead = line.match(/^\s*[“"']?/)?.[0] ?? "";
  let body = line.slice(lead.length);
  const had = koHead(body);
  if (had) body = body.slice(had.length).replace(/^\s+/, "");
  return `${lead}${ko} ${body}`;
}

type Item = { 축: number | string; 권: string; 쪽: number; 줄: number; 이음말?: string; 종류?: string };
const reply = JSON.parse(readFileSync(replyPath, "utf8")) as Item[];

/**
 * 🔴 영어 후보는 `sourceKo`로 «어느 한국어를 옮긴 것인가»를 들고 있고,
 * `gen_book_prose.ts --lang en`이 그것과 지금 한국어를 대조해 다르면 그 권을 **통째로 null**로
 * 떨어뜨린다(한국어 폴백). 한국어만 고치고 스냅샷을 안 옮기면 **영어 17권이 조용히 사라진다**
 * — 실제로 955줄이 지워졌다(2026-09-04). 한국어를 만졌으면 그 쪽 스냅샷도 같이 옮긴다.
 */
type Book = { ko: string[]; en: string[]; sourceKo: string[]; koDirty: boolean; enDirty: boolean };
const books = new Map<string, Book>();
const load = (key: string): Book => {
  if (!books.has(key)) books.set(key, {
    ko: (JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${key}-10p.json`, "utf8")) as { pages: string[] }).pages,
    en: (JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/en/${key}-10p.json`, "utf8")) as { pages: string[] }).pages,
    sourceKo: (JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/en/${key}-10p.json`, "utf8")) as { sourceKo?: string[] }).sourceKo ?? [],
    koDirty: false, enDirty: false,
  });
  return books.get(key)!;
};

const applied: string[] = [], skipped: string[] = [], blocked: string[] = [];

for (const it of reply) {
  const b = load(it.권);
  const pi = it.쪽 - 1, li = it.줄 - 1;
  const koLines = b.ko[pi].split("\n"), enLines = b.en[pi].split("\n");
  const at = `${it.권} p${it.쪽}L${it.줄}`;
  if (koLines.length !== enLines.length) { skipped.push(`${at}: 줄 수 불일치 — 손대지 않는다`); continue; }

  // ── 축 2: 영어만 고친다 (한국어엔 이미 표지가 있다) ──
  if (String(it.축) === "2") {
    const head = koHead(koLines[li]);
    const en = head ? KO_TO_EN[head] : undefined;
    if (!en) { skipped.push(`${at}: 한국어 표지 「${head ?? "없음"}」의 영어 대응이 표에 없다`); continue; }
    enLines[li] = prependEn(enLines[li], en);
    b.en[pi] = enLines.join("\n"); b.enDirty = true;
    applied.push(`${at} 영 「${en}」  ${enLines[li].trim().slice(0, 52)}`);
    continue;
  }

  // ── 되살림: 같은 말이면 「이대로 맞다」는 확인이다 ──
  const word = it.이음말!;
  const existing = koHead(koLines[li]);
  if (String(it.축) === "되살림" && existing === word) {
    skipped.push(`${at}: 이미 「${word}」 — 편집장 확인(무변경)`);
    continue;
  }

  // ── 축 1 삽입 / 되살림 교체 ──
  const nextKo = prependKo(koLines[li], word);
  const trial = [...koLines]; trial[li] = nextKo;
  const chars = charsOf(trial.join("\n"));
  if (chars > 102) {
    blocked.push(`${at}: ${charsOf(b.ko[pi])} → ${chars}자 (상한 102) — 「${word}」를 못 넣는다`);
    continue;
  }
  koLines[li] = nextKo;
  b.ko[pi] = koLines.join("\n"); b.koDirty = true;
  // 한국어가 바뀌었으니 영어가 «옮긴 원본»도 같이 옮긴다 — 안 그러면 이 권이 null로 떨어진다.
  if (b.sourceKo.length) { b.sourceKo[pi] = b.ko[pi]; b.enDirty = true; }

  const en = KO_TO_EN[word];
  if (en) {
    enLines[li] = prependEn(enLines[li], en);
    b.en[pi] = enLines.join("\n"); b.enDirty = true;
  }
  applied.push(`${at} ${existing ? `「${existing}」→` : "+"}「${word}」 (${chars}자)${en ? ` · 영 「${en}」` : ""}`);
}

if (!DRY) {
  for (const [key, b] of books) {
    for (const [dirty, path, pages] of [
      [b.koDirty, `${BOOK_PROSE_DIR}/${key}-10p.json`, b.ko],
      [b.enDirty, `${BOOK_PROSE_DIR}/en/${key}-10p.json`, b.en],
    ] as Array<[boolean, string, string[]]>) {
      if (!dirty) continue;
      const raw = JSON.parse(readFileSync(path, "utf8")) as { pages: string[]; sourceKo?: string[] };
      raw.pages = pages;
      if (path.includes("/en/") && Array.isArray(raw.sourceKo)) raw.sourceKo = b.sourceKo;
      writeFileSync(path, JSON.stringify(raw, null, 2) + "\n");
    }
  }
}

console.log(`\n✅ 반영 ${applied.length}`); applied.forEach((l) => console.log("   " + l));
if (skipped.length) { console.log(`\n↩︎ 건너뜀 ${skipped.length}`); skipped.forEach((l) => console.log("   " + l)); }
if (blocked.length) { console.log(`\n⛔ 예산 초과로 못 넣음 ${blocked.length}`); blocked.forEach((l) => console.log("   " + l)); }
if (DRY) console.log("\n(--dry — 파일을 쓰지 않았다)");
