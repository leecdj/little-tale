/**
 * 영어 카드 조각 계약 검사 — «조각은 문장이 아니라 술어다».
 *
 * 왜 이 파일이 따로 있는가 (2026-09-01 실측):
 *   책 본문 게이트(check_book_prose.ts)는 **후보 JSON만** 본다. 그런데 아이가 고른 카드의 문장은
 *   후보 JSON이 아니라 `docs/content/palette-i18n/en.json`에서 온다 — 게이트가 닿지 않는 곳이다.
 *   그 틈으로 이런 것들이 라이브 직전까지 살아 있었다(렌더 전수에서 57줄):
 *     · `{주인공} %CELEBRATE_ACT%.` + `"Yahoo~!" they shouted…`  → 「Byeoli "Yahoo~!" they shouted loudly.」
 *     · `… “I did it, I did it!”` + 템플릿의 마침표          → 「…!”.」
 *     · `wiggled their bottom`                              → 성별을 모르는 주인공에게 붙은 their(편집장 지적 축)
 *   전부 «조각이 제 주어·제 마침표를 들고 온» 한 가지 원인이다. 그래서 계약을 여기서 못박는다.
 *
 * 계약: 아래 슬롯의 bookFrag는 `{주인공} ⟦조각⟧.` 자리에 꽂힌다 →
 *   ① 제 주어(they/he/she + 동사) 금지  ② 끝 문장부호 금지  ③ 주인공 소유 대명사(their/his/her) 금지
 *   ④ 따옴표로 시작 금지(문장 가운데다)
 * cs*.s* 는 통짜 문단이라 이 계약 밖이다 — %SOL1_ACT%는 마침표를 덧붙이지 않는다.
 */
import { readFileSync } from "node:fs";

/** `{주인공}` 뒤에 술어로 꽂히는 슬롯. cs*(통짜 문단)·title·goal·helper(라벨)는 제외. */
export const VERB_PHRASE_ID = /\.(celebrate|play|explore|ep\d+\.(mid\d|obstacle))\b/;

export type FragViolation = { id: string; frag: string; why: string };

export function checkFragments(rows: Record<string, { bookFrag?: string }>): FragViolation[] {
  const out: FragViolation[] = [];
  for (const [id, v] of Object.entries(rows)) {
    const s = (v?.bookFrag ?? "").trim();
    if (!s) continue;
    const why: string[] = [];
    /* 「이름 두 번」은 **모든 조각**에 적용된다 — 통짜 문단(cs*)도 아이가 읽는 문장이다.
       실측: 술어 슬롯 2건만 보고 있었는데 cs*에 4건이 더 있었다(2026-09-01). */
    if (/\{주인공\}['’]s/.test(s)) why.push("주인공 소유격");
    /* 통짜 문단(cs*)은 그 줄이 쪽의 마지막 문장으로 그대로 인쇄된다 — **끝 부호가 없으면 화면에 없다.**
       실측 2026-09-01(원어민 판정): 51개 조각이 마침표 없이 끝나 있었다. 술어 조각과 **정반대 계약**이다
       (술어는 템플릿이 마침표를 붙이니 없어야 하고, 문단은 스스로 닫아야 한다). */
    if (/\.cs\d+\.s\d+$/.test(id) && !/[.!?…”"]$/.test(s)) why.push("끝 부호 없음");
    if (!VERB_PHRASE_ID.test(id)) { if (why.length) out.push({ id, frag: s, why: why.join("·") }); continue; }
    // ② 템플릿이 마침표를 붙인다 — 조각이 문장부호로 끝나면 「!”.」·「?'.」가 된다.
    if (/[.!?…”"'’]$/.test(s)) why.push("끝 문장부호");
    // ① {주인공}이 이미 주어다. 조각이 주어를 또 들고 오면 「Byeoli … they shouted」가 된다.
    if (/\b(they|he|she)\s+\w+/i.test(s)) why.push("제 주어");
    // ③ 주인공은 성별을 모른다 — 소유 대명사를 붙이면 사람을 하나 더 만든다.
    //    목적격 them은 사물(잎·깃털)을 가리키는 자리가 많아 여기서 안 잡는다.
    if (/\b(their|theirs|his|hers|her|him)\b/i.test(s)) why.push("주인공 대명사");
    // ④ 문장 가운데 자리다.
    if (/^[“"'‘]/.test(s)) why.push("따옴표로 시작");
    if (why.length) out.push({ id, frag: s, why: why.join("·") });
  }
  return out;
}

if (import.meta.main) {
  const path = "docs/content/palette-i18n/en.json";
  const rows = JSON.parse(readFileSync(path, "utf8")) as Record<string, { bookFrag?: string }>;
  const bad = checkFragments(rows);
  const n = Object.keys(rows).length;
  for (const b of bad) console.log(`  🔴 ${b.id}  [${b.why}]\n      ${b.frag}`);
  console.log(`${path} — 조각 ${n}개 검사(술어 계약은 그중 ${Object.keys(rows).filter((k) => VERB_PHRASE_ID.test(k)).length}개) · 위반 ${bad.length}`);
  if (bad.length) {
    console.log("계약: 조각은 «{주인공} ⟦조각⟧.» 자리에 꽂히는 술어다 — 주어도 마침표도 조각의 몫이 아니다.");
    process.exit(1);
  }
}
