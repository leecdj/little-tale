/**
 * gen_typeset_overrides.ts — 편집판 회신(편집장이 직접 고른 줄바꿈 자리)을 예외 표로 굽는다.
 *
 * 규칙(`src/lib/bookTypeset.ts`)이 48권을 기본값으로 접고, 편집장이 **고친 줄만** 여기 남는다.
 * 손으로 표를 고치지 말 것 — 회신 JSON을 갱신하고 이 스크립트를 다시 돌린다.
 *
 *   npx tsx scripts/gen_typeset_overrides.ts <회신.json>
 *
 * 키는 **주인공 이름을 지운 줄**이다(감사 기준 이름 「루미」). 아이 이름은 런타임에 달라지므로
 * 이름이 든 낱말을 `*`로 덮어야 같은 줄로 찾힌다 — 5,545줄 실측에서 충돌 4건뿐이고 그 넷은
 * 마스킹 후 실제로 같은 문장이다.
 */
import { readFileSync, writeFileSync } from "node:fs";

const AUDIT_HERO = "루미";
const src = process.argv[2];
if (!src) { console.error("사용: npx tsx scripts/gen_typeset_overrides.ts <회신.json>"); process.exit(1); }

type Row = { book: string; page: number; lang: string; 원줄: string; 줄: string[] };
const rows = (JSON.parse(readFileSync(src, "utf8")).고친줄 ?? []) as Row[];

/** 이름이 든 낱말을 `*`로 덮는다(공백은 그대로 둔다). */
const maskName = (line: string, hero: string) =>
  line.split(/(\s+)/).map((w) => (w.includes(hero) ? "*" : w)).join("");

const table = new Map<string, { at: number[]; from: string[] }>();
const conflicts: string[] = [];
for (const r of rows) {
  const key = maskName(r.원줄, AUDIT_HERO);
  const at: number[] = [];
  let n = 0;
  for (const part of r.줄.slice(0, -1)) { n += part.trim().split(/\s+/).length; at.push(n); }
  const prev = table.get(key);
  if (prev && JSON.stringify(prev.at) !== JSON.stringify(at)) {
    conflicts.push(`${key}\n    ${prev.from.join("·")} → [${prev.at}]\n    ${r.book} p${r.page} → [${at}]`);
    prev.from.push(`${r.book} p${r.page}`);
    continue;                                   // 먼저 온 답을 쓴다(뒤엣것은 충돌로 보고)
  }
  if (prev) { prev.from.push(`${r.book} p${r.page}`); continue; }
  table.set(key, { at, from: [`${r.book} p${r.page}`] });
}

const lines = [...table.entries()].map(([k, v]) =>
  `  ${JSON.stringify(k)}: [${v.at.join(", ")}],   // ${v.from.join(" · ")}`);

writeFileSync("src/lib/bookTypesetOverrides.ts", `/**
 * bookTypesetOverrides.ts — **편집장이 직접 고른 줄바꿈 자리.**
 *
 * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 편집판 회신 JSON을 갱신하고
 *    \`npx tsx scripts/gen_typeset_overrides.ts <회신.json>\`을 다시 돌린다.
 *
 * 규칙(\`bookTypeset.ts\`)이 48권을 기본값으로 접고, 편집장이 **다르게 고른 줄만** 여기 남는다
 * (2026-09-21 1차 회신: 155줄 중 ${rows.length}줄). 값은 **몇 번째 낱말 뒤에서 접는가**이고,
 * 빈 배열은 「한 줄로 유지」다. 조각이 좁은 화면에서 또 넘치면 규칙이 그 안에서 한 번 더 접는다.
 *
 * 키는 **주인공 이름을 \`*\`로 덮은 줄**이다 — 아이 이름이 런타임마다 달라지기 때문
 * (「루미는」 vs 「서아린이는」). 문장을 고치면 이 키가 안 맞아 규칙 기본값으로 돌아간다(안전한 실패).
 */
export const TYPESET_OVERRIDES: Record<string, number[]> = {
${lines.join("\n")}
};
`);
console.log(`예외 ${table.size}건 · 회신 ${rows.length}줄`);
if (conflicts.length) {
  console.log(`\n⚠️ 같은 문장에 다른 답 ${conflicts.length}건 — 먼저 온 답을 썼다:`);
  for (const c of conflicts) console.log("  " + c);
}
