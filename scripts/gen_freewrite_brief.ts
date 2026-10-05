/**
 * gen_freewrite_brief.ts — 자유 재저작 핸드오프 브리핑 8권 생성.
 *
 * 편집장 지시(2026-09-22)는 「동화책 작성 규칙 없애고 **지켜야 할 것만** 알려주고
 * 자유롭게 재미있게」였다. 그래서 이 브리핑은 **문체 규칙을 주지 않는다** — 토큰·장면·안전·
 * 부록 낱말처럼 «깨지면 제품이 깨지는 계약»만 싣고, 문장은 작가에게 맡긴다.
 *
 *   npx tsx scripts/gen_freewrite_brief.ts <theme> [출력디렉토리]
 *
 * 🔴 **값을 손으로 옮기지 않는다.** 카드 풀·부록 표제어·드롭 레지스트리는 테마마다 다르고,
 * growth 라운드에서 s0B의 MID 드롭을 손으로 적었다가 magic은 값이 달랐다(`magic:0:0`).
 * 전부 팔레트·사전·`companionBook.ts`에서 읽는다.
 *
 * 경위: 이 생성기는 원래 세션 스크래치패드에 있었고 **2026-09-28에 소실됐다**(마법 8권
 * 1차본과 함께). 그래서 리포로 옮겼다 — 테마마다 재사용하는 도구는 임시 폴더에 두지 않는다.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {
  paletteV2For, episodeFor, goalPairForSeed, helperPairForSeed,
} from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { distinctiveWordsFor } from "../src/lib/appendix/wordDictionary.ts";
import { BOOK_PROSE_DIR } from "./bookProseFiles.ts";

const THEME = process.argv[2];
if (!THEME) {
  console.error("사용: npx tsx scripts/gen_freewrite_brief.ts <theme> [출력디렉토리]");
  process.exit(1);
}
const OUT = process.argv[3] ?? `/tmp/freewrite-${THEME}-brief`;
mkdirSync(OUT, { recursive: true });

const PALETTE_SRC = "supabase/functions/_shared/prompts/companionPalette.ts";
const BOOK_SRC = "supabase/functions/_shared/prompts/companionBook.ts";
const palSrc = readFileSync(PALETTE_SRC, "utf8");
const bookSrc = readFileSync(BOOK_SRC, "utf8");

/** 카드 id의 책 주입 문장. bookFrag가 없으면 챗 문구로 폴백하고 그렇다고 표시한다. */
function fragOf(id: string): string {
  const esc = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const at = palSrc.search(new RegExp(`"?id"?:\\s*"${esc}"`));
  if (at < 0) throw new Error(`카드 id 없음: ${id}`);
  const win = palSrc.slice(at, at + 600);
  const frag = win.match(/"?bookFrag"?:\s*"((?:[^"\\]|\\.)*)"/);
  if (frag) return JSON.parse(`"${frag[1]}"`);
  const val = win.match(/"?value"?:\s*"((?:[^"\\]|\\.)*)"/);
  if (val) return `${JSON.parse(`"${val[1]}"`)} (챗 문구 — 책에서는 존댓말 행동절로 치환)`;
  throw new Error(`bookFrag/value 없음: ${id}`);
}
function helperArtOf(label: string): string {
  const m = palSrc.match(new RegExp(`art:\\s*"((?:[^"\\\\]|\\\\.)*)"[^\\n]*?label:\\s*"${label}"`))
    ?? palSrc.match(new RegExp(`label:\\s*"${label}"[^\\n]*?art:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  return m ? JSON.parse(`"${m[1]}"`) : "";
}

/* 드롭 레지스트리 — 테마마다 다르므로 코드에서 읽는다. */
const APPROACH_GOAL: Record<string, (0 | 1 | null)[]> = {};
for (const m of bookSrc.matchAll(/"([a-z]+):(\d)":\s*\[([^\]]+)\]/g)) {
  if (m[1] !== THEME) continue;
  APPROACH_GOAL[`${m[1]}:${m[2]}`] = m[3].split(",").map((x) => {
    const v = x.trim();
    return v === "null" ? null : (Number(v) as 0 | 1);
  });
}
const MID_DROP = new Set<string>();
for (const m of bookSrc.matchAll(/"([a-z]+):(\d):(\d):%MID_ACT%"/g)) {
  if (m[1] === THEME) MID_DROP.add(`${m[1]}:${m[2]}:${m[3]}`);
}

/** 테마 반복 엔진 — 저작 표준 §5(유튜브 상위 작품 구조에서 채택). */
const SIGNATURE: Record<string, string> = {
  growth: '성장 테마의 반복 엔진은 "시도·실패·재시도"입니다: 3쪽에서 첫 시도가 막히고, 6쪽에서 **다른 모양으로** 실패하고, 9쪽에서 마침내 됩니다. 9쪽의 성공은 앞의 실패들이 심어 준 것에서 나와야 합니다.',
  magic: '마법 테마의 반복 엔진은 "누적"입니다: 2·4·6쪽에 세 가지가 쌓이고, 9쪽에서 그 셋이 한꺼번에 작동해 목표를 이룹니다. 쌓이는 셋은 서로 다른 것이어야 합니다.',
  nature: '자연 테마의 반복 엔진은 "부름과 응답"입니다: 3쪽과 6쪽에서 불러도 대답이 없고, 9쪽에서 마침내 응답이 옵니다. 똑같은 문장의 기계적 반복보다 점층(부름이 커지거나 간절해짐)을 쓰세요.',
  adventure: '모험 테마의 반복 엔진은 "3회 시도 + 판이 커짐"입니다: 3·6·9쪽에서 시도하되 매번 판이 커집니다.',
  family: '가족 테마의 반복 엔진은 "소리 단서 연쇄"입니다: 2·4·6쪽에 소리 단서가 쌓이고 9쪽에서 그 답이 밝혀집니다.',
  friendship: '우정 테마의 반복 엔진은 "문답 반복"입니다: 3쪽에서 막히고, 6쪽에서 또 막히고, 9쪽에서 열립니다.',
};

/** 편집장 반려에서 접은 금지 — 원장(`docs/content/editor-review-ledger.md`)과 한 쌍이다. */
const FORBIDDEN = `[반드시 피할 것 — 편집장이 이 결함으로 판을 반려했습니다]
- 🔴 **쌓인 것·겪은 것을 낱말로 세어 읊는 구호 금지**(2026-09-23): 「만나서 하나, 약속해서 둘, 주문으로 셋!」
  「손, 약속, 목소리! 다 모였어!」처럼 앞에서 쌓은 것을 이름으로 나열하면 이야기가 아니라 요약이 됩니다.
  쌓인 것들이 **작동하는 장면**으로 보여 주고, 그걸 되짚는 대사는 넣지 마세요.
- 🔴 **1쪽 끝 낌새는 소리·기척까지**(2026-09-23): 「어? 누가 코 골아?」처럼 정체를 절반 밝히면 2쪽
  발견이 죽습니다. 1쪽은 「무슨 소리지?」까지, 무엇인지는 2쪽에서 알게 하세요.
- 🔴 **반응보다 원인이 먼저**: 울기 전에 달래거나, 웃을 이유 없이 웃거나("에취!" 하고 까르르 웃는 식),
  막힌 적 없는데 뚫리면 반려입니다. 앞뒤 상태가 어긋나도("조금 움직였다" 다음 줄에 "꿈쩍도 안 했다") 반려입니다.
- 🔴 **만든 합성어로 사물을 부르지 않습니다**: 「빛 방석」처럼 아이가 모르는 애칭 ✗ → 아는 낱말 조합으로(「빛 동그라미」).
- 🔴 **축하 직전 환호는 정확히 1회**: 10쪽 축하 카드가 "한 번 더 외쳤어요" 꼴이라 앞선 환호가 2회면 세 번 겹칩니다.
- 🔴 **낱말은 정확하게**: "별이 다시 웃어" ✗ → "별이 다시 빛났어" ✓
- 🔴 **장소·사물 이름을 권 안에서 흔들지 마세요**(2026-10-02): 「작은 옆문으로 가자」 하고 뒤에서
  「커다란 성문이 열렸다」가 되면(그 사이 옮겨 간 줄 없이) 아이는 어디인지 잃습니다. 한 이름으로
  통일하거나, 옮겨 갔다는 사실을 한 줄로 쓰세요. **원문이 흔들려 있어도 여기서 고쳐 주세요.**
- 🔴 **만지기만 하고 맛을 알 수 없습니다**(2026-10-02, 두 권 재발): 「벽을 톡 만졌지요 / "딸기 맛이야!"」는
  핥은 적이 없습니다. 만짐 → **냄새**로 쓰고, 맛은 입에 댄 줄이 선 다음에만 쓰세요.
- 🔴 **아이 이름과 겹치는 낱말을 주어로 쓰지 마세요**(2026-10-02, 마법 라운드에서 4건): 주인공 이름은
  아이가 정하는데 «하늘·바다·별·봄»처럼 사물 이름인 경우가 많습니다. 「하늘은 높았어요」·「하늘아,
  도와줘!」는 그 아이에게 「○○은 높았어요」로 읽혀 자기를 부르는 소리가 됩니다. 「밤하늘」·「창밖」·
  「구름」처럼 **한 낱말 더 붙인 이름**으로 쓰세요.
- 🔴 **토큰 줄의 주어는 카드 문장을 읽고 정합니다**(2026-10-05, 모험 라운드에서 2건): 카드 조각에
  「서로」·「바짝 붙어」·「나란히」처럼 **둘 이상이 있어야 성립하는 말**이 있으면 단수 주어를 쓰면
  비문이 됩니다 — 「하늘이는 **서로** 바짝 붙어 나란히 걸었어요」. 그 쪽의 카드 조각을 전부 소리 내어
  읽고, 하나라도 상호 동작이면 주어를 「둘은」·「셋은」으로 쓰세요.
- 🔴 **수단·감각을 미리 정하지 마세요**(모험 라운드에서 4건 — 가장 잘 재발합니다): 5·8·9쪽 리드인에
  「둘러보았지요」(보기)·「저기까지 어떻게 올라가지?」(오르기)·「귀를 쫑긋 듣자」(듣기)처럼 쓰면
  아이가 고른 카드가 **다른 감각·다른 수단**일 때 두 줄이 싸웁니다. 「그 자리에 가만히 멈춰 섰지요」·
  「어떻게 꺼내지?」처럼 **어떤 카드와도 성립하는 중립 동작**으로 여세요.
- 🔴 **쓸 사물은 그 앞에 손에 들려 있어야 합니다**(2026-10-05): 등불을 3쪽에서 비추려면 1쪽에
  「등불을 꼭 쥐고 들어섰지요」가 있어야 합니다. 뒤 쪽의 위기가 그 사물에 걸려 있을 때 특히.
- 🔴 **10쪽 선물·보상은 책 안에 이미 있던 것에서**(2026-10-05): 꽃이 한 번도 없던 가을 책에서
  「꽃반지를 선물로 주었어요」는 뜬금없습니다. 앞에서 심은 것(지붕의 클로버·시냇가의 조약돌)으로.
- 🔴 **마지막 쪽 첫 줄이 결과를 틀리게 요약하면 반려입니다**(2026-10-05): 「드디어 아기 토끼를
  찾았지요」 — 토끼는 2쪽에서 찾아 줄곧 동행했고 9쪽에 찾아낸 것은 집입니다. 무엇을 이뤘는지 정확히.
- 🔴 **위기 상태는 그친 줄 없이 사라지지 않습니다**(2026-10-05): 7쪽에 소나기가 쏟아졌으면
  9쪽에 「비가 뚝 그쳤어요」가 있어야 야외 축하가 성립합니다. 없앤 김에 **단서로 돌리면 더 좋습니다**
  (「젖은 흙이라 발자국이 더 또렷했지요」).
- 🔴 **한 쪽 안에서 2연속 금지 — 같은 의성어·같은 주어·같은 뜻의 대사**(2026-10-05, 모험에서 4건):
  「바람이 휙 / 연이 휙」·「{주인공:이는} … / {주인공:이는} …」·「"저기야!" / "저기 있어!"」는
  소리 내어 읽으면 바로 걸립니다. 그리고 **바람 소리와 주인공 입김에 같은 의성어를 쓰지 마세요**
  (바람 「후우」 + 민들레 부는 「후우」 → 누가 낸 소리인지 사라집니다).
- 🔴 **성공을 외친 다음 줄에서 실패하지 않습니다**(2026-10-05): 「"잡았다!" / 손을 뻗었지만 놓쳤지요」는
  읽어 주면 아이가 되묻습니다. 「"기다려, 잡아야 해!"」처럼 **아직 안 됐다는 말**로 외치세요.
- 🔴 **의태어는 그 동사와 실제로 쓰는 것만**(2026-10-05, 모험에서 6건): 떠는 건 「오들오들」(오돌오돌 ✗),
  처지는 건 「축」(폭 ✗ — 폭은 안기는 모양), 삼키는 건 「침을 꼴깍」(숨을 꼴깍 ✗), 「깡총 도착했다」 ✗,
  「폭폭 올라갔다」 ✗, 「사사삭 가로막다」 ✗(사사삭은 스치는 소리). 확신이 없으면 그 짝을 쓰지 마세요.
- 🔴 **첫 시도가 실패한 이유를 보여 주세요**(2026-10-05): 3쪽에서 안 된 까닭이 없으면 6쪽 성공도
  근거가 없습니다. **어긋나는 한 가지**를 심고(「그림 속 나무에만 구멍이 있었어요」) 뒤에서 회수하세요.`;

const CIRCLED = "①②③④⑤⑥⑦⑧";
const backgrounds = (paletteV2For(THEME) as any).backgrounds.map((b: any) => b.label ?? b) as string[];

for (let seed = 0; seed < 4; seed++) {
  const ep: any = episodeFor(THEME, seed);
  const goals = goalPairForSeed(THEME, seed);
  const helpers: any[] = helperPairForSeed(THEME, seed);
  for (const bi of [0, 1] as const) {
    const key = `${THEME}-s${seed}${bi === 0 ? "A" : "B"}`;
    const book = JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${key}-10p.json`, "utf8"));
    const cs: any = paletteV2For(THEME).challengeSets[ep.crisisSingle[bi]];
    const mids = (ep.mids?.[bi]?.options ?? []).map((o: any) => o.bookFrag ?? o.value);
    const obstacle = (ep.obstaclePlay?.options ?? []).map((o: any) => o.bookFrag ?? o.value);
    const plays = [0, 1, 2, 3].map((i) => fragOf(`${THEME}.play.${i}`));
    const celebrates = [0, 1, 2, 3].map((i) => fragOf(`${THEME}.celebrate.${i}`));
    const ag = APPROACH_GOAL[`${THEME}:${seed}`];
    const exA = fragOf(`${THEME}.explore.${seed}.a`), exB = fragOf(`${THEME}.explore.${seed}.b`);
    /* 목표 연동이 등재된 시드는 **그 목표에 맞는 카드만** 인쇄되고, 어긋난 카드를 고르면
       그 줄이 통째로 빠진다(카드 대체가 아니다 — companionBook.ts의 dropApproach). */
    const live = ag
      ? [ag[0] === null || ag[0] === bi ? exA : null, ag[1] === null || ag[1] === bi ? exB : null].filter(Boolean) as string[]
      : [exA, exB];
    const dropNote = ag
      ? "⚠️ 아이가 다른 쪽 카드를 고르면 **이 줄이 통째로 빠집니다** — 그 줄이 없어도 2쪽이 자연스럽게 이어지게 쓰세요."
      : "두 카드 모두 이 책에 꽂힐 수 있습니다.";
    const midDrop = MID_DROP.has(`${THEME}:${seed}:${bi}`);
    const dict = distinctiveWordsFor(THEME, backgrounds[seed], bi).map((w: any) => w.word);
    const sols = cs.solutions
      .map((x: any, i: number) => `  ${CIRCLED[i]} ${(x.bookFrag ?? x.result).replace(/\n/g, " ")}`)
      .join("\n");
    const helperLine = helpers
      .map((h) => `"${h.label}"(${helperArtOf(h.label) || "외형 정보 없음"})`)
      .join(" 또는 ");

    const brief = `[역할] 당신은 4~8세 아이에게 부모가 소리 내어 읽어 주는 한국어 그림책의 전문 작가입니다. 아래 책 한 권(10쪽)을 "구조는 그대로, 이야기는 더 재미있게" 다시 쓰는 것이 과제입니다. 아이가 이야기에 집중하고 몰입하게 — **문체 규칙은 드리지 않습니다.** 아래 [반드시 지킬 것]과 [반드시 피할 것]만 지키고, 문장·대사·유머·긴장은 완전히 자유입니다.

[맥락 — 이 책의 특수성]
- 이 책은 아이가 채팅에서 고른 선택지가 본문에 그대로 꽂히는 조립식 그림책입니다.
- 본문의 %대문자% 토큰과 {주인공:...} 표기는 시스템이 아이의 선택·이름으로 치환하는 자리입니다.
- 각 쪽의 그림은 이미 그 장면으로 그려져 있어, 장소·소품·사건의 종류는 바꿀 수 없습니다. 바꿀 수 있는 것은 문장뿐입니다.

[원문 — ${THEME} "${goals[bi].label}" (${book.background}), 10쪽]
${JSON.stringify({ theme: book.theme, background: book.background, branch: book.branch, label: book.label, pages: book.pages }, null, 2)}

[토큰에 실제로 꽂히는 문장들 — 카드 풀]
토큰이 있는 줄은 아래 풀의 어떤 문장이 꽂혀도 앞뒤가 자연스러워야 합니다. 하나라도 어색하면 그 쪽은 실패입니다.
- %PLAY_ACT% (1쪽, ${plays.length}종): ${plays.map((p, i) => `${CIRCLED[i]} ${p}`).join(" ")}
- %APPROACH_ACT% (2쪽): ${live.map((a) => `"${a}"`).join(" / ")} — ${dropNote}
- %OBSTACLE_ACT% (5쪽${ep.obstaclePlay?.question ? ` · ${ep.obstaclePlay.question}` : ""}): ${obstacle.map((o: string, i: number) => `${CIRCLED[i]} ${o}`).join(" ")}
- %MID_ACT% (6쪽, ${mids.length}종): ${mids.map((m: string, i: number) => `${CIRCLED[i]} ${m}`).join(" ")}${midDrop ? "\n  ⚠️ 이 책에서는 %MID_ACT% 줄이 실제 책에서 **통째로 빠집니다**. 토큰 줄은 그대로 두되, 그 줄이 없어도 6쪽이 이어지게 쓰세요." : ""}
- %SOL1_ACT% (8쪽, ${cs.solutions.length}종 — 완결 문장이 통째로 들어옵니다):
${sols}
- %CELEBRATE_ACT% (10쪽, ${celebrates.length}종): ${celebrates.map((c, i) => `${CIRCLED[i]} ${c}`).join(" ")}
- %HELPER_가% / %HELPER_와% : 조력자 이름+조사로 치환. 조력자는 ${helperLine} 중 아이가 고른 쪽 — 조력자가 하는 행동 문장은 **양쪽 모두 성립**해야 합니다(한쪽만 가능한 신체·소지품 동작 금지 — 🔴 **동물 조력자에게 「손」이 없습니다**: 「토끼가 손을 꼭 잡아 주었어요」 ✗ → 「곁에 바짝 붙어 주었어요」. 손뼉·손짓·주머니도 같습니다. 🔴 **이동 방식도 몸에 묶입니다** — 새는 「쪼르르」 달려오지 않고 네발짐승은 「포르르·팔랑팔랑」 날아오지 않습니다. 「쪼르르·포르르·팔랑팔랑·날아왔·헤엄」은 조력자 줄에 쓰지 말고 「곁으로 다가왔지요」처럼 방식을 비우세요. 코·귀·날개·부리·발톱·더듬이도 같습니다). 어른이 올 수 있는 자리면 조력자 대사에 1인칭 «나»를 쓰지 마세요(어른은 역할 이름으로 자기를 부릅니다 — 1인칭을 아예 빼면 누가 와도 성립).
- 이 책의 큰 위기(7쪽): "${cs.crisis}"

[반드시 지킬 것 — 기계 검사가 차단합니다]
1. 토큰은 철자 그대로, 지금 있는 쪽에 유지: %PLAY_ACT%(1) %APPROACH_ACT%(2) %OBSTACLE_ACT%(5) %MID_ACT%(6) %HELPER_와%+%SOL1_ACT%(8) %CELEBRATE_ACT%(10). {주인공:이가}·{주인공:이는} 표기도 형태 그대로.
   🔴 조력자 토큰은 **두 형태가 다 있어야 합니다** — %HELPER_가%(조력자가 주어인 줄)와 %HELPER_와%(주인공이 조력자와 함께 하는 줄). 하나만 쓰면 게이트가 반려합니다. 8쪽을 고쳐 쓰다가 %HELPER_와%를 잃는 일이 잦으니(작가 5명 중 2명) 제출 전에 두 철자를 각각 찾아보세요.
2. 조력자는 4쪽에서 처음 등장합니다. 1~3쪽에는 조력자도 %HELPER% 토큰도 넣지 마세요.
3. 장면 뼈대 유지(그림 고정): 원문 각 쪽의 장소·등장 사물·사건의 종류를 바꾸지 마세요. 새 장소·새 인물·새 사건 추가 금지.
4. 쪽 역할: 1 무대+놀이(사건 금지, 낌새는 쪽 끝) · 2 우연한 발견 · 3 문제 · 4 결심+조력자 합류 · 5 이동+작은 위기(그 쪽 안에서 해결) · 6 전진 · 7 큰 위기 · 8 리드인+%SOL1_ACT%(리드인은 "힘을 모았어요" 같은 상용구 말고 구체적 협력 동작 한 가지) · 9 절정 — 목표 달성, 단 위기를 "어떻게" 벗어났는지 방법을 특정하지 말 것(해법 카드 무엇이 와도 성립) · 10 보상+미래 동행 선언(궁금증 훅 금지, 여운으로 닫기).
5. 표기: 대사는 반드시 큰따옴표 " ". 서술은 존댓말(~했어요/~였지요/~했답니다), 반말 서술 금지. 각 쪽 **마지막 서술 문장**은 반드시 존댓말 종결(쉼표·말줄임으로 끝나는 서술 줄 금지 — 그런 비트는 따옴표 대사로). 대시(—) 금지, "~처럼" 직유 금지, "~것 같았어요/~듯했어요" 금지.
6. 분량: 쪽당 4~7줄, 공백 제외 90자 이하, 한 문장 18자 안팎.
7. 부록 표제어 ${dict.length}개가 본문 어딘가에 살아 있어야 합니다: ${dict.join(" · ")}. 책 뒤 낱말 게임이 이 사전에서 뽑아 "네 책에서 나온 낱말"이라고 아이에게 말하기 때문입니다. 문장은 통째로 바꿔도 되지만 낱말 자체는 남기세요.
8. 서술 어미는 "~었어요"만 연달아 쓰지 말고 "~었지요" "~했답니다"를 섞으세요(서술의 60% 이하가 "~어요"). 같은 어미가 이웃 줄에 2연속이면 반려입니다 — 특히 8쪽 해법 카드 뒤 줄.
9. 안전 — 아이가 따라 하면 위험한 행동 금지: 불·성냥·칼·가위·콘센트·혼자 물에 들어가기·차도 / 높은 곳(지붕·난간·절벽)에 오르거나 뛰어내리기 / 처음 본 열매·버섯·물약을 먹거나 마시기 / 낯선 이와 둘만의 비밀·몰래 따라가기.

${FORBIDDEN}

[재미 지향 — 여기가 당신의 자유 구간]
- 문장은 완전히 새로 써도 됩니다. 대사·유머·긴장·리듬을 마음껏 다시 설계하세요.
- ${SIGNATURE[THEME] ?? "이 테마의 반복 엔진을 살리세요."}
- 감정은 서술("가슴이 뛰었어요")보다 감탄+대사("우와! 저기 봐!")가 먼저.
- 1~9쪽의 마지막 줄은 다음 쪽을 넘기게 만드는 질문·외침·낌새로.
- 의성어는 사건에 붙는 효과음만. 장식용 나열 금지.
- 쪽마다 아주 짧은 문장(2~6자)을 1개 이상 — 리듬 낙차.
- 설명을 덧붙여 늘리지 마세요 — 고침은 지우거나 바꾸는 것으로만. 그림책 인과의 절반은 그림이 잇습니다.
- 판정 한 줄: 한 권 = 한 질문("${goals[bi].label}, 될까?"). 모든 쪽이 그 질문의 한 걸음이어야 합니다.

[출력 형식]
1. 입력과 동일한 JSON 구조(theme·background·branch·label 그대로, pages 배열 10개, 쪽 안 줄바꿈은 \\n).
2. 이어서 "바꾼 것 요약"을 5줄 이내.

[제출 전 스스로 검사]
- 토큰 6종이 정확한 쪽에 철자 그대로 있는가?
- 카드 풀의 어떤 조합이 꽂혀도 문장이 성립하는가? (특히 8쪽 — 해법 문장을 각각 넣어 소리 내어 읽어 볼 것)
- 조력자 문장이 두 조력자 모두 성립하는가?
- 부록 표제어 ${dict.length}개가 전부 본문에 살아 있는가?
- [반드시 피할 것]의 여섯 가지에 하나도 걸리지 않는가?
- 소리 내어 읽었을 때, 원문보다 웃기거나 조마조마한 순간이 2곳 이상 늘었는가?`;

    writeFileSync(`${OUT}/${key}.txt`, brief);
    console.log(`${key} — 표제어 ${dict.length} · 해법 ${cs.solutions.length}종${midDrop ? " · MID 드롭" : ""}${ag ? " · 탐색 목표연동" : ""}`);
  }
}
console.log(`\n브리핑 8권 → ${OUT}`);
console.log(`드롭 레지스트리 실측: APPROACH_GOAL ${JSON.stringify(APPROACH_GOAL)} · MID_DROP ${[...MID_DROP].join(",") || "없음"}`);
