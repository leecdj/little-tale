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
/**
 * 둘 이상이 있어야 성립하는 말.
 *
 * 🔴 첫 판은 **상호 동작만** 봤고 «집합 표지»를 놓쳤다(검수 2026-10-05).
 * `magic.celebrate.2`의 bookFrag가 「**다 같이** 빙글빙글 돌며 신나게 웃었어요」인데
 * 마법 8권 전부가 `{주인공:이는} %CELEBRATE_ACT%.`라, 아이가 그 카드를 고르면
 * **지금 이 순간에도** 「하늘이는 다 같이 빙글빙글 돌며 웃었어요」가 조립된다.
 * 내가 막겠다고 만든 결함 유형인데 내 정규식이 못 봤다.
 *
 * 홑 「같이」·「함께」는 **조사 「와/과」가 앞에 오면 정상**이다(「%HELPER_와% 함께 …」).
 * 그래서 그 둘은 선행 「와/과」가 없을 때만 센다 — 부정 선행 탐색으로 가른다.
 */
const MUTUAL = /서로|나란히|바짝 붙어|마주 보|같이 손|함께 손|둘이 함께|손을 맞|다\s*같이|(?<![와과]\s?)(?:같이|함께)/;
/** 단수 주어로 토큰 줄을 여는 형태 */
const SINGULAR = /\{주인공:이[는가]\}\s*%[A-Z0-9_]+%/;

const DIR = process.argv[2];
let hits = 0, scanned = 0, missing = 0;
/** 🔴 비어 있는 풀은 «검사했다»가 아니라 «안 봤다»다 — 끝에 소리내어 보고한다. */
const emptyPools = new Set<string>();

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
      /**
       * 🔴 **첫 판은 풀 이름을 두 개 틀렸고, 그래서 조용히 통과했다**(2026-10-05).
       * `pal.plays`·`pal.celebrates`로 읽었는데 팔레트의 실제 키는 `playActions`·
       * `celebrateActions`이고, `ep.approach`도 실제로는 `approaches`다.
       * `?? []`가 그 오타를 **빈 배열로 삼켜** 「48권 0건」을 찍었다 — 검수가 실재하는
       * 결함(`magic.celebrate.2` 「다 같이 …」)을 코드로 들고 와서야 드러났다.
       * 그래서 아래 `emptyPools` 보고가 있다: 풀이 비면 **소리내어 실패**한다.
       * 무음 통과는 게이트가 아니다.
       */
      const pools: Record<string, string[]> = {
        "%MID_ACT%": (ep?.mids ?? []).flatMap((m: any) => (m.options ?? []).map(frag)),
        "%OBSTACLE_ACT%": (ep?.obstaclePlay?.options ?? []).map(frag),
        "%APPROACH_ACT%": (ep?.approaches ?? []).flatMap((a: any) =>
          Array.isArray(a?.options) ? a.options.map(frag) : [frag(a)]),
        "%PLAY_ACT%": (pal.playActions ?? []).map(frag),
        "%CELEBRATE_ACT%": (pal.celebrateActions ?? []).map(frag),
        /* 해법 카드 풀도 빠져 있었다 — 해법은 조력자 쌍마다 갈리므로
           그 시드의 challengeSet 양쪽 해법을 모두 넣는다. */
        "%SOL1_ACT%": [0, 1].flatMap((b) => {
          const cs: any = pal.challengeSets?.[ep?.crisisSingle?.[b] ?? -1];
          return (cs?.solutions ?? []).map(frag);
        }),
      };
      for (const [tok, frags] of Object.entries(pools)) {
        if (frags.length === 0) emptyPools.add(`${theme} ${tok}`);
      }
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
if (emptyPools.size) {
  console.log(`\n🔴 카드 풀이 비어 있다 — 이 자리는 «통과»가 아니라 «안 봤다»다:`);
  for (const e of [...emptyPools].sort()) console.log(`   · ${e}`);
  console.log(`   팔레트 접근자 이름이 바뀌었는지 확인할 것(이 게이트가 실제로 당한 사고다).`);
}
process.exit(hits || emptyPools.size ? 1 : 0);
