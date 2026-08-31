import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chatI18n, chatI18nSize } from "./companionChatI18n.ts";

/**
 * **저작(en.json)과 Edge가 읽는 생성 표가 어긋나면 잡는다.**
 *
 * ## 왜 있나 (2026-09-01 · 실제 사고)
 * 등장인물 205건을 되돌리고(«baby horse» → «baby unicorn») PR을 냈는데, **생성 표를 다시
 * 만들지 않았다.** `docs/content/chat-i18n/en.json`만 고쳐진 채 머지됐고, Edge가 실제로 읽는
 * `companionChatI18n.ts`는 옛 문구 그대로였다. 🔴 **그대로 배포했으면 아이 화면은 하나도
 * 안 바뀐 채 «고쳤다»고 보고할 뻔했다.**
 *
 * `npm run verify` 6,141건이 전부 통과했다 — 아무도 이 둘을 대조하지 않았기 때문이다.
 * 저작은 **producer**, 생성 표는 **consumer**인데 그 사이를 재는 자가 없었다.
 *
 * ## 무엇을 재나
 * 저작 표의 모든 `en`을 `chatI18n(key, "en")`으로 되물어 **같은 글자인지** 본다.
 * 생성기를 다시 돌리지 않으면 여기서 갈린다. 고침은 `node scripts/gen_chat_i18n.ts`.
 */
test("[생성 표] 저작과 Edge 표가 한 글자도 안 갈린다 — 안 그러면 고쳐도 라이브가 안 바뀐다", () => {
  const authored = JSON.parse(
    readFileSync("docs/content/chat-i18n/en.json", "utf8"),
  ) as Record<string, { ko?: string; en?: string }>;

  const drift: string[] = [];
  let live = 0;
  for (const [key, v] of Object.entries(authored)) {
    const en = v?.en?.trim();
    if (!en) continue;
    live++;
    const got = chatI18n(key, "en");
    if (got !== en) {
      drift.push(`${key}\n     저작: ${en.slice(0, 70)}\n     표  : ${String(got).slice(0, 70)}`);
    }
  }
  assert.ok(live > 0, "저작이 비었다 — 이 검사가 무의미해진다");
  assert.deepEqual(
    drift.slice(0, 8), [],
    `저작과 생성 표가 갈렸다(${drift.length}건) — \`node scripts/gen_chat_i18n.ts\`를 돌리고 함께 커밋하라:\n  ${drift.slice(0, 8).join("\n  ")}`,
  );
  assert.equal(chatI18nSize("en"), live, "표에 실린 키 수가 저작과 다르다");
});
