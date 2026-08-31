import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { walkChatStrings } from "./chatI18nKeys.ts";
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
 * [reviewer 2026-08-31] 영어 `qFragFallback`은 `qFrag`가 없으면 과거형 `value`를
 * `Should we ___?`에 꽂아 **비문**을 만든다("Should we tiptoed past the sofa?").
 * 런타임 폴백으로는 못 고치니(영어엔 어미 변환이 없다) **저작 단계에서 막는다.**
 *
 * 지금은 표가 비어 있어 조용하지만, P3가 카드를 옮기기 시작하면 이 게이트가 바로 문다.
 */
test("영어 저작 게이트 — 한국어에 qFrag가 있는 카드는 영어에도 qFrag가 있어야 한다", () => {
  const f = `${DIR}/en.json`;
  if (!existsSync(f)) return;
  const data = JSON.parse(readFileSync(f, "utf8")) as Record<string, unknown>;
  const has = (k: string) => {
    const v = data[k];
    if (typeof v === "string") return v.trim().length > 0;
    if (v && typeof v === "object") {
      const en = (v as Record<string, unknown>).en;
      return typeof en === "string" && en.trim().length > 0;
    }
    return false;
  };
  const koQFrag = new Set(walkChatStrings().filter((e) => e.key.endsWith(".qFrag")).map((e) => e.key));
  const missing: string[] = [];
  for (const key of Object.keys(data)) {
    if (!key.endsWith(".value") || !has(key)) continue;
    const q = `${key.slice(0, -".value".length)}.qFrag`;
    if (koQFrag.has(q) && !has(q)) missing.push(q);
  }
  assert.equal(missing.length, 0,
    `value는 옮겼는데 qFrag를 안 옮긴 카드 ${missing.length}개 — «Should we tiptoed…?» 비문이 된다\n  `
    + missing.slice(0, 15).join("\n  "));
});
