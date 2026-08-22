/**
 * extract_scene_extras.mjs — [R3 2026-08-22] 산문이 부르는데 **캐스트에 없는 인물**을 뽑는다.
 *
 * ## 왜 (편집장 실지적 2026-08-22)
 * 가족 s2B p9 본문은 «옆집 강아지 바둑이»가 달려 나와 뛰어오르는 장면인데, 그림 프롬프트의
 * 캐스트는 주인공+조력자 둘뿐이고 `EXACTLY 2 CHARACTERS … NO ONE else` + «다른 동물 금지»가
 * 붙는다. **사건의 상대를 그리지 말라고 시키는** 셈이다. 조력자가 강아지로 뽑히면 화면의 유일한
 * 강아지가 조력자라, 모델은 조력자에게 바둑이 행동을 시킨다.
 *
 * 원인은 캐스트가 **역할 표**(hero·helper·helpee)에서만 나오고 **산문을 안 읽는다**는 것이다.
 *
 * ## 어떻게 뽑나
 * 후보 JSON(토큰이 살아 있는 저작 원본)을 읽는다. `%HELPER_가%`·`{주인공:이는}` 은 치환 전이라
 * 지우면 **글자로 적힌 인물만** 남고, 그게 정확히 «역할 표에 없는 인물»이다. 거기서 그 책의
 * helpee(팔레트가 이미 캐스트로 올리는 인물)를 뺀다.
 *
 * 🔴 **과탐지가 곧 실패다.** 1차 판은 «…이+조사» 를 전부 이름으로 봤다가 달력·스티커·마룻바닥까지
 *    주워 120쪽 중 96쪽을 표시했다 — 그런 표는 편집장이 못 읽는다. 그래서 규칙을 좁혔다:
 *      ① 사람·동물 **보통명사**는 사전으로만 (엄마·할아버지·선생님·아이들…)
 *      ② 고유명은 «…이» 로 끝나고 **책 안에서 2쪽 이상** 불리는 것만 (바둑이·댕댕이)
 *      ③ 그 책의 helpee 이름과 같으면 뺀다 — 이미 캐스트다
 *
 * 이 스크립트는 **판정하지 않는다.** 뽑아서 표로 내고, 편집장이 승인한 것만 저작 테이블로 간다
 * (결정 브리프 R3-나안).
 *
 * 사용: node scripts/extract_scene_extras.mjs [테마…] [--json out.json] [--emit-table]
 *   --emit-table : 승인된 후보를 **붙여넣을 수 있는 TS 블록**으로 낸다(companionSceneExtras.ts용).
 *                  외형(look)은 비워 두고 나온다 — 그건 저작이라 사람이 채운다.
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { goalPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { sceneSafe } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";

const DIR = "docs/content/book-prose-candidates";

/** 사람을 가리키는 보통명사 — 이건 거의 언제나 «캐스트 밖 인물»이다. */
const PEOPLE = [
  "엄마", "아빠", "할머니", "할아버지", "형", "누나", "언니", "오빠", "동생",
  "아저씨", "아주머니", "이모", "삼촌", "선생님", "친구들", "아이들", "사람들",
];
/** 동물 보통명사 — 그 책 helpee가 동물이면 helpee를 가리킬 수 있어 **검토** 칸으로 뺀다. */
const ANIMALS = ["강아지", "고양이", "토끼", "다람쥐", "참새", "부엉이", "오리", "곰", "새"];
/** «…이»로 끝나지만 이름이 아닌 말. */
const NOT_NAME = new Set([
  "아이", "종이", "사이", "길이", "높이", "깊이", "먹이", "놀이", "미끄럼틀이", "이불이",
  "손잡이", "구슬이", "털이", "무릎이", "허리이", "목소리", "소리", "뿌리", "머리",
  // 실측 오탐(2026-08-22 1차 전수) — «…이»로 끝나는 사물.
  "꽃송이", "웅덩이", "덩이", "봉오리",
]);
/** 고유명 후보 — «…이» + 조사. 책 안에서 2쪽 이상 불려야 채택한다. */
const NAME_RE = /([가-힣]{2,4}이)(?:가|는|를|도|와|의|한테|에게|랑)[\s,.!?]/g;

const THEME_KO = { family: "가족", adventure: "모험", friendship: "우정", growth: "성장", magic: "마법", nature: "자연" };
const ROLE = ["무대 도착", "놀이", "발견", "곤경", "결심·조력자", "이동", "걸림돌", "본무대",
  "위기", "착지", "절정", "축하", "회수", "되짚기", "작별"];

/**
 * 🔴 **그림은 대사를 안 그린다.** 판정은 `sceneSafe`(대사·소리 제거본) 위에서 한다 —
 * 안 그러면 «이건 엄마 별, 이건 아빠 별!»(대사 속 언급)이 «엄마가 화면에 있다»로 잡힌다
 * (2026-08-22 실측: 가족 s1A의 엄마·아빠 4건이 전부 이 경우였다). 서술문에 이름이 있어야 등장이다.
 */
const strip = (s) => ` ${sceneSafe(s.replace(/%[A-Z0-9_가-힣]+%/g, " ").replace(/\{[^}]+\}/g, " "))} `;

/**
 * 보통명사는 **낱말 경계**로만 잡는다. 1차 판은 단순 `includes`라 «새어 나왔어요»의 «새»,
 * «곰인형»의 «곰»까지 인물로 셌다 — 조사나 구두점이 뒤따를 때만 인물이다.
 */
const wordHit = (text, w) =>
  // 🔴 **양쪽** 경계가 다 필요하다. 오른쪽만 봤더니 «곰인형이» 의 «형», «참새가» 의 «새» 가
  //    인물로 잡혔다(2026-08-22 실측 — 가족 s0B·s1B의 «형»은 전부 곰인형/호랑이 인형이었다).
  new RegExp(`(?<![가-힣])${w}(?:가|는|이|를|을|도|와|과|의|한테|에게|랑|야|아|님)?(?=[\\s.,!?…"”'’)])`).test(text);

const themes = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = readdirSync(DIR).filter((f) => f.endsWith("-15p.json"))
  .filter((f) => themes.length === 0 || themes.some((t) => f.startsWith(`${t}-`)))
  .sort();

const books = [];
for (const f of files) {
  const j = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"));
  const key = f.replace("-15p.json", "");
  const [theme, seedKey] = key.split("-");
  const seed = Number(seedKey.match(/s(\d)/)[1]);
  const branch = j.branch === 1 ? 1 : 0;
  const helpeeName = goalPairForSeed(theme, seed)[branch]?.helpee?.name ?? null;

  // ① 책 전체에서 고유명 빈도(쪽 수)를 먼저 센다 — 2쪽 이상만 이름으로 본다.
  const nameHits = new Map();
  j.pages.forEach((raw, i) => {
    const t = strip(raw);
    let m; NAME_RE.lastIndex = 0;
    while ((m = NAME_RE.exec(t))) {
      const w = m[1];
      if (NOT_NAME.has(w) || w === helpeeName) continue;
      (nameHits.get(w) ?? nameHits.set(w, new Set()).get(w)).add(i + 1);
    }
  });
  const names = [...nameHits.entries()].filter(([, pages]) => pages.size >= 2).map(([w]) => w);

  const pages = j.pages.map((raw, i) => {
    const t = strip(raw);
    const sure = [
      ...PEOPLE.filter((w) => wordHit(t, w)),
      ...names.filter((w) => wordHit(t, w)),
    ];
    const check = ANIMALS.filter((w) => wordHit(t, w) && !sure.some((s) => s.includes(w)));
    return { page: i + 1, role: ROLE[i], text: raw, sure, check };
  });
  const allSure = [...new Set(pages.flatMap((p) => p.sure))];
  const allCheck = [...new Set(pages.flatMap((p) => p.check))];
  if (allSure.length || allCheck.length) {
    books.push({ key, theme, themeKo: THEME_KO[theme] ?? theme, seed: seedKey, branch, label: j.label, helpeeName, pages, allSure, allCheck });
  }
}

const surePages = books.reduce((n, b) => n + b.pages.filter((p) => p.sure.length).length, 0);
console.log(`대상 ${files.length}권 · 캐스트 밖 인물이 불리는 책 **${books.length}권** · 해당 쪽 **${surePages}쪽**\n`);
for (const b of books) {
  const head = `${b.themeKo} ${b.seed}${b.helpeeName ? ` (helpee=${b.helpeeName})` : ""}`;
  console.log(`  ${head} — 확실: ${b.allSure.join(", ") || "없음"}${b.allCheck.length ? ` | 검토: ${b.allCheck.join(", ")}` : ""}`);
  for (const p of b.pages.filter((x) => x.sure.length || x.check.length)) {
    console.log(`    p${String(p.page).padStart(2)} ${p.role.padEnd(7)} ${[...p.sure, ...p.check.map((c) => `${c}?`)].join(" · ")}`);
  }
  console.log("");
}
const jsonIdx = process.argv.indexOf("--json");
if (jsonIdx > 0 && process.argv[jsonIdx + 1]) {
  writeFileSync(process.argv[jsonIdx + 1], JSON.stringify({ books }, null, 1));
  console.log(`표 저장: ${process.argv[jsonIdx + 1]}`);
}

/**
 * 등재용 TS 초안. **외형은 비워 둔다** — 「조력자와 확연히 다르게」는 저작 판단이라 기계가 못 쓴다
 * (같은 종이면 색이 아니라 실루엣을 갈라야 한다는 것을 2026-08-22에 두 번 만에 배웠다).
 */
if (process.argv.includes("--emit-table")) {
  console.log("\n── 붙여넣기 초안 (companionSceneExtras.ts) ──\n");
  for (const b of books) {
    const pages = b.pages.filter((p) => p.sure.length);
    if (!pages.length) continue;
    const names = [...new Set(pages.flatMap((p) => p.sure))];
    console.log(`// ── ${b.themeKo} ${b.seed} — 등장: ${names.join(", ")}`);
    // 상수 이름은 ASCII로 — 한글 식별자는 유효하지만 grep·리뷰가 어렵다.
    const idOf = new Map(names.map((n, i) => [n, `${b.theme.toUpperCase()}_${b.seed.toUpperCase()}_X${i + 1}`]));
    for (const n of names) console.log(`const ${idOf.get(n)}: SceneExtra = { name: "${n}", look: "TODO — 외형 한 줄(EN). 캐스트와 확연히 다르게" };`);
    console.log(`const ${b.theme.toUpperCase()}_${b.seed.toUpperCase()}_EXTRAS: EpisodeSceneExtras = {`);
    for (const p of pages) {
      const list = p.sure.map((n) => `{ ...${idOf.get(n)}, action: "TODO" }`).join(", ");
      console.log(`  ${p.page}: [${list}],  // ${p.role} — ${p.text.split("\n")[0].slice(0, 34)}…`);
    }
    console.log("};\n");
  }
  console.log("🔴 «언급»과 «등장»을 사람이 갈라라 — 회상·대사 속 이름은 화면에 없다.");
}
