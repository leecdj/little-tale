/**
 * check_en_snapshot.ts — **번역본이 «지금 한국어»를 옮긴 것인가**를 CI에서 잰다.
 *
 * ## 왜 생겼나 (2026-09-01 · 검수자가 잡음)
 * 편집장 회신을 반영하며 한국어 5권을 고치고 짝인 영어도 같이 고쳤는데, `sourceKo` 스냅샷만
 * 안 갱신했다. 그러면 다음 `gen_book_prose --lang en`이 **이미 올바른 영어 5권을 stale로 보고
 * 통째로 비운다** — 아이는 영어를 골랐는데 한국어 책을 받는다. 조용한 실패다.
 *
 * 🔴 그 도구(스냅샷 게이트)를 만든 사람이 바로 그 게이트에 걸렸다. 규율로 못 막는다는 뜻이라
 *    **`npm run verify`가 잰다.** API를 안 부르므로 CI에서 안전하다.
 *
 * 판정: `stale`(한국어가 바뀜) = 실패 · `unsnapshotted`(옛 판, 스냅샷 없음) = 보고만.
 * 사용: node scripts/check_en_snapshot.ts [lang…]   (기본 = 후보 폴더의 언어 전부)
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { classifyEnBook } from "./enBookSnapshot.ts";

const DIR = "docs/content/book-prose-candidates";
const langs = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const dirs = readdirSync(DIR)
  .filter((f) => statSync(`${DIR}/${f}`).isDirectory())
  .filter((f) => langs.length === 0 || langs.includes(f));

let stale = 0, unsnapped = 0, alive = 0;
const lines: string[] = [];
for (const lang of dirs) {
  for (const f of readdirSync(`${DIR}/${lang}`).filter((x) => x.endsWith(".json")).sort()) {
    const koPath = `${DIR}/${f}`;
    // 짝인 한국어가 없으면 검사 대상이 아니다(그 장수의 한국어가 아직 없거나 규격 밖).
    if (!existsSync(koPath)) continue;
    const en = JSON.parse(readFileSync(`${DIR}/${lang}/${f}`, "utf8")) as { pages: string[]; sourceKo?: string[] };
    const ko = JSON.parse(readFileSync(koPath, "utf8")) as { pages: string[] };
    const v = classifyEnBook(en, ko.pages);
    if (v.kind === "stale") { stale++; lines.push(`  ❌ ${lang}/${f} — 한국어 p${v.pages.join("·p")}가 바뀌었는데 스냅샷이 옛것이다`); }
    else if (v.kind === "unsnapshotted") unsnapped++;
    else alive++;
  }
}
console.log(`번역 스냅샷 — 맞음 ${alive} · 스냅샷 없음 ${unsnapped}(옛 판) · 어긋남 ${stale}`);
if (lines.length) {
  console.error(lines.join("\n"));
  console.error(`\n❌ 번역본이 옛 한국어를 가리킨다 — 다음 생성에서 그 권이 **통째로 비워지고 한국어로 폴백**한다.`);
  console.error(`   고침: 그 권의 영어가 새 한국어를 이미 반영했으면 \`sourceKo\`만 현재 한국어로 맞춘다.`);
  console.error(`         아직 안 옮겼으면 그 쪽을 다시 옮긴 뒤 스냅샷을 맞춘다.`);
  process.exit(1);
}
