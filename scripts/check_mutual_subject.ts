/**
 * check_mutual_subject.ts — 「상호 동작 카드 × 단수 주어」 비문 전수 검사.
 *
 *   npx tsx scripts/check_mutual_subject.ts            # 라이브 48권
 *   npx tsx scripts/check_mutual_subject.ts <디렉토리>  # 후보 디렉토리(_freewrite-wip 등)
 *
 * 왜 기계로 세는가 (2026-10-05 모험 라운드):
 * 카드 조각에 「서로」·「나란히」·「바짝 붙어」가 있으면 **둘 이상이 있어야 성립**하는데
 * 책 문장의 주어가 단수면 아이가 그 카드를 고르는 순간 비문이 조립된다 —
 * 「하늘이는 **서로** 바짝 붙어 나란히 걸었어요」.
 *
 * 🔴 사람 렌즈로는 못 덮는다. 렌즈는 **기본 선택 하나로 조립된 실렌더**를 읽으므로
 * 그 카드가 기본값이 아닌 권은 통과한다 — 실제로 라이브 4권 중 2권(s0B·s3B)이
 * 입말·슬롯 렌즈를 모두 통과했고 이 스캔만 잡았다. 토큰 자리의 주어는 **카드 풀 전체**를
 * 보고 정해야 하므로, 사람이 아니라 게이트의 일이다.
 */
import { readFileSync, existsSync } from "node:fs";
import { paletteV2For, episodeFor } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { BOOK_PROSE_DIR, proseFileName } from "./bookProseFiles.ts";

const THEMES = ["growth", "magic", "nature", "adventure", "family", "friendship"];
/** 둘 이상이 있어야 성립하는 말 */
const MUTUAL = /서로|나란히|바짝 붙어|마주 보|같이 손|함께 손|둘이 함께|손을 맞/;
/** 단수 주어로 토큰 줄을 여는 형태 */
const SINGULAR = /\{주인공:이[는가]\}\s*%[A-Z0-9_]+%/;

const DIR = process.argv[2];
let hits = 0, scanned = 0, missing = 0;

for (const theme of THEMES) {
  const pal: any = paletteV2For(theme);
  for (let seed = 0; seed < 4; seed++) {
    const ep: any = episodeFor(theme, seed);
    for (const bi of [0, 1] as const) {
      const key = `${theme}-s${seed}${bi ? "B" : "A"}`;
      const file = DIR ? `${DIR}/${key}.json` : `${BOOK_PROSE_DIR}/${proseFileName(key, 10)}`;
      if (!existsSync(file)) { missing++; continue; }
      const pages: string[] = JSON.parse(readFileSync(file, "utf8")).pages;
      scanned++;
      const frag = (o: any) => String(o?.bookFrag ?? o?.value ?? "");
      const pools: Record<string, string[]> = {
        "%MID_ACT%": (ep?.mids ?? []).flatMap((m: any) => (m.options ?? []).map(frag)),
        "%OBSTACLE_ACT%": (ep?.obstaclePlay?.options ?? []).map(frag),
        "%APPROACH_ACT%": (ep?.approach?.options ?? []).map(frag),
        "%PLAY_ACT%": (pal.plays ?? []).map(frag),
        "%CELEBRATE_ACT%": (pal.celebrates ?? []).map(frag),
      };
      pages.forEach((pg, i) => {
        for (const line of pg.split("\n")) {
          if (!SINGULAR.test(line)) continue;
          for (const [tok, frags] of Object.entries(pools)) {
            if (!line.includes(tok)) continue;
            const bad = frags.filter((f) => MUTUAL.test(f));
            if (!bad.length) continue;
            hits++;
            console.log(`❌ ${key} p${i + 1}  ${tok} — 단수 주어에 상호 동작 카드`);
            console.log(`   줄  : ${line.trim()}`);
            for (const b of bad) console.log(`   카드: ${b}`);
            console.log(`   → 주어를 「둘은」·「셋은」으로`);
          }
        }
      });
    }
  }
}
console.log(`\n${scanned}권 검사${missing ? ` (없는 파일 ${missing})` : ""} · 비문 ${hits}건`);
process.exit(hits ? 1 : 0);
