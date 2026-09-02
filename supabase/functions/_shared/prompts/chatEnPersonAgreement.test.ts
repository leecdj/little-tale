import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * **혼자 할 수 없는 일에 「I」를 붙이면 비문이 된다.**
 *
 * ## 왜 있나 (흐름 감사 2026-09-02)
 * 「서술은 «I» · 질문은 «we»」로 인칭을 정리하면서(편집장 판정, 669줄) 상호·집합 동작까지
 * 「I」로 바뀌었다. 「짝짝 **다 같이** 하이파이브를 했어!」가 `Clap clap, I all high fived!`가,
 * 「**서로** 밀어 주니」가 `I pushed each other`가 됐다 — 둘 다 영어로 성립하지 않는다.
 *
 * 🔴 **줄 단위 감사가 이걸 못 잡았다.** 문장 하나만 보면 시제도 주어도 있고 낱말도 쉽다.
 *    화면 흐름 감사(`audit_chat_flow.ts`)가 「고른 카드와 결과가 어긋난다」로 처음 짚었다.
 *
 * 이 검사는 그 패턴만 본다 — 인칭 규칙 자체는 건드리지 않는다.
 * 「다 같이」·「서로」는 **밀리와 아이와 친구들**이 함께 하는 일이라 `we`가 원문에 충실한 것이지
 * 「서술은 I」의 예외가 아니다.
 */
test("[영어 챗] 상호·집합 동작에 «I»가 붙어 있지 않다 — 혼자서는 못 하는 일이다", () => {
  const d = JSON.parse(readFileSync("docs/content/chat-i18n/en.json", "utf8")) as Record<string, { ko?: string; en?: string }>;
  const bad: string[] = [];
  for (const [key, v] of Object.entries(d)) {
    const en = v?.en;
    if (!en) continue;
    // 「I all …」 — 「다 같이」가 이 모양으로 옮겨진다
    if (/\bI all\b/i.test(en)) bad.push(`${key}\n     ${en}`);
    // 「I … each other」 — 「서로」가 이 모양으로 옮겨진다
    else if (/\bI \w+ each other\b/i.test(en)) bad.push(`${key}\n     ${en}`);
  }
  assert.deepEqual(
    bad.slice(0, 8), [],
    `혼자 할 수 없는 일에 «I»가 붙었다 — «we»로 고칠 것:\n  ${bad.join("\n  ")}`,
  );
});
