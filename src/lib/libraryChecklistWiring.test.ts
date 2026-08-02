import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [②-6 · 감사 2026-08-02 §F-② 6번] 게이트·책장 방해요소 체크리스트의 코드 항목 3건 배선.
 * ① 이탈 flush(P1-5) — 디바운스 취소로 마지막 턴이 유실되지 않게 pagehide/hidden에서 로컬 저장.
 * ② 결제확인 dead-end(P1-6) — 재시도 영구 실패 시 책장 탈출구.
 * ③ storyInProgress 死코드 — 쓰는 곳 없는 결제복귀 분기가 되살아나지 않게.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "pages", "StoryStudio.tsx"), "utf8"));
const paymentSuccess = codeOnly(readFileSync(join(srcDir, "pages", "PaymentSuccess.tsx"), "utf8"));

test("🔴 [이탈 flush] pagehide·visibilitychange가 로컬 저장을 동기 실행한다", () => {
  assert.match(studio, /addEventListener\('pagehide', flush\)/, "pagehide flush가 없다 — 마지막 답변 후 1초 내 이탈이 그 턴을 유실한다");
  assert.match(studio, /visibilityState === 'hidden'/, "hidden flush가 없다 — iOS 앱 전환은 pagehide가 안 올 수 있다");
});

test("🔴 [dead-end 탈출] 결제확인 실패 화면에 책장 출구가 있다", () => {
  assert.match(paymentSuccess, /내 책장으로 가기/, "재시도 버튼뿐이면 세션 만료(401) 유저가 영구히 갇힌다");
  assert.match(paymentSuccess, /navigate\("\/my-library"\)/, "책장 이동 배선이 없다");
});

test("[死코드] storyInProgress 결제복귀 분기가 코드에 없다", () => {
  assert.ok(!studio.includes("storyInProgress"), "쓰는 곳 없는 세션 키를 읽는 분기가 되살아났다");
  assert.ok(!studio.includes("resumeAfterPayment"), "도달 불가 함수가 되살아났다");
});
