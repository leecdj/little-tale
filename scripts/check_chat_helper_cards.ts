/**
 * 챗 카드 ↔ 동료 충돌 — **고른 동료로 갈라지지 않는 카드가 동료 이름을 부르지 않는다.**
 *
 * 왜 (2026-10-07 전수): Q7 해법 카드는 `solutionsForHelper`로 고른 동료에 맞춰 갈린다.
 * 그런데 **Q5·Q6·Q9·Q10 카드는 목표로만 갈린다** — 동료를 안 본다(`companionPalette.ts`
 * `advanceCardFor`). 그래서 카드가 동료 이름을 부르면 **동료를 다르게 고른 아이 절반에게 틀린다**:
 *
 *     Q4  "개구리랑 같이 가자!"   ← 아이가 개구리를 골랐다
 *     Q6  "🐇 토끼랑 귀를 기울이자!"  ← 고르지도 않은 토끼가 말을 건다
 *
 * 같은 결함을 2026-08-30 `family.ep2.mid1.b`(「목말」)에서 한 번 고쳤는데, 그때는 **그 한 장만**
 * 고치고 자를 안 만들어 다섯 장이 남아 있었다(자연 3 · 성장 2). 책 산문 쪽 자
 * (`check_helper_collision.ts`)는 `BOOK_PROSE_DIR`만 읽어 챗 카드를 영영 못 본다.
 *
 * 🔴 Q2 접근 카드는 **일부러 뺀다** — Q2는 동료를 고르는 Q4보다 **앞**이라 어긋남이 아니다
 *    (가족 시드2 「할머니께 가 보자!」는 그 집 사람을 가리키는 말이고 조력자 선택과 무관).
 *
 * 사용: node scripts/check_chat_helper_cards.ts [ko|en]
 */
import { readFileSync } from "node:fs";
import { PALETTES_V2 } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { resolveHelpersFor, coreOf } from "./check_helper_collision.ts";

/**
 * 사람이 판정한 예외 — **동료를 가리키는 말이 아니라서** 충돌이 아닌 자리.
 * 기계는 「이 낱말이 그 동료를 가리키는가」를 못 가른다. 지우지 말고 이유를 적어 둔다.
 */
/* 🔴 **안 걸리는 자리는 예외로 넣지 않는다.** 처음엔 「일반 명사일 것 같은」 자리 셋을
   선제적으로 넣었는데(family.ep0.rest1.a·growth.ep1.bye0.a·growth.ep2.rest1.a) 예외를 전부
   비우고 돌려 보니 **한 번도 안 걸리는 죽은 줄**이었다(검수 지적). 죽은 예외는 자를 넓어
   보이게 만들고, 나중에 진짜로 걸릴 때 「이미 판정된 자리」로 보여 그냥 지나가게 한다.
   예외는 **실제로 빨간불이 켜진 자리에만** 적는다. */
export const REVIEWED_OK: Record<string, string> = {
  "growth.ep0.bye0.a 친구": "「다음 친구가 읽게」 = 뒤에 올 아무 아이. 동료로 고른 그 친구가 아니다",
  "growth.ep3.bye0.a 친구": "「다음 친구가 타게」 — 위와 같은 일반 명사",
  // 영어판 — 같은 자리들. 라벨이 그 언어의 낱말(friend)이라 키도 언어별로 따로 둔다.
  "growth.ep0.bye0.a friend": "the next friend = 뒤에 올 아무 아이 (한국어 「다음 친구」와 같은 자리)",
  "growth.ep3.bye0.a friend": "위와 같음",
};
export const keyOf = (id: string, helper: string) => `${id} ${helper}`;

export type CardHit = { theme: string; seed: number; where: string; id: string; helper: string; text: string };

/** 동료로 안 갈라지는 카드 묶음 — Q2(접근)는 동료 선택 전이라 제외한다. */
export function nonGatedCards(ep: Record<string, any>): Array<[string, any[]]> {
  return [
    ["Q5 걸림돌", ep.obstaclePlay?.options ?? []],
    ...((ep.mids ?? []).map((m: any, i: number) => [`Q6 전진(분기${i})`, m.options ?? []] as [string, any[]])),
    ...((ep.closing?.rest ?? []).map((m: any, i: number) => [`Q9 보상(분기${i})`, m.options ?? []] as [string, any[]])),
    ...((ep.closing?.farewell ?? []).map((m: any, i: number) => [`Q10 작별(분기${i})`, m.options ?? []] as [string, any[]])),
  ];
}

export function findCardCollisions(
  lang: string,
  cardText: (id: string, o: Record<string, any>) => string,
  helperI18n: Record<string, { label?: string }> | null,
): CardHit[] {
  const out: CardHit[] = [];
  for (const theme of Object.keys(PALETTES_V2)) {
    const p = PALETTES_V2[theme as keyof typeof PALETTES_V2] as Record<string, any>;
    (p.episodes ?? []).forEach((ep: Record<string, any>, seed: number) => {
      const helpers = resolveHelpersFor(theme, seed, helperI18n);
      for (const [where, opts] of nonGatedCards(ep)) {
        for (const o of opts) {
          const text = cardText(o.id, o);
          if (!text) continue;
          for (const h of helpers) {
            const core = coreOf(h);
            if (core.length < 2) continue;
            const esc = core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            // 한글은 조사가 붙어 늘어나므로 부분 일치, 영어는 낱말 경계 (check_helper_collision.ts와 같은 규칙)
            const rx = /^[\x00-\x7F]+$/.test(core) ? new RegExp(`\\b${esc}\\b`, "i") : new RegExp(esc);
            if (rx.test(text) && !REVIEWED_OK[keyOf(o.id, core)]) {
              out.push({ theme, seed, where, id: o.id, helper: core, text });
            }
          }
        }
      }
    });
  }
  return out;
}

if (import.meta.main) {
  const lang = process.argv[2] ?? "ko";
  const i18n = lang === "ko" ? null
    : JSON.parse(readFileSync(`docs/content/palette-i18n/${lang}.json`, "utf8")) as Record<string, { label?: string }>;
  const chat = lang === "ko" ? null
    : JSON.parse(readFileSync(`docs/content/chat-i18n/${lang}.json`, "utf8")) as Record<string, { en?: string }>;
  /* 🔴 `result`도 본다 — 그 줄은 카드를 고른 **다음 말풍선**으로 아이에게 그대로 나간다.
     처음엔 display+value만 봤고, 검수가 「재발 방지 가드치고 사각지대」라고 짚었다. */
  const text = lang === "ko"
    ? (_id: string, o: Record<string, any>) => `${o.display ?? ""} ${o.value ?? ""} ${o.result ?? ""}`
    : (id: string) => `${chat?.[`${id}.display`]?.en ?? ""} ${chat?.[`${id}.value`]?.en ?? ""} ${chat?.[`${id}.result`]?.en ?? ""}`;
  const hits = findCardCollisions(lang, text, i18n);
  if (hits.length === 0) {
    console.log(`✅ 챗 카드 동료 충돌 0건 (${lang}) — 예외 ${Object.keys(REVIEWED_OK).length}건은 사람이 판정함`);
    process.exit(0);
  }
  console.error(`❌ 챗 카드가 고르지 않은 동료를 부른다 (${lang}) — ${hits.length}건`);
  for (const h of hits) {
    console.error(`  [${h.theme} 시드${h.seed}] ${h.where} ${h.id}`);
    console.error(`     「${h.text.trim()}」 ← 동료 「${h.helper}」를 부름`);
  }
  console.error(`\n  고치는 법: 카드를 **아이 혼자 하는 동작**으로 중립화한다(2026-08-30 family 「목말」 선례).`);
  console.error(`  동료를 가리키는 말이 아니면 REVIEWED_OK에 이유와 함께 넣는다.`);
  process.exit(1);
}
