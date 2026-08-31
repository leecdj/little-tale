/**
 * build_chat_review.ts — 챗 번역 **편집판** 데이터를 만든다.
 *
 * ## 왜 «턴 순서»인가
 * 저작 JSON은 키 순서(= 팔레트 구조 순서)라 사람이 읽으면 앞뒤가 안 맞는다.
 * 편집장이 판정하는 것은 «이 문장이 좋은가»가 아니라 **«아이가 이 순서로 들으면 말이 되는가»**다.
 * 그래서 실제 렌더러를 Q1~Q10 돌려 **그 턴이 실제로 조회한 키**를 순서대로 모은다
 * (`i18nLookup` seam). 목록을 손으로 적으면 저작이 바뀔 때 어긋난다.
 *
 * ## 무엇을 보여 주나
 * 칸마다 한국어 원문(참고)과 영어(고칠 것). 고친 것만 트레이에 쌓인다.
 *
 * 사용: node scripts/build_chat_review.ts <theme> <seed> [출력.json]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { goalPairForSeed, helperPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { walkChatStrings } from "../supabase/functions/_shared/prompts/chatI18nKeys.ts";
import { chatKindOf } from "./chatKind.ts";

const [theme = "family", seedArg = "0", outPath] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const seed = Number(seedArg);
const AUTHORED = "docs/content/chat-i18n/en.json";

const ko = new Map(walkChatStrings().map((e) => [e.key, e.ko]));
const en: Record<string, { ko?: string; en?: string }> =
  existsSync(AUTHORED) ? JSON.parse(readFileSync(AUTHORED, "utf8")) : {};

/**
 * 키 → 그 문장이 나오는 턴.
 *
 * ⚠️ 처음엔 렌더러를 턴마다 돌려 «조회한 키»로 나누려 했는데 안 된다 — 렌더러는 에피소드를
 *    **통째로** 지역화해서 Q1이 전 키를 다 조회한다. 그래서 이름으로 판정한다.
 *    이건 **표시 순서일 뿐**이라 어긋나도 버그가 아니고, 모르는 것은 «그 밖»으로 모인다.
 */
function turnOf(key: string): number {
  const k = key.replace(/^[a-z]+\./, "");                 // 테마 접두 제거
  const ep = k.replace(/^episodes\.\d+\./, "");           // 에피소드 접두 제거
  if (/^(greetings|greetingsChat|invite|inviteChat)/.test(k) || /^play\.\d/.test(k)) return 1;
  if (/^(sense|senseChat|senseQuestion|approaches)/.test(ep) || /^explore\./.test(k) || /^ep\d+\.approach/.test(k)) return 2;
  if (/^(situation|situationChat|situationChatByExplore|goalQuestion)/.test(ep) || /^goal\.\d/.test(k)) return 3;
  if (/^(goalResults|goalResultsChat)/.test(ep) || /^helper\.\d/.test(k) || /^frames\.helper/.test(k)) return 4;
  if (/^obstaclePlay\./.test(ep) || /^ep\d+\.obstacle\./.test(k)) return 5;
  if (/^(glimpses|glimpseChat|mids|midQuestions)/.test(ep) || /^advance\.\d/.test(k) || /^ep\d+\.mid\d/.test(k)) return 6;
  if (/^(challengeSets|cs\d)/.test(k) || /^crisisIntros/.test(ep)) return 7;
  if (/^(climaxes|climaxChat)/.test(ep) || /^frames\.celebrate/.test(k) || /^celebrate\.\d/.test(k)) return 8;
  if (/^(echoes|echoChat)/.test(ep) || /^closing\.rest/.test(ep) || /^frames\.rest/.test(k) || /^rest\.\d/.test(k) || /^ep\d+\.rest\d/.test(k)) return 9;
  if (/farewell/i.test(k) || /^closing\.farewell/.test(ep) || /^ep\d+\.bye\d/.test(k)) return 10;
  if (/^backgrounds\./.test(k)) return 1;
  return 0;                                                // 그 밖
}

/**
 * 그 시드가 **실제로 쓰는** 키만.
 *
 * 팔레트를 통째로 보여 주면 그 시드가 평생 안 만나는 카드까지 검수하게 된다
 * (초판이 그랬다 — 위기 세트 152칸 중 시드 0이 쓰는 건 일부뿐).
 * 그래서 **20번 렌더해서**(10턴 × 2분기) 실제로 화면에 오른 카드를 모으고,
 * 버블은 그 시드 에피소드 것만 가져온다.
 */
function keysForSeed(): string[] {
  const [gA, gB] = goalPairForSeed(theme, seed);
  const [hA, hB] = helperPairForSeed(theme, seed);
  const cardIds = new Set<string>();
  for (const b of [0, 1] as const) {
    for (let q = 1; q <= 10; q++) {
      const t = renderAuthoredTurn({
        q, theme, seed, childName: "Byeoli", heroName: "Ruby",
        state: q >= 4 ? { goalId: (b ? gB : gA).id, helperId: (b ? hB : hA).id, lastOptionId: (b ? gB : gA).id } : {},
      });
      for (const c of t.choices) cardIds.add(c.id);
    }
  }
  // 목표·조력자는 Q3·Q4 카드로 이미 잡히지만, 선택 안 된 쪽도 검수 대상이라 명시적으로 넣는다.
  for (const o of [gA, gB, hA, hB]) cardIds.add(o.id);

  const epPrefix = `${theme}.episodes.${seed}.`;
  return walkChatStrings().map((e) => e.key).filter((k) => {
    if (!k.startsWith(`${theme}.`)) return false;
    if (k.startsWith(`${theme}.episodes.`)) return k.startsWith(epPrefix);
    // 카드 필드 = `<id>.<필드>` — 이 시드가 실제로 띄운 카드만
    const id = k.slice(0, k.lastIndexOf("."));
    if (cardIds.has(id)) return true;
    // 테마 공용 중 이 시드가 쓰는 것: 인사·배경은 시드 인덱스, 초대·프레임은 공용
    if (/^[a-z]+\.(greetings|greetingsChat|backgrounds)\.\d+$/.test(k)) return k.endsWith(`.${seed}`);
    if (/^[a-z]+\.(invite|inviteChat|frames|farewellSignal|farewellSignalChat|transitions)/.test(k)) return true;
    return false;
  });
}

const TURN_NAME: Record<number, string> = {
  1: "Q1 · 인사와 초대", 2: "Q2 · 낌새", 3: "Q3 · 상황과 목표", 4: "Q4 · 조력자",
  5: "Q5 · 걸림돌 놀이", 6: "Q6 · 나아가기", 7: "Q7 · 큰 위기", 8: "Q8 · 절정",
  9: "Q9 · 여운", 10: "Q10 · 작별", 0: "그 밖 (턴 판정 안 됨 — 순서만 모름, 저작은 필요)",
};

const byTurn = new Map<number, string[]>();
for (const key of keysForSeed()) {
  const t = turnOf(key);
  if (!byTurn.has(t)) byTurn.set(t, []);
  byTurn.get(t)!.push(key);
}

const sets: unknown[] = [];
for (const t of [...byTurn.keys()].sort((a, b) => (a === 0 ? 99 : a) - (b === 0 ? 99 : b))) {
  const fields = byTurn.get(t)!.map((key) => {
    const kind = chatKindOf(key);
    const src = ko.get(key)!;
    /**
     * 🔴 `slot`은 **키 그대로**다. 템플릿의 회수 형식이 `<set.id> <slot> = <값>`이라,
     *    slot이 종류(display 등)면 한 그룹에 같은 이름이 여러 개 생겨 **어느 칸인지 알 수 없다.**
     *    키를 쓰면 회신을 그대로 JSON에 꽂을 수 있다.
     */
    return {
      slot: key,
      hint: `[${kind}] ${src}`,                      // 종류 + 한국어 원문 — 참고용
      rows: src.length > 40 || kind === "summary" ? 3 : 1,
      value: en[key]?.en ?? "",
    };
  });
  sets.push({ id: TURN_NAME[t], label: `${fields.length}칸`, fields });
}

const data = {
  meta: {
    eyebrow: `영어 챗 초벌 · ${theme} 시드${seed}`,
    title: "아이가 듣는 순서대로 — 고칠 곳에 바로 쓰세요",
    lede: "기계 초벌입니다. <b>칸 안에서 고치면 아래에 쌓입니다.</b> 안 건드린 건 안 쌓입니다.<br>"
      + "회색 글씨가 지금 한국어 원문이고, 칸에 든 것이 영어 초벌입니다.",
    tokenNote: "{이름} · {주인공}",
  },
  groups: [{ title: `${theme} 시드${seed} — 한 판 전체`, sets }],
};

const path = outPath ?? `/tmp/chat-review-${theme}-${seed}.json`;
writeFileSync(path, JSON.stringify(data, null, 1) + "\n");
const n = sets.reduce((a, s) => a + (s as { fields: unknown[] }).fields.length, 0);
const empty = Object.values(data.groups[0].sets).flatMap((s) => (s as { fields: { value: string }[] }).fields).filter((f) => !f.value).length;
console.log(`${path} — ${sets.length}턴 · ${n}칸${empty ? ` · 미번역 ${empty}칸` : ""}`);
