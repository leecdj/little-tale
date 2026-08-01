import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 소셜 로그인이 **어느 함수로 배선돼 있는지** 소스에서 확인한다.
 *
 * 왜 소스 검사인가: flag 판정이 `import.meta.env`라 번들러가 **정적으로 인라인**하고,
 * 그래서 컴포넌트 테스트에서 `vi.stubEnv`로 켤 수 없다(실측). 그러나 여기서 지켜야 할 것은
 * "버튼이 보이나"가 아니라 **"어느 함수를 부르나"**이고, 그건 소스가 곧 계약이다.
 *
 * ⚠️ **계약 정정 (2026-08-01, 프로덕션 실측)**
 * 이 파일의 옛 계약은 "두 화면 모두 `linkIdentity` 고정, `signInWithOAuth` 금지"였다.
 * 근거는 "signInWithOAuth는 새 계정을 만들어 익명 uid를 갈아치운다"였고 **그 자체는 맞다.**
 * 틀린 것은 그 규칙을 **로그인 화면에까지** 무조건 건 것이다:
 *
 *   `linkIdentity` = "이 익명 유저에게 이 소셜을 **새로** 붙여라"
 *   → 이미 그 소셜로 가입한 사람은 GoTrue가 **항상** 거절한다(`identity_already_exists`).
 *   → 소셜 가입자는 비밀번호가 없어 이메일 경로도 막혀 있다 = **재방문자 전원 로그인 불가.**
 *
 * 그래서 계약을 바꾼다 — 금지가 아니라 **판정**이다:
 * - `Login.tsx`     : 흐름을 `chooseSocialFlow`가 고른다. 잃을 것이 있으면 `link`,
 *                     없거나 재시도면 `signin`. 그리고 `signin` 앞에는 소실 경고가 있어야 한다.
 * - `PreviewStory.tsx`: **`link` 고정.** 결제 화면에 온 사람은 정의상 20페이지짜리 작업 중이라
 *                     세션 교체가 곧 소실이다. 여기서는 옛 계약이 그대로 옳다.
 *
 * 전말·실측 착지 주소는 `socialAuthFlow.ts` 헤더에 있다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const read = (rel: string) => codeOnly(readFileSync(join(srcDir, rel), "utf8"));

test("[결제화면] PreviewStory는 linkIdentity 고정 — 작업 중 세션 교체는 곧 소실", () => {
  const code = read("pages/PreviewStory.tsx");
  if (!/kakao/i.test(code)) return; // 아직 배선 전이면 검사할 것이 없다
  assert.match(code, /auth\.linkIdentity\(/, "PreviewStory에 linkIdentity 호출이 없다 — uid를 보존하지 않는다");
  assert.ok(
    !/auth\.signInWithOAuth\(/.test(code),
    "결제 화면이 signInWithOAuth를 쓴다 — 만들던 20페이지가 남의 것이 된다",
  );
});

test("[로그인화면] 두 흐름이 **모두** 있고, 고르는 것은 chooseSocialFlow다", () => {
  const code = read("pages/Login.tsx");
  assert.match(code, /auth\.linkIdentity\(/, "link 경로가 없다 — 만들던 책이 있는 사람이 소실된다");
  assert.match(code, /auth\.signInWithOAuth\(/, "signin 경로가 없다 — 재방문자가 로그인 불가(2026-08-01 사고)");
  assert.match(code, /chooseSocialFlow\(/, "흐름 선택이 순수 판정을 거치지 않는다 — 조건이 흩어지면 조용히 어긋난다");
  assert.match(
    code,
    /flow === "signin"[\s\S]{0,400}anonymousLossWarning\(/,
    "signin 앞에 소실 경고가 없다 — 세션 교체로 이 기기의 책이 조용히 사라진다",
  );
});

test("[로그인화면] redirectTo를 항상 준다 — 없으면 GoTrue가 Site URL(랜딩)로 되돌린다", () => {
  const code = read("pages/Login.tsx");
  assert.ok(
    !/returnTo\s*\?\s*\{\s*redirectTo/.test(code),
    "redirectTo가 returnTo 유무에 조건부다 — returnTo 없는 진입(TopNav)이 랜딩으로 착지한다",
  );
  assert.match(code, /options:\s*\{\s*redirectTo\s*\}/, "redirectTo가 options에 실리지 않는다");
});
