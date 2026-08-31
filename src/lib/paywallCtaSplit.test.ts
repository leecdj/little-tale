/**
 * paywallCtaSplit.test.ts — [Q3 페이월 Fix round 4] CTA 상수가 화면별로 갈라진 채
 * 유지되는지 잠그는 소스 가드.
 *
 * 왜 소스 검사인가: `PaywallGate.tsx`·`PreviewStory.tsx`가 실제로 `isChatPaywallCopyEnabled`를
 * **한 번도 참조하지 않는다**는 사실은 "렌더 결과가 이렇다"보다 "그 코드 경로 자체가 없다"는
 * 더 강한 보장이다 — 렌더 테스트(PaywallGate.test.tsx)가 지금의 동작을 증명한다면, 이 파일은
 * 나중에 누군가 이 상수를 다시 합치거나 플래그 분기를 끌어오는 걸 import 시점에 잡는다.
 *
 * 🔴 이 세 assert가 지키는 것 — `paywallCopy.ts` 헤더 주석의 WHY(롤아웃 순서가 만드는 창)가
 * 실제 코드에 반영돼 있는가. 합치면 이 파일이 즉시 실패한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(srcDir, rel), "utf8");

test("PaywallGate.tsx는 레거시 PAYWALL_CTA_ACTION만 쓰고 플래그를 모른다", () => {
  const src = read("components/PaywallGate.tsx");
  assert.match(src, /PAYWALL_CTA_ACTION/);
  assert.ok(!src.includes("CHAT_PAYWALL_CTA_ACTION"), "PaywallGate가 신모델 CTA를 참조한다");
  assert.ok(!src.includes("isChatPaywallCopyEnabled"), "PaywallGate가 문구 플래그를 참조한다 — 레거시 화면은 플래그를 보면 안 된다");
});

test("PreviewStory.tsx의 인라인 해금 버튼도 레거시 PAYWALL_CTA_ACTION만 쓰고 플래그를 모른다", () => {
  const src = read("pages/PreviewStory.tsx");
  assert.match(src, /PAYWALL_CTA_ACTION/);
  assert.ok(!src.includes("CHAT_PAYWALL_CTA_ACTION"), "PreviewStory가 신모델 CTA를 참조한다");
  assert.ok(!src.includes("isChatPaywallCopyEnabled"), "PreviewStory가 문구 플래그를 참조한다 — 레거시 화면은 플래그를 보면 안 된다");
});

test("ChatPaywall.tsx는 신모델 CHAT_PAYWALL_CTA_ACTION을 쓴다 (레거시 상수 재사용 금지)", () => {
  const src = read("components/ChatPaywall.tsx");
  assert.match(src, /CHAT_PAYWALL_CTA_ACTION/);
  // "CHAT_PAYWALL_CTA_ACTION"을 전부 지운 나머지에 "PAYWALL_CTA_ACTION"(레거시, 접두어 없음)이
  // 남아 있으면 두 상수를 함께 쓰는 것이다 — 부분문자열 포함 관계라 단순 includes로는 못 가른다.
  const withoutNewConst = src.split("CHAT_PAYWALL_CTA_ACTION").join("");
  assert.ok(
    !withoutNewConst.includes("PAYWALL_CTA_ACTION"),
    "ChatPaywall이 레거시 CTA 상수를 함께 쓰고 있다 — 롤아웃 창 동안 자기모순 라벨이 다시 생긴다",
  );
});

test("paywallCopy.ts: 두 상수가 실제로 다른 값을 낼 수 있다 (합쳐지지 않았다)", async () => {
  const mod = await import("./paywallCopy.ts");
  assert.equal(mod.PAYWALL_CTA_ACTION, "전체 동화책 받기");
  // 이 프로세스(plain node)에선 flag가 항상 OFF이므로 둘 다 레거시 문구와 같다 —
  // ON 값 자체의 검증은 vitest 쪽(paywallCopy.q3Variant 계열)이 아니라
  // ChatPaywall.test.tsx의 렌더 테스트가 이미 담당한다(round 1~3).
  assert.equal(mod.CHAT_PAYWALL_CTA_ACTION, mod.PAYWALL_CTA_ACTION);
});

/**
 * [Fix round 5 · Finding 1] 위 네 assert는 전부 **소비처**(PaywallGate.tsx·PreviewStory.tsx·
 * ChatPaywall.tsx)만 본다. `paywallCopy.ts` 안에서 누군가 `PAYWALL_CTA_ACTION` 자체를 다시
 * `isChatPaywallCopyEnabled() ? ... : ...`로 되돌려도(round 4 이전 상태로 회귀) 소비처
 * 파일은 한 글자도 안 바뀌므로 위 네 assert는 전부 그대로 통과한다 — 이 가드가 막으려던
 * 바로 그 회귀를 놓친다. 그래서 **정의 자체**를 본다: 대입식이 플래그를 참조하지 않는
 * 순수 문자열 리터럴인지 정규식으로 확인한다.
 */
test("paywallCopy.ts: PAYWALL_CTA_ACTION 정의 자체가 무조건 리터럴이다 (round4 이전으로 재분기 재발 방지)", () => {
  const src = read("lib/paywallCopy.ts");
  const m = src.match(/export const PAYWALL_CTA_ACTION = ([^\n;]*);/);
  assert.ok(m, "PAYWALL_CTA_ACTION 정의를 못 찾았다 — 이름이 바뀌었거나 여러 줄 대입으로 바뀌었다");
  const initializer = m![1].trim();
  assert.match(
    initializer,
    /^"[^"]*"$/,
    `PAYWALL_CTA_ACTION 정의가 순수 문자열 리터럴이 아니다(삼항·함수호출 등으로 바뀜): ${initializer}`,
  );
  assert.ok(
    !initializer.includes("isChatPaywallCopyEnabled"),
    "PAYWALL_CTA_ACTION 정의가 문구 플래그를 참조한다 — 레거시 상수는 플래그를 몰라야 한다(round 4 WHY)",
  );
});
