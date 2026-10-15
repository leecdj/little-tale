import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * [이용권 · 결제 플래그] **서버는 샀다고 하는데 화면만 안 샀다고 하는** 상태를 막는다.
 *
 * ## 무슨 사고였나 (편집장 실측 2026-10-07 · story 3d1fbef3)
 * 이용권으로 책을 연 뒤 미리보기에 가면 **뒤 페이지가 잠기고 페이월이 떴다.** 같은 책이
 * 책장에서는 「결제 완료」였다. 원인은 한 줄이다 — 이용권 경로가 **결제 시트를 안 타는데**
 * (`openPaywallOrSpendCredit`: 잔량이 있으면 벽 없이 서버가 한 장을 쓴다), 세션 플래그
 * `hasPaid` 를 쓰는 곳은 **시트와 결제 성공 화면뿐**이었다. 그래서 그 경로에서만 플래그가
 * 비었고, `PreviewStory` 는 그 플래그로 `hasPaidDigital` 초기값을 정한다.
 *
 * 피해는 잠금 하나가 아니었다 — 그 화면이 「미결제」로 믿으면 **무료 범위까지만 그림을 굽는다.**
 * 그래서 4쪽부터 그림이 영영 안 오고, 책장은 「그림을 만들고 있어요」인 채로 멈추며, 열어 보면
 * 자리표시뿐인 «빈 책»이 된다. 실제 그 책이 그 모양이었다(10쪽 글 전부 · 그림은 1·3쪽에만).
 *
 * ## 이 파일이 쥐는 것 — **두 끝을 같이** 쥔다
 * 구멍이 난 이유가 「쓰는 쪽」과 「읽는 쪽」이 서로 모른 채 멀리 떨어져 있어서였다.
 * 한쪽만 지키면 다른 쪽이 바뀔 때 또 샌다.
 */
const srcDir = dirname(fileURLToPath(import.meta.url));
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const studio = codeOnly(readFileSync(join(srcDir, "StoryStudio.tsx"), "utf8"));
const preview = codeOnly(readFileSync(join(srcDir, "PreviewStory.tsx"), "utf8"));

/** `resumeChatAfterPayment` 의 본문만 잘라낸다 — 파일 어딘가에 있는 것으로는 부족하다. */
function resumeBody(): string {
  const at = studio.indexOf("const resumeChatAfterPayment");
  assert.ok(at > 0, "resumeChatAfterPayment 가 사라졌다 — 이 가드의 대상이 없다");
  const end = studio.indexOf("\n  };", at);
  assert.ok(end > at, "resumeChatAfterPayment 본문의 끝을 못 찾았다");
  return studio.slice(at, end);
}

test("🔴 [쓰는 쪽] resumeChatAfterPayment 가 세션 결제 플래그를 **직접** 쓴다 — 시트가 써 줄 거라는 전제 금지", () => {
  const body = resumeBody();
  assert.match(
    body,
    /* [2026-10-14 문 통합] 생 setItem → `markTabPaid()`. 이 단언이 쥐는 것은 **그 함수가 플래그를
       직접 세운다**이지 호출 모양이 아니다 — 문이 하나로 줄었으니 그 문을 부르는지 본다. */
    /markTabPaid\(\)/,
    "이용권으로 연 책이 미리보기에서 **미결제로 읽힌다** — 뒤 페이지 잠김 + 4쪽부터 그림 영영 안 옴",
  );
  assert.match(body, /setHasPaid\(true\)/, "이 컴포넌트의 state 도 함께 올려야 한다(같은 화면의 벽)");
});

test("🔴 [경로] 이용권으로 열렸을 때 그 자리를 **반드시** 지난다 — 플래그를 세우는 유일한 길이다", () => {
  const at = studio.indexOf("const openPaywallOrSpendCredit");
  assert.ok(at > 0, "openPaywallOrSpendCredit 가 사라졌다");
  const body = studio.slice(at, at + 2600);
  assert.match(body, /spendStoryCredit\(/, "이용권 차감 호출이 사라졌다");
  assert.match(
    body,
    /result === "opened" \|\| result === "already"[\s\S]{0,420}?resumeChatAfterPayment\(\)/,
    "차감 성공이 resumeChatAfterPayment 를 안 탄다 — 여기서 갈라지면 플래그가 또 빈다",
  );
});

test("🔴 [읽는 쪽] 미리보기의 결제 초기값이 여전히 그 세션 플래그다 — 읽는 자리가 바뀌면 쓰는 자리도 같이 옮겨야 한다", () => {
  /* 이 단언은 「읽는 쪽이 안 바뀌었다」를 쥔다. 누가 초기값 소스를 다른 것으로 갈면 이 테스트가
     먼저 깨져서, 위 두 단언이 **아무도 안 읽는 값을 지키고 있는** 상태(좀비 가드)가 되는 것을 막는다. */
  assert.match(
    preview,
    /useState\(\s*\n?\s*\(\) => devPaid \|\| tabPaid\(\)/,
    "PreviewStory 의 hasPaidDigital 초기값이 더는 세션 hasPaid 가 아니다 — StoryStudio 쪽 쓰기도 함께 옮겨야 한다",
  );
});

test("🔴 [결과] 「미결제」로 읽히면 그림이 무료 범위에서 멈춘다 — 잠금만의 문제가 아니라는 증거", () => {
  /* 왜 이것까지 쥐나: 이 결함의 **더 아픈 절반**이 여기였다. 잠금은 눈에 보이지만, 그림이 안
     구워지는 것은 책장에서 「만들고 있어요」로 보여 **영영 기다리게** 만든다. 이 배선이 살아
     있어야 위 플래그 한 줄의 중요도가 설명된다. */
  assert.match(
    preview,
    /scopeTargetsForFree\(\s*storyPagesRef\.current,\s*hasPaidDigitalRef\.current\s*\)/,
    "이미지 생성 범위가 결제 여부를 안 본다 — 이 가드의 전제가 바뀌었으니 머리말도 함께 고칠 것",
  );
});
