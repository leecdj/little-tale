/**
 * 이용권 우회 **배선** — 403 을 받는 모든 자리가 한 함수를 통과하는가 (묶음 Task 9).
 *
 * 🔴 왜 소스를 읽어 재나: 순수 로직(`shouldSpendCredit`)이 아무리 맞아도 **호출부가
 *    세 군데인데 한 군데만 배선**되면 같은 부모가 어떤 경로로 막혔느냐에 따라
 *    어떤 날은 책이 열리고 어떤 날은 벽을 본다. 타입도 테스트도 그걸 안 잡는다 —
 *    세 자리가 전부 «같은 다섯 줄의 복제»였기 때문에 실제로 그렇게 될 뻔했다.
 *
 * ⚠️ 이 파일이 재는 것은 **「벽을 여는 입구가 하나인가」** 하나다. 그 입구 안에서
 *    무엇을 하는지는 `creditBalance.test.ts`(판정)와 `useCreditBalance.test.tsx`(잔량)가 잰다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("../pages/StoryStudio.tsx", import.meta.url), "utf8");

/** 주석을 뺀 코드만 — 주석에 적힌 예시가 가드를 통과시키면 안 된다. */
const CODE = SRC.split("\n")
  .filter((l) => {
    const t = l.trim();
    return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*");
  })
  .join("\n");

test("🔴 벽을 여는 자리가 **하나뿐**이다 — 복제가 생기면 거기만 차감이 빠진다", () => {
  const opens = CODE.split("setChatPaywallOpen(true)").length - 1;
  assert.equal(
    opens,
    1,
    `벽을 여는 자리가 ${opens}곳이다 — 전부 openPaywallOrSpendCredit 을 통과해야 한다`,
  );
});

test("🔴 403 분기들이 그 함수를 부른다 — 세 경로 전부", () => {
  /* `await` 를 함께 잰다. 빼먹으면 벽이 **뜨기 전에** 아래 코드가 돌아 버린다 —
     차감이 비동기라 그 사이 한 프레임이 「벽도 없고 다음 질문도 없는」 화면이 된다.
     ⚠️ 정의부(`const … = async (`)는 이 패턴에 안 걸린다 — 그래서 호출만 세진다. */
  const calls = CODE.split("await openPaywallOrSpendCredit(").length - 1;
  assert.equal(calls, 3, `403 경로는 셋인데 ${calls}곳만 이 함수를 (await 로) 부른다`);
});

test("🔴 그 함수가 잔량 판정을 **실제로** 거친다", () => {
  const at = CODE.indexOf("const openPaywallOrSpendCredit");
  assert.ok(at > 0, "openPaywallOrSpendCredit 을 못 찾았다 — 이름이 바뀌었으면 이 테스트도 고친다");
  const body = CODE.slice(at, at + 1200);
  assert.match(body, /shouldSpendCredit\(/, "잔량 판정 없이 벽만 띄운다 — 묶음이 두 번째 책을 못 연다");
  assert.match(body, /spendStoryCredit\(/, "판정만 하고 실제로 쓰지 않는다");
  assert.match(body, /resumeChatAfterPayment\(\)/, "재개 경로를 새로 만들었다 — 결제 때와 같은 자리를 타야 한다");
});

test("🔴 차감으로 지나간 턴은 **「벽을 봤다」로 세지 않는다**", () => {
  // 세면 퍼널의 chat_paywall_shown 이 부풀고 전환율이 실제보다 낮게 읽힌다.
  const at = CODE.indexOf("const openPaywallOrSpendCredit");
  const body = CODE.slice(at, at + 1200);
  const trackAt = body.indexOf("trackChatPaywallShown()");
  const openAt = body.indexOf("setChatPaywallOpen(true)");
  assert.ok(trackAt > 0 && openAt > 0, "벽을 띄우는 줄이나 계측 줄을 못 찾았다");
  assert.ok(
    trackAt > openAt,
    "계측이 벽을 띄우기 **전**에 있다 — 차감으로 지나간 턴까지 세게 된다",
  );
});

test("🔴 실패하면 **벽** 쪽으로 떨어진다 — 열어 주는 쪽으로 실패하면 공짜가 된다", () => {
  const at = CODE.indexOf("const openPaywallOrSpendCredit");
  const body = CODE.slice(at, at + 1200);
  // 이어가는 분기는 성공 두 가지에서만 — 그 외에는 아래 벽 코드로 흘러야 한다.
  assert.match(
    body,
    /result === "opened" \|\| result === "already"/,
    "성공 조건이 「opened·already」 둘이 아니다 — 느슨해지면 실패에도 책이 열린다",
  );
});

/**
 * 🔴 **차감하는 동안 로딩 표시를 끄지 않는다** (편집장 실측 2026-10-07 — 묶음 첫 실주행).
 *
 * 보고는 「바로 이어지는 게 아니라 좀 걸린다」였는데, 원인은 느린 서버가 아니라
 * **표시가 먼저 꺼진 것**이었다. 종전엔 이 함수 맨 위에서 `setIsLoading(false)` 를 불렀고
 * 그 뒤로 왕복이 **둘** 남아 있었다:
 *
 *     ① Q5 요청 → 403                    (여기까지 온 상태)
 *     ② `spend-credit` 왕복               ← 표시가 꺼진 구간 🔴 (실측 80~320ms, 모바일은 더)
 *     ③ `flushHeldQuestion` 의 Q5 재요청  (여기서 다시 켜진다)
 *
 * ②에 아무 표시가 없으면 멈춘 화면으로 읽히고, **4~8세는 화면이 안 바뀌면 반드시 연타한다**
 * (`startingRef` 주석의 그 성질 — 연타는 엣지 케이스가 아니라 기본 조작이다).
 *
 * 계약: **끄는 자리는 「벽을 띄울 때」 하나뿐**이고 차감 호출보다 **뒤**에 있어야 한다.
 */
test("🔴 `setIsLoading(false)` 가 차감보다 **뒤**에 온다 — 먼저 끄면 화면이 멈춘 것처럼 보인다", () => {
  const at = CODE.indexOf("const openPaywallOrSpendCredit");
  assert.ok(at > 0, "openPaywallOrSpendCredit 을 못 찾았다 — 이름이 바뀌었으면 이 가드도 갱신할 것");
  const body = CODE.slice(at, at + 1600);

  const offAt = body.indexOf("setIsLoading(false)");
  const spendAt = body.indexOf("spendStoryCredit(");
  const wallAt = body.indexOf("setChatPaywallOpen(true)");
  assert.ok(offAt > 0 && spendAt > 0 && wallAt > 0, "세 앵커 중 하나를 못 찾았다");

  assert.ok(
    offAt > spendAt,
    "차감을 부르기 **전**에 로딩을 끈다 — 왕복 둘이 남은 채 표시가 사라져 멈춘 화면이 된다",
  );
  assert.ok(
    offAt < wallAt,
    "끄는 자리가 벽을 띄우는 줄보다 뒤다 — 끄는 것은 **벽과 한 쌍**이어야 한다",
  );
  assert.equal(
    body.split("setIsLoading(false)").length - 1,
    1,
    "이 함수 안에 로딩을 끄는 자리가 둘 이상이다 — 하나가 다시 차감 앞으로 올 수 있다",
  );
});
