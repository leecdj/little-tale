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

test("생성 테이블이 저작 JSON과 같은 크기다 (생성기를 안 돌린 채 커밋하면 잡힌다)", () => {
  const f = `${DIR}/en.json`;
  if (!existsSync(f)) return;
  const authored = Object.values(JSON.parse(readFileSync(f, "utf8")) as Record<string, string>)
    .filter((v) => typeof v === "string" && v.trim()).length;
  assert.equal(chatI18nSize("en"), authored,
    "docs/content/chat-i18n/en.json을 고치고 `node scripts/gen_chat_i18n.ts`를 안 돌렸다");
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
