/**
 * 원어민 검수용 붙여넣기 묶음 — **사람이 하는 그 판정을 싸게 만든다.**
 *
 * 왜 이게 필요한가 (2026-09-01 실측): 번역투를 기계로 없애려 두 번 시도해 둘 다 실패했다
 * (재번역 = 순손실 · 자동 지목 = 오탐 85%, DEV-LESSONS 참조). 여섯 권에서 오탐 0이었던 유일한 방법은
 * **편집장이 원어민에게 한 권씩 붙여 넣고 판정을 받아 오는 것**이다. 그러니 자동화할 곳은
 * 판정이 아니라 **붙여 넣는 수고**다.
 *
 * 한 권 = 한 덩이. 한국어와 영어를 쪽·줄 단위로 나란히 놓고, 판정을 어떤 형식으로 돌려 달라고
 * 함께 적는다. 편집장은 덩이를 복사해 붙이고 회신을 그대로 이쪽에 넘기면 된다.
 *
 *   node scripts/gen_native_review_bundle.ts en growth magic      # 테마 골라서
 *   node scripts/gen_native_review_bundle.ts en --remaining       # 아직 안 본 권만
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { listProseFiles, proseKeyOf, BOOK_PROSE_DIR } from "./bookProseFiles.ts";

const PAGES = 10;
/** 편집장이 이미 원어민 판정을 받아 온 권 — `--remaining`이 이걸 뺀다. */
const REVIEWED = new Set(["growth-s3A", "magic-s3A", "nature-s2A", "family-s2B", "adventure-s0B", "friendship-s0A"]);

const ASK = `이 권은 한국어 그림책을 영어로 옮긴 것입니다. **영어권 4~8세 그림책으로 읽었을 때**
자연스러운지만 봐 주세요(문법 정오가 아니라).

지켜야 하는 제약 두 가지라 이건 결함이 아닙니다:
- 주인공 이름이 반복됩니다 — 성별을 모르는 인물이라 he/she/they를 못 씁니다. 이름 반복은 규칙입니다.
- %HELPER% 같은 표시는 아이가 고른 카드가 꽂히는 자리입니다. 그대로 두고 문장만 봐 주세요.

쪽마다 ✅통과 / ⚠️수정권장 / ❌수정필수로 판정하고, 고칠 줄은 «현재 → 추천»으로 적어 주세요.`;

if (import.meta.main) {
  const lang = process.argv[2] ?? "en";
  const args = process.argv.slice(3);
  const remaining = args.includes("--remaining");
  const themes = args.filter((a) => !a.startsWith("--"));
  const dir = `${BOOK_PROSE_DIR}/${lang}`;
  const files = listProseFiles(dir, PAGES).filter((f) => {
    const key = proseKeyOf(f, PAGES);
    if (remaining && REVIEWED.has(key)) return false;
    return !themes.length || themes.some((t) => key.startsWith(t));
  });
  const out: string[] = [];
  for (const f of files) {
    const key = proseKeyOf(f, PAGES);
    const koPath = `${BOOK_PROSE_DIR}/${f}`;
    if (!existsSync(koPath)) continue;
    const ko = (JSON.parse(readFileSync(koPath, "utf8")) as { pages: string[] }).pages;
    const en = (JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as { pages: string[] }).pages;
    const body = ko.map((p, i) => {
      const kl = p.split("\n"), el = (en[i] ?? "").split("\n");
      return `[${i + 1}쪽]\n` + kl.map((k, j) => `  한 ${k}\n  영 ${el[j] ?? ""}`).join("\n");
    }).join("\n\n");
    out.push(`════════ ${key} ════════\n${ASK}\n\n${body}`);
  }
  /* 한 덩이 = **한 번 붙여넣기**. 편집장이 실제로 3권을 한 번에 보내 판정을 받아 온 적이 있어
     그 크기를 기본으로 둔다(2026-09-01 실측 — 그 회신이 규칙 다섯 개가 됐다). */
    const per = Number(args[args.indexOf("--per") + 1]) || 3;
  const base = "docs/content/book-prose-candidates";
  const chunks: string[][] = [];
  for (let i = 0; i < out.length; i += per) chunks.push(out.slice(i, i + per));
  chunks.forEach((c, i) => {
    const n = String(i + 1).padStart(2, "0");
    writeFileSync(`${base}/_native-review-${lang}-${n}.txt`, c.join("\n\n\n"));
  });
  const kb = Math.round(out.join("").length / 1000);
  console.log(`${files.length}권 → ${chunks.length}묶음 (${base}/_native-review-${lang}-NN.txt)`);
  console.log(`  한 묶음 ${per}권 · 약 ${Math.round(kb / chunks.length)}KB — **한 번 붙여넣기 분량**`);
  if (remaining) console.log(`  검수받은 ${REVIEWED.size}권 제외 — 남은 ${files.length}권 = 붙여넣기 ${chunks.length}번`);
}
