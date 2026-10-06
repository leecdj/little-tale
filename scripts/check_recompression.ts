/**
 * check_recompression.ts — 재압축이 «흘린 줄»을 전수로 보여 준다.
 *
 * 🔴 이 게이트가 생긴 이유. 15장→10장 전환에서 **같은 사고가 열 번** 났다:
 *    두 쪽을 한 쪽으로 접으면서 **결과 문장은 남기고 원인 문장만 지운 것**.
 *      · 「또 미끄러질 뻔했어요」는 남기고 「바닥이 미끄럽다」를 지웠다
 *      · 「눈이다, 빨간 눈!」은 남기고 「낙엽을 뿌렸다」를 지웠다
 *      · 「바람이 장난쳤나 봐」는 남기고 「왜 뒤집혔을까?」를 지웠다
 *    사람 렌즈 셋을 돌려야 겨우 잡혔고, 매번 다 잡히지도 않았다.
 *
 * 이 게이트는 «옳고 그름»을 판정하지 않는다 — 그건 기계가 못 한다.
 * 대신 **«눈으로 본 것을 강제»한다**: 병합 원본(옛 쪽)의 줄 중 10장본 어디에도
 * 남지 않은 것을 전부 세어서 보여 준다. 흘린 줄은 정상일 수도 있다(줄이는 게 목적이니까).
 * 잘못은 «흘렸다»가 아니라 **«흘린 줄을 안 봤다»**이다.
 *
 * 🔴 **1:1 로 대응하는 쪽도 검사한다.** 10장본은 복사가 아니라 다시 쓴 글이다 —
 *    그 가정을 틀리게 둔 동안 48권 중 21권이 같은 자리(새p6)에서 원인 줄을 잃고 있었다.
 *
 *   npx tsx scripts/check_recompression.ts <theme>          # 8권
 *   npx tsx scripts/check_recompression.ts <theme> --quiet  # 요약만
 */
import { readFileSync, existsSync } from "node:fs";

const D = "docs/content/book-prose-candidates";
/** 10장 골격(ADR-0047). 값이 배열이면 그 옛 쪽들을 «병합»해 만든 쪽이다. */
const MAP: Record<number, number[]> = {
  1: [1, 2], 2: [3], 3: [4], 4: [5], 5: [6, 7],
  6: [8], 7: [9], 8: [10], 9: [11], 10: [12, 14, 15],
};
/** 옛 13 = 회수 쪽. 폐지가 결정이므로 «흘림»으로 세지 않는다 — 대신 따로 보여 준다. */
const RETIRED = 13;

const theme = process.argv[2];
const quiet = process.argv.includes("--quiet");
/** `--cause` — 흘린 줄 전부가 아니라 **「원인만 사라진 모양」**만 추린다(아래 CAUSE 주석). */
const causeOnly = process.argv.includes("--cause");
if (!theme) { console.error("사용법: check_recompression.ts <theme> [--quiet]"); process.exit(2); }

const norm = (s: string) =>
  s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, "").trim();

/**
 * `--cause` 가 추리는 모양 — 편집장이 `growth-s1B` 에서 읽다가 잡은 그 형태다.
 *
 *   옛p8 **마지막 줄** = 원인  「그때 오른발이 왼발에 콩 걸렸어요.」  ← 사라졌다
 *   옛p9 첫 줄        = 결과  「발과 발이 서로 꼬여 버렸어요.」      ← 살아남았다
 *
 * 그래서 조건 둘: ⑴**쪽 끝 두 줄** 안에서 사라졌고 ⑵원인을 알리는 말을 달고 있다.
 * 🔴 이건 **판정이 아니라 좁히기**다 — 전부 보면 48권에 1,400줄이라 아무도 안 읽는다.
 *    여기 걸린 것도 정상일 수 있다. 다만 **읽어는 봐야 하는 줄**이다.
 */
const CAUSE =
  /(그때|그러자|그런데|바람에|때문에|하는 바람|걸렸|미끄러|부딪|넘어|쏟아|흔들|빠졌|꼬였|엉켰|놓쳤|떨어졌)/;

let books = 0, dropped = 0, merged = 0;
for (const s of [0, 1, 2, 3]) for (const br of ["A", "B"]) {
  const key = `${theme}-s${s}${br}`;
  const f10 = `${D}/${key}-10p.json`, f15 = `${D}/${key}-15p.json`;
  if (!existsSync(f10) || !existsSync(f15)) continue;
  books++;
  const a = JSON.parse(readFileSync(f10, "utf8")) as { pages: string[] };
  const b = JSON.parse(readFileSync(f15, "utf8")) as { pages: string[] };
  // 10장본 전체를 한 덩어리로 본다 — 줄이 다른 쪽으로 옮겨 갔어도 «남아 있다»로 센다
  const alive = new Set(a.pages.flatMap((p) => p.split("\n")).map(norm));
  const lost: Array<[number, number, string]> = [];
  for (const [newP, olds] of Object.entries(MAP)) {
    /* 🔴 **1:1 쪽도 본다**(2026-10-07 수정). 종전엔 `olds.length < 2` 를 「그대로 이월한 쪽은
       흘릴 것이 없다」며 건너뛰었다 — **그 가정이 틀렸다.** 10장본은 15장본의 복사가 아니라
       **다시 쓴 글**이라, 1:1 로 대응하는 쪽에서도 줄이 사라진다.

       ⚠️ 실제로 놓친 것: `growth-s1B` 새p6(←옛p8)에서 **위기를 촉발하는 원인 줄**
       「그때 오른발이 왼발에 콩 걸렸어요.」가 사라졌다. 그래서 새p7 이
       「그때 발이 뒤죽박죽 엉켰어요」로 **이유 없이** 시작하고, 같은 쪽의 조력자 대사
       「괜찮아, **천천히**, 여기만 봐!」가 «빨라진 적 없는 아이»에게 걸린다.
       편집장이 읽다가 잡았다 — 이 게이트가 잡았어야 할 것을.

       고치고 나니 **48권 중 21권이 똑같이 새p6 에서 원인 줄을 잃고 있었다.**
       한 쪽이 아니라 **자리**의 문제다(옛p8 = 성공 직후 위기가 트리거되는 쪽). */
    merged++;
    for (const oldP of olds) {
      const all = (b.pages[oldP - 1] ?? "").split("\n").filter((l) => l.trim());
      // `--cause` 는 **쪽 끝 두 줄**만 본다 — 원인이 쪽 끝에서 사라질 때 다음 쪽 결과가 고아가 된다.
      const scan = causeOnly ? all.slice(-2) : all;
      for (const line of scan) {
        if (alive.has(norm(line))) continue;
        if (causeOnly && !CAUSE.test(line)) continue;
        lost.push([Number(newP), oldP, line]);
      }
    }
  }
  dropped += lost.length;
  if (quiet) { console.log(`  ${key}: 흘린 줄 ${lost.length}`); continue; }
  console.log(`\n▣ ${key} — 재압축에서 흘린 줄 ${lost.length}`);
  let cur = 0;
  for (const [newP, oldP, line] of lost) {
    if (newP !== cur) { console.log(`  ── 새p${newP}`); cur = newP; }
    console.log(`     [옛p${oldP}] ${line}`);
  }
  const ret = (b.pages[RETIRED - 1] ?? "").split("\n").filter((l) => l.trim() && !alive.has(norm(l)));
  if (ret.length) console.log(`  ── 폐지한 회수 쪽(옛p${RETIRED}) — ${ret.length}줄, 결정이므로 흘림이 아니다`);
}
console.log(`\n${books}권 · 검사한 쪽 ${merged} · 흘린 줄 ${dropped}`);
console.log("🔴 이 목록은 «틀렸다»가 아니라 «봤는가»를 묻는다 — 흘린 줄이 뒤 쪽에서 지목당하면 그게 결함이다.");
if (!causeOnly) console.log("💡 `--cause` 를 붙이면 «원인만 사라진 모양»만 추린다(읽을 분량으로).");
