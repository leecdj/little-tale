import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { walkChatStrings, questionSlotCardIds } from "./chatI18nKeys.ts";
import { chatI18nSize } from "./companionChatI18n.ts";

const DIR = "docs/content/chat-i18n";

/**
 * chatI18nCoverage.test.ts — 저작 JSON과 팔레트가 **어긋나지 않는가.**
 *
 * 에피소드 버블은 경로 키를 쓴다(`family.episodes.0.sense`). 팔레트를 재배열하면 그 경로가
 * 바뀌는데, 그때 저작 JSON은 옛 키를 들고 있고 **조회가 조용히 빗나간다** — 그 버블만
 * 한국어로 나간다. 여기서 시끄럽게 잡는다.
 */
test("저작 JSON의 키는 전부 팔레트에 실재한다 (경로 드리프트 = 조용한 폴백)", () => {
  if (!existsSync(DIR)) return;
  const live = new Set(walkChatStrings().map((e) => e.key));
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
    const data = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as Record<string, string>;
    const orphan = Object.keys(data).filter((k) => !live.has(k));
    assert.equal(orphan.length, 0,
      `${f} — 팔레트에 없는 키 ${orphan.length}개(저작이 죽어 있다)\n  ` + orphan.slice(0, 15).join("\n  "));
  }
});

test("생성 테이블 = 저작 JSON에서 «살아 있는» 줄 수 (생성기 미실행·원문 드리프트 감지)", () => {
  const f = `${DIR}/en.json`;
  if (!existsSync(f)) return;
  const data = JSON.parse(readFileSync(f, "utf8")) as Record<string, unknown>;
  const live = new Map(walkChatStrings().map((e) => [e.key, e.ko]));
  // 생성기와 **같은 규칙**으로 센다: 번역문이 있고 · 키가 실재하고 · 원문이 안 바뀐 줄만 실린다.
  let alive = 0;
  for (const [key, raw] of Object.entries(data)) {
    const entry = typeof raw === "string" ? { en: raw } as Record<string, unknown> : raw as Record<string, unknown>;
    const en = entry.en;
    if (typeof en !== "string" || !en.trim()) continue;
    if (!live.has(key)) continue;
    if (typeof entry.ko === "string" && entry.ko !== live.get(key)) continue;
    alive++;
  }
  assert.equal(chatI18nSize("en"), alive,
    "docs/content/chat-i18n/en.json을 고치고 `node scripts/gen_chat_i18n.ts`를 안 돌렸거나,\n" +
    "한국어 원문이 바뀌어 생성기가 버린 줄이 있다(생성기 출력의 ⚠️ 목록을 볼 것)");
});

test("키 목록이 팔레트에서 자동으로 나온다 — 손으로 적은 목록이 아니다", () => {
  const all = walkChatStrings();
  assert.ok(all.length > 3500, `번역 대상이 갑자기 줄었다: ${all.length}`);
  assert.equal(new Set(all.map((e) => e.key)).size, all.length, "키 중복");
  // 책 전용 필드는 안 섞인다(번역 비용·어휘 게이트 오염 방지)
  for (const e of all) {
    assert.ok(!/\.(bookFrag|bookIntro|bookEnding|titles|item|art)(\.|$)/.test(e.key),
      `책 전용 필드가 챗 목록에 섞였다: ${e.key}`);
  }
});

/**
 * [reviewer 2026-08-31 · 재검수 반영] 영어 `qFragFallback`은 `qFrag`가 없으면
 * 과거형 `value`를 `Should we ___?`에 꽂아 **비문**을 만든다("Should we tiptoed…?").
 * 영어엔 어미 변환이 없어 런타임으로 못 고치니 **저작 단계에서 막는다.**
 *
 * ## 초판 게이트가 틀렸던 이유
 * 처음엔 범위를 «한국어에 qFrag가 있는 카드»(163장)로 잡았다. 지금 팔레트에서는
 * 그게 도달 집합과 겹쳐서 **우연히** 맞았지만, 근거가 «한국어가 어떻게 저작됐나»여서
 * 팔레트가 바뀌면 조용히 어긋난다. 그래서 렌더러가 실제로 먹이는 것과 **같은 출처**에서
 * 세도록 고쳤다(`questionSlotCardIds()`).
 *
 * ⚠️ 반증 기록: reviewer는 «value-only 카드 660장이 사각지대»라 했으나, 그 660장은
 *    `qf()`에 **닿지 않는다**(호출부 2곳 = goals·advance 풀뿐, 실측 67장). 범위 수정은
 *    오늘의 버그를 고친 게 아니라 **근거를 우연에서 구성으로** 바꾼 것이다.
 */
const qFragOf = (valueKey: string) => `${valueKey.slice(0, -".value".length)}.qFrag`;
const translated = (data: Record<string, unknown>, k: string): boolean => {
  const v = data[k];
  if (typeof v === "string") return v.trim().length > 0;
  if (v && typeof v === "object") {
    const en = (v as Record<string, unknown>).en;
    return typeof en === "string" && en.trim().length > 0;
  }
  return false;
};

/** 게이트 본체 — 테스트가 합성 fixture로 레드-그린을 증명할 수 있도록 순수 함수로 뽑았다. */
function missingQFrag(data: Record<string, unknown>): string[] {
  const slot = questionSlotCardIds();
  const out: string[] = [];
  for (const key of Object.keys(data)) {
    if (!key.endsWith(".value") || !translated(data, key)) continue;
    const id = key.slice(0, -".value".length);
    if (!slot.has(id)) continue;                       // 질문 슬롯에 안 꽂히는 카드는 qFrag가 필요 없다
    if (!translated(data, qFragOf(key))) out.push(qFragOf(key));
  }
  return out;
}

test("게이트가 실제로 문다 — 합성 fixture 레드-그린 (그린인 채로 두면 도는지조차 모른다)", () => {
  const slotId = [...questionSlotCardIds()][0];
  assert.ok(slotId, "질문 슬롯 카드가 하나도 없다 — 도달성 계산이 깨졌다");

  // 🔴 RED: 질문 슬롯 카드의 value만 옮기고 qFrag를 안 옮기면 → 잡혀야 한다
  const bad = { [`${slotId}.value`]: { en: "tiptoed past the sofa" } };
  assert.deepEqual(missingQFrag(bad), [`${slotId}.qFrag`], "게이트가 비문 케이스를 놓쳤다");

  // 🟢 GREEN: qFrag를 함께 옮기면 통과
  const good = {
    [`${slotId}.value`]: { en: "tiptoed past the sofa" },
    [`${slotId}.qFrag`]: { en: "tiptoe past the sofa" },
  };
  assert.deepEqual(missingQFrag(good), []);

  // 질문 슬롯이 **아닌** 카드는 qFrag 없이도 통과 — 과잉 저작을 강요하지 않는다
  const notSlot = { "family.cs4.s0.value": { en: "held their breath" } };
  assert.deepEqual(missingQFrag(notSlot), []);
});

test("영어 저작 게이트 — 질문 슬롯 카드는 value를 옮기면 qFrag도 옮겨야 한다", () => {
  const f = `${DIR}/en.json`;
  if (!existsSync(f)) return;
  const data = JSON.parse(readFileSync(f, "utf8")) as Record<string, unknown>;
  const missing = missingQFrag(data);
  assert.equal(missing.length, 0,
    `질문 슬롯 카드인데 qFrag를 안 옮겼다 ${missing.length}개 — «Should we tiptoed…?» 비문이 된다\n  `
    + missing.slice(0, 15).join("\n  "));
});

/** 위 게이트가 기대는 전제 — 깨지면 영어 저작 부담이 조용히 늘어난다. */
test("전제 확인 — qf()가 닿는 카드는 전부 한국어 qFrag를 갖는다", () => {
  const koQFrag = new Set(walkChatStrings().filter((e) => e.key.endsWith(".qFrag")).map((e) => e.key));
  const bare = [...questionSlotCardIds()].filter((id) => !koQFrag.has(`${id}.qFrag`));
  assert.equal(bare.length, 0,
    `한국어도 qFrag 없이 어미변환에 기대는 질문 슬롯 카드 ${bare.length}개 — 영어는 그 장치가 없다\n  `
    + bare.slice(0, 10).join("\n  "));
});

/**
 * [reviewer 선택 제안 2026-08-31] `questionSlotCardIds()`가 «렌더러와 같은 출처»인 것은
 * **주석으로만** 고정돼 있었다. 나중에 `qf()` 호출부가 하나 더 생기고 그 카드 풀이 우연히
 * 한국어 qFrag를 이미 갖고 있으면, 목록 갱신을 깜빡해도 오늘은 조용히 통과한다.
 *
 * 그래서 호출부 수를 잠근다. 늘리는 것 자체를 막는 게 아니라 **같이 고치라고 알리는** 장치다.
 */
test("qf() 호출부는 두 곳뿐 — 늘리면 questionSlotCardIds()도 함께 고쳐야 한다", () => {
  const src = readFileSync("supabase/functions/_shared/prompts/companionTemplates.ts", "utf8");
  // 정의부(`const qf = `)는 빼고 **호출**만 센다.
  const calls = src.split("\n").filter((l) => /\bqf\(/.test(l) && !/const qf\s*=/.test(l));
  assert.equal(calls.length, 2,
    `qf() 호출부가 ${calls.length}곳이다(기대 2곳). 새 카드 출처를 먹인다면\n` +
    "chatI18nKeys.ts의 questionSlotCardIds()에 그 풀을 추가하고 이 숫자를 갱신할 것.\n  " +
    calls.map((l) => l.trim()).join("\n  "));
});
