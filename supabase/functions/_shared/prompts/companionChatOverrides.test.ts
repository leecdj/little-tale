/**
 * companionChatOverrides.test.ts — 챗 오버라이드(*Chat) 보호 가드. [ADR-0010]
 * 위협 모델: 워크북→팔레트 재생성(codegen)이 *Chat 열을 모르면 저작물 ~280건이 통째로 사라진다.
 *  가드1(동기): 스냅샷 파일 == 빌더 출력 — 팔레트 변경 후 스냅샷 재생성 누락도 잡는다.
 *  가드2(래칫): 오버라이드 총량 하한 — 스냅샷까지 같이 재생성해 동기를 맞춰도 대량 소실은 못 지나간다.
 * 복구: docs/content/companion-chat-overrides.json 의 key(테마.ep시드.필드[분기])대로 재주입.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildChatOverridesSnapshot, collectChatOverrides } from "./companionChatOverrides.ts";

const SNAPSHOT_PATH = new URL("../../../../docs/content/companion-chat-overrides.json", import.meta.url);

test("챗 오버라이드 동기: 스냅샷 == 팔레트 (재생성: node scripts/gen_chat_overrides_snapshot.ts)", () => {
  const file = readFileSync(SNAPSHOT_PATH, "utf8");
  assert.equal(file, buildChatOverridesSnapshot(),
    "팔레트 *Chat과 스냅샷이 어긋남 — 팔레트 수정 후 `node scripts/gen_chat_overrides_snapshot.ts` 재실행. " +
    "만약 의도치 않게 *Chat이 사라졌다면(코드젠 재생성 등) 스냅샷으로 재주입해 복구할 것.");
});

test("챗 오버라이드 래칫: 총량 ≥ 260 (2026-07-17 실측 279 — 대량 소실 감지)", () => {
  const n = collectChatOverrides().length;
  assert.ok(n >= 260,
    `*Chat 오버라이드 ${n}건 < 260 — 워크북/codegen 재생성이 챗 저작물을 덮어쓴 것으로 의심. ` +
    "docs/content/companion-chat-overrides.json 스냅샷으로 복구하고, 코드젠에 *Chat 열을 반영할 것 (ADR-0010).");
});
