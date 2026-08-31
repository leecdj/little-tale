/**
 * fix_chat_person.ts — **밀리는 «나»라고 말한다** (편집장 판정 2026-09-01).
 *
 * ## 왜 LLM이 아니라 규칙인가
 * `audit_chat_person.ts`에 «기본값은 I»를 못박아도 모델이 공동 행동을 계속 we로 뒀다 —
 * 편집장이 직접 짚은 줄(「막대를 쭉 뻗었어」)조차 안 바꿨다. 판정이 아니라 **규칙**이라
 * 모델에 맡기지 않는다(Q10 작별 인사말 때와 같은 결론).
 *
 * ## 규칙 — **서술만** 바꾼다
 * 밀리가 **일어난 일을 알려 주는** 자리(result·bubble·greeting·summary)만 I로 바꾼다.
 *
 * 🔴 **질문과 카드는 안 건드린다.** 초판이 그것까지 바꿔서 이렇게 됐다:
 *    「어떻게 시작할까?」(같이 정하자는 제안) → `How should I start?` ❌
 *    질문은 밀리가 아이와 **함께 정하자**는 자리이고, 카드는 **초대**다 — 거기선 we/let's가 맞다.
 *
 * - 한국어가 「우리」라고 말하면 **그대로 둔다**(명시적 공동).
 * - **따옴표 안**은 다른 인물의 말이라 건드리지 않는다.
 * - 동사 일치까지 바꾼다: are→am · were→was · 're→'m.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chatKindOf } from "./chatKind.ts";

const lang = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "en";
const DRY = process.argv.includes("--dry");
const FILE = `docs/content/chat-i18n/${lang}.json`;

/** 따옴표 밖 구간만 바꾼다 — 안은 다른 인물의 대사다. */
function outsideQuotes(s: string, f: (chunk: string) => string): string {
  const parts = s.split(/(["“”'‘’][^"“”]*?["“”'‘’])/);
  return parts.map((p, i) => (i % 2 === 1 ? p : f(p))).join("");
}

const toFirstPerson = (s: string): string => s
  // 동사 일치가 필요한 것부터
  .replace(/\bWe are\b/g, "I am").replace(/\bwe are\b/g, "I am")
  .replace(/\bWe're\b/g, "I'm").replace(/\bwe're\b/g, "I'm")
  .replace(/\bWe were\b/g, "I was").replace(/\bwe were\b/g, "I was")
  .replace(/\bWe've\b/g, "I've").replace(/\bwe've\b/g, "I've")
  .replace(/\bWe'll\b/g, "I'll").replace(/\bwe'll\b/g, "I'll")
  .replace(/\bWe'd\b/g, "I'd").replace(/\bwe'd\b/g, "I'd")
  // 나머지 주어·소유·목적
  .replace(/\bWe\b/g, "I").replace(/\bwe\b/g, "I")
  .replace(/\bOur\b/g, "My").replace(/\bour\b/g, "my")
  .replace(/\bOurs\b/g, "Mine").replace(/\bours\b/g, "mine")
  .replace(/\bourselves\b/g, "myself")
  .replace(/\bus\b/g, "me").replace(/\bUs\b/g, "Me");

/** 밀리가 «일어난 일»을 알려 주는 자리. 질문(공동 결정)·카드(초대)는 여기 없다. */
const NARRATION = new Set(["result", "bubble", "greeting", "summary"]);

const data = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, { ko: string; en: string }>;
let changed = 0, kept = 0;
const samples: string[] = [];
for (const [key, v] of Object.entries(data)) {
  const en = v.en?.trim(); if (!en) continue;
  if (!/\b(we|we're|our|ours|us|ourselves)\b/i.test(en)) continue;
  if (/우리/.test(v.ko)) { kept++; continue; }        // 한국어가 «우리»라고 말한다 → 그대로
  // 🔴 질문·카드는 «함께 정하자»·«초대»의 자리다. 서술만 1인칭으로 바꾼다.
  if (!NARRATION.has(chatKindOf(key))) { kept++; continue; }
  const next = outsideQuotes(en, toFirstPerson);
  if (next === en) continue;
  if (samples.length < 6) samples.push(`  ${key}\n     ko: ${v.ko.slice(0, 44)}\n     전: ${en.slice(0, 66)}\n     후: ${next.slice(0, 66)}`);
  if (!DRY) data[key] = { ...v, en: next, [lang]: next };
  changed++;
}
if (!DRY) writeFileSync(FILE, JSON.stringify(data, null, 1) + "\n");
console.log(`I로 바꾼 줄: ${changed} · 「우리」라 그대로 둔 줄: ${kept}`);
console.log(samples.join("\n"));
