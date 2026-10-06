import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { LANDING_TALK_SAMPLE_ID } from "./landingTalkDemo.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("🔴 [랜딩] 첫 화면과 Step 3이 **같은 책**을 본다", () => {
  /**
   * 첫 화면 카드와 Step 3 시연이 다른 샘플북을 풀면 한 페이지가 두 이야기를 말한다.
   * `AppendixDemo`를 리팩터하지 않는 대신(검수 통과한 무거운 파일) 이 가드가 드리프트를 잡는다.
   */
  const demo = readFileSync(join(repoRoot, "src", "components", "AppendixDemo.tsx"), "utf8");
  const m = demo.match(/sampleBookById\('([^']+)'\)/);
  assert.ok(m, "AppendixDemo에서 샘플북 id를 못 찾았다 — 가드가 무의미해졌으니 이 테스트를 고쳐라");
  assert.equal(
    LANDING_TALK_SAMPLE_ID, m[1],
    "첫 화면 카드와 Step 3 시연이 다른 책을 본다 — 한 페이지가 두 이야기를 말한다",
  );
});

test("🔴 [랜딩] 카드 문구를 랜딩에 옮겨 적지 않았다 — 저작이 원본이다", () => {
  const lib = readFileSync(join(repoRoot, "src", "lib", "talk", "landingTalkDemo.ts"), "utf8");
  // 질문 문장을 리터럴로 적으면 저작이 바뀌는 날 이쪽만 낡는다.
  assert.ok(!/["'][^"']*\?["']/.test(lib.split("export const LANDING_TALK_CARD")[1] ?? ""),
    "카드 생성부에 물음표가 든 리터럴이 있다 — 문구를 옮겨 적었다는 신호");
  assert.match(lib, /resolveTalkBook/, "저작본을 풀지 않고 다른 길로 문구를 얻는다");
});
