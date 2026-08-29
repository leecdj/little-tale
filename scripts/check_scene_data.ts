/**
 * check_scene_data.ts — **산문과 그림 데이터가 어긋났는지** 본다.
 *
 * ## 왜 (2026-08-22 실사고)
 * 가족 s2B 산문은 처음부터 «접시»인데 소품표엔 «바구니»만 있어서, 구운 그림마다 **본문에 없는
 * 바구니**가 들어갔다. 저작 게이트(`check_book_prose`)는 산문만 보고, 이미지 게이트는 없다 —
 * 그래서 이 어긋남을 **사람이 그림을 굽고 눈으로 볼 때까지** 아무도 몰랐다.
 * 재저작이 다섯 테마 남았고 라운드마다 산문이 바뀌므로, 같은 사고가 계속 날 자리다.
 *
 * ## 무엇을 보나 — 넷
 * ① **소품 실재**: 소품표가 가진 «운반 사물»이 그 책 산문에 한 번도 안 나오면 어긋남이다.
 *    (반대 방향은 안 본다 — 산문의 모든 명사를 소품으로 요구하면 오탐이 폭발한다.)
 * ② **무대 수**: 본문 전체가 최소 3곳을 지나야 한다. 무대가 둘이면 «그림이 다 비슷하다»가 된다.
 * ③ **조역 미등재**: 산문이 부르는 인물(`extract_scene_extras`)이 `companionSceneExtras`에 없으면
 *    그 쪽에서 그 인물은 **그리지 말라고 명령**받는다(캐스트 밖 = 군중 금지).
 * ④ **연속 같은 무대 + 같은 카메라**: 두 쪽이 배경도 카메라도 같으면 한 장처럼 읽힌다.
 *
 * 🔴 이 검사가 **못 하는 것**(사람 몫):
 *   · 소품 «디자인»이 산문과 맞는지 — 이름만 대조한다(바구니↔접시는 잡지만 «빨간 바구니↔파란 바구니»는 못 잡는다)
 *   · 무대 묘사가 그 쪽 사건에 맞는지 — 개수만 센다
 *   · 조역의 외형이 캐스트와 구별되는지 — 등재 여부만 본다(같은 종이면 실루엣을 갈라야 하는데 그건 저작 판단)
 *   · **무리**(아이들·친구들·사람들) — 그건 `crowd` 축이라 여기서 안 본다. 무리가 빠졌는지는 렌더로만 보인다.
 *
 * 사용: node scripts/check_scene_data.ts [테마…]     (기본 = 48권 전수)
 * 종료 코드: 0 = 통과 · 1 = 어긋남 있음
 */
import { readFileSync, readdirSync } from "node:fs";
import { sceneColumnsFor } from "../supabase/functions/_shared/prompts/companionSceneColumns.ts";
import { sceneExtrasFor } from "../supabase/functions/_shared/prompts/companionSceneExtras.ts";
import { sceneSafe } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";

const DIR = "docs/content/book-prose-candidates";
const THEME_KO: Record<string, string> = {
  family: "가족", adventure: "모험", friendship: "우정", growth: "성장", magic: "마법", nature: "자연",
};

/**
 * 소품 이름(EN) → 산문에서 찾을 한국어. **아이가 들고 다니거나 사건이 걸리는 사물만** 담는다 —
 * 배경 가구까지 넣으면 오탐이 는다(산문은 무대를 일일이 부르지 않는다).
 */
const CARRIED: Array<[RegExp, string[]]> = [
  [/\bbasket\b/i, ["바구니"]],
  [/\bplate\b/i, ["접시"]],
  [/\bbox\b/i, ["상자", "박스"]],
  [/\bbag\b|\bbackpack\b/i, ["가방", "배낭", "봉투"]],  // 밀가루 «봉투» — 첫 실행에서 오탐으로 잡혔다
  [/\bcup\b|\bmug\b/i, ["컵", "잔"]],
  [/\bbottle\b/i, ["병"]],
  [/\bumbrella\b/i, ["우산"]],
  [/\blantern\b|\bflashlight\b|\btorch\b/i, ["손전등", "등불", "랜턴"]],
  [/\bkite\b/i, ["연"]],
  [/\bblanket\b/i, ["담요", "이불"]],
  [/\bletter\b|\bnote\b/i, ["편지", "쪽지"]],
];

type Finding = { book: string; gate: string; detail: string };
const findings: Finding[] = [];

/**
 * 쪽별 카메라 — `companionSceneSpec`의 SHOT 배치를 이 검사가 쓰는 만큼만 옮겨 적은 것.
 *
 * 🔴 **길이가 장수와 묶여 있다.** 장수를 바꾸면 이 표는 짧아진 채 남고, `SHOTS[p-1]`이
 *    `undefined === undefined`로 **참**이 돼 «연속 동일»이 전 권에서 오탐으로 터지거나
 *    (같은 무대일 때) 반대로 조용히 새는 자리가 생긴다. 그래서 여기서 명시 실패로 막는다.
 */
const SHOTS = ["establishing", "full", "medium", "close", "medium", "full", "close",
  "establishing", "close", "medium", "full", "medium", "close", "medium", "establishing"];
if (SHOTS.length !== STORYBOOK_PAGE_COUNT) {
  console.error(
    `✖ 카메라 표가 ${SHOTS.length}칸인데 계약은 ${STORYBOOK_PAGE_COUNT}장이다 — ` +
    `장수를 바꿨으면 SHOTS를 그 장수로 다시 저작하라(접기 금지 · ADR-0047).`,
  );
  process.exit(1);
}

const themes = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const files = readdirSync(DIR)
  .filter((f) => f.endsWith("-15p.json"))
  .filter((f) => themes.length === 0 || themes.some((t) => f.startsWith(`${t}-`)))
  .sort();

for (const f of files) {
  const j = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as { branch?: number; pages: string[] };
  const key = f.replace("-15p.json", "");
  const [theme, seedKey] = key.split("-");
  const seed = Number(seedKey.match(/s(\d)/)![1]);
  const branch = j.branch === 1 ? 1 : 0;
  const label = `${THEME_KO[theme] ?? theme} ${seedKey}`;
  const prose = j.pages.join("\n");
  const cols = sceneColumnsFor(theme, seed, branch);
  if (!cols) continue; // 미저작 에피소드 — 프롬프트가 현행 유지라 검사 대상 아님

  // ⓪ 장수 — 무음 봉인 (10장 전환 Phase 1 · ADR-0047)
  // 아래 네 검사는 전부 `1..STORYBOOK_PAGE_COUNT`를 돈다. 장수가 다른 책이 오면 남는 쪽은
  // 산문이 `undefined`(검사 안 됨)이고 모자란 쪽은 소품표가 `undefined`(검사 안 됨)라,
  // **어긋남 0건**이 뜬다. 그건 «맞다»가 아니라 «안 봤다»다.
  if (j.pages.length !== STORYBOOK_PAGE_COUNT) {
    findings.push({
      book: label, gate: "장수",
      detail: `산문 ${j.pages.length}장 — 계약은 ${STORYBOOK_PAGE_COUNT}장. 쪽 단위 대조가 이 권을 건너뛴다`,
    });
    continue;
  }

  // ① 소품 실재 — 표에 있는 운반 사물이 산문에 없다
  const props = new Set<string>();
  for (let p = 1; p <= STORYBOOK_PAGE_COUNT; p++) for (const s of cols[p]?.props ?? []) props.add(s);
  for (const prop of props) {
    for (const [en, kos] of CARRIED) {
      if (!en.test(prop)) continue;
      if (kos.some((ko) => prose.includes(ko))) continue;
      findings.push({
        book: label, gate: "소품 실재",
        detail: `소품표의 «${kos[0]}»(${prop.slice(0, 34)}…)가 산문에 한 번도 안 나온다 — 본문에 없는 물건이 그림에 들어간다`,
      });
    }
  }

  // ② 무대 수
  const stages = new Set(Array.from({ length: STORYBOOK_PAGE_COUNT }, (_, i) => cols[i + 1]?.scenery).filter(Boolean));
  if (stages.size < 3) {
    findings.push({ book: label, gate: "무대 수", detail: `${STORYBOOK_PAGE_COUNT}쪽이 무대 ${stages.size}곳만 지난다 — 그림이 서로 닮는다(최소 3)` });
  }

  // ③ 조역 미등재 — 산문이 부르는데 그리지 말라고 명령받는 인물
  const extras = sceneExtrasFor(theme, seed, branch);
  // 🔴 **무리는 빼야 한다**(아이들·친구들·사람들). 그건 조역이 아니라 `crowd` 축이 담당하고
  //    (W1 저작 쪽 표·W2 공공장소 상시), 그걸 모르고 세면 우정 테마 한 권에서만 7건이 겹쳐 나온다
  //    — 첫 실행에서 17건 중 12건이 이 오탐이었다. 개인으로 불리는 인물만 본다.
  const PEOPLE = ["엄마", "아빠", "할머니", "할아버지", "형", "누나", "언니", "오빠", "동생",
    "아저씨", "아주머니", "선생님"];
  for (let p = 1; p <= STORYBOOK_PAGE_COUNT; p++) {
    const registered = new Set((extras?.[p] ?? []).map((e) => e.name));
    // 🔴 **그림은 대사를 안 그린다.** 「이건 엄마 별, 이건 아빠 별!」은 언급이지 등장이 아니다 —
    //    첫 실행에서 이 다섯 건이 전부 대사였다. 판정은 서술문(sceneSafe)에서만 한다.
    const line = sceneSafe(j.pages[p - 1]);
    for (const who of PEOPLE) {
      // 낱말 경계 — «곰인형»의 «형»을 인물로 세지 않는다.
      if (!new RegExp(`(?<![가-힣])${who}(?:가|는|이|를|을|도|와|과|의|한테|에게|랑|야|아|님)?(?=[\\s.,!?…"”'’)])`).test(line)) continue;
      if ([...registered].some((r) => r.includes(who))) continue;
      findings.push({
        book: label, gate: "조역 미등재",
        detail: `p${p} 산문이 «${who}»를 부르는데 등재가 없다 — 캐스트 밖이라 그림에서 금지된다 (extract_scene_extras로 확인)`,
      });
    }
  }

  // ④ 연속 같은 무대 + 같은 카메라
  for (let p = 2; p <= STORYBOOK_PAGE_COUNT; p++) {
    if (cols[p]?.scenery && cols[p]?.scenery === cols[p - 1]?.scenery && SHOTS[p - 1] === SHOTS[p - 2]) {
      findings.push({ book: label, gate: "연속 동일", detail: `p${p - 1}·p${p} 무대도 카메라도 같다 — 두 쪽이 한 장처럼 읽힌다` });
    }
  }
}

const byGate = new Map<string, Finding[]>();
for (const f of findings) byGate.set(f.gate, [...(byGate.get(f.gate) ?? []), f]);
console.log(`대상 ${files.length}권 · 어긋남 ${findings.length}건\n`);
for (const [gate, list] of byGate) {
  console.log(`■ ${gate} (${list.length})`);
  for (const f of list) console.log(`   ${f.book} — ${f.detail}`);
  console.log("");
}
if (!findings.length) console.log("어긋남 없음 — 다만 이 검사가 못 보는 것이 있다(파일 상단 주석).");
process.exit(findings.length ? 1 : 0);
