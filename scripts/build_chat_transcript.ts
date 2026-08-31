/**
 * build_chat_transcript.ts — **아이가 실제로 보는 대화**를 그대로 편집판으로 낸다.
 *
 * ## 왜 다시 짰나 (편집장 2026-09-01)
 * > "artifact가 보기가 어려워 … 진짜 채팅에서 나오는 말만 보여야지, 순차적으로
 * >  실제 유저가 보는 것처럼. 그래야 내가 검수하기 편하지"
 *
 * 앞 판(`build_chat_review.ts`)은 **데이터 필드**를 키 순서로 나열했다 —
 * `label`·`qFrag`·`background`는 아이가 그 모습으로는 **절대 못 보는** 것들이다
 * (`qFrag`는 「Should we ___?」 안에 조각으로만 들어가고, `background`는 인사말 안에 박힌다).
 * 그래서 검수자가 «이게 화면에서 어떻게 보이지?»를 머릿속에서 조립해야 했다.
 *
 * ## 이 판은 렌더러를 돌린다
 * `renderAuthoredTurn`을 Q1~Q10 실제로 돌려 **화면에 뜨는 문장만** 순서대로 싣는다:
 *   🗣 밀리 말풍선 · ❓ 질문 · 🃏 카드 두 장 · 💬 아이가 고르면 뜨는 말
 *
 * ## 고친 것을 어디에 되돌릴지 — 마커로 찾는다
 * 한 번은 **모든 키가 자기 이름을 돌려주는** 가짜 표로 렌더해 «이 자리가 어느 키인지»를 알아내고,
 * 한 번은 진짜로 렌더해 «지금 뜨는 문장»을 얻는다. 두 판을 겹치면 화면 한 줄 ↔ 저작 키가 맺어진다.
 * 손으로 대응표를 적지 않는다 — 렌더러가 바뀌면 그 표가 조용히 낡기 때문이다.
 *
 * 사용: node scripts/build_chat_transcript.ts <테마…> [시드] [출력.json]
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { goalPairForSeed, helperPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { walkChatStrings } from "../supabase/functions/_shared/prompts/chatI18nKeys.ts";

const raw = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const outPath = raw.at(-1)?.endsWith(".json") ? raw.pop() : undefined;
const seed = Number(raw.find((a) => /^\d$/.test(a)) ?? "0");
const THEMES = raw.filter((a) => !/^\d$/.test(a));
if (!THEMES.length) THEMES.push("family");

const ko = new Map(walkChatStrings().map((e) => [e.key, e.ko]));
const AUTHORED = "docs/content/chat-i18n/en.json";
const en: Record<string, { ko?: string; en?: string }> =
  existsSync(AUTHORED) ? JSON.parse(readFileSync(AUTHORED, "utf8")) : {};

const MARK = "⸤";                                  // 마커 감싸개 — 본문에 안 나오는 글자
const marker = (key: string) => `${MARK}${key}${MARK}`;
/** 그 문자열이 어느 키에서 왔나 — 마커 렌더의 결과에서 캔다. */
const keysIn = (s: string): string[] =>
  [...s.matchAll(new RegExp(`${MARK}([^${MARK}]+)${MARK}`, "g"))].map((m) => m[1]);

const TURN = ["", "Q1 · 인사와 초대", "Q2 · 낌새", "Q3 · 상황과 목표", "Q4 · 조력자",
  "Q5 · 걸림돌 놀이", "Q6 · 나아가기", "Q7 · 큰 위기", "Q8 · 절정", "Q9 · 여운", "Q10 · 작별"];

type Field = { slot: string; hint: string; rows: number; value: string };

const groups: unknown[] = [];
for (const theme of THEMES) {
  const [gA] = goalPairForSeed(theme, seed);
  const [hA] = helperPairForSeed(theme, seed);
  const sets: unknown[] = [];
  let lastPick: string | undefined;

  for (let q = 1; q <= 10; q++) {
    const state = q >= 4
      ? { goalId: gA.id, helperId: hA.id, ...(lastPick ? { lastOptionId: lastPick } : {}) }
      : (lastPick ? { lastOptionId: lastPick } : {});
    const base = { q, theme, seed, childName: "민준", heroName: "별이", state } as const;
    const real = renderAuthoredTurn({ ...base, language: "en" });
    const mark = renderAuthoredTurn({ ...base, language: "en", i18nLookup: (k) => marker(k) });

    const fields: Field[] = [];
    const add = (label: string, text: string, srcKeys: string[]) => {
      const key = srcKeys[0];
      if (!key || !ko.has(key)) return;                 // 프레임이 지은 문장은 저작물이 아니다
      fields.push({
        slot: key,
        hint: `${label}  ·  ${ko.get(key)}`,
        rows: text.length > 60 ? 3 : text.length > 30 ? 2 : 1,
        value: en[key]?.en ?? text,
      });
    };
    real.say.forEach((s, i) => add("🗣 밀리", s, keysIn(mark.say[i] ?? "")));
    add("❓ 질문", real.questionBubble, keysIn(mark.questionBubble));
    real.choices.forEach((c, i) => {
      add(`🃏 카드 ${i === 0 ? "A" : "B"}`, c.display, keysIn(mark.choices[i].display));
      add(`💬 ${i === 0 ? "A" : "B"} 고르면 아이 말풍선`, c.value, keysIn(mark.choices[i].value));
    });
    if (fields.length) sets.push({ id: TURN[q], label: `${fields.length}줄`, fields });
    lastPick = real.choices[0].id;                      // 늘 A를 고른 한 판
  }
  groups.push({ title: `${theme} · 시드${seed} — 아이가 보는 한 판`, sets });
}

const n = groups.reduce((a, g) => a + (g as { sets: { fields: unknown[] }[] }).sets
  .reduce((b, s) => b + s.fields.length, 0), 0);
writeFileSync(outPath ?? "/tmp/chat-transcript.json", JSON.stringify({
  meta: {
    eyebrow: `영어 챗 · ${THEMES.length}테마 · 아이가 보는 화면 그대로`,
    title: "아이가 보는 대화 — 고칠 곳에 바로 쓰세요",
    lede: "",
    tokenNote: "{이름} · {주인공}",
  },
  groups,
}, null, 1) + "\n");
console.log(`${outPath ?? "/tmp/chat-transcript.json"} — ${THEMES.length}테마 · ${n}줄`);
