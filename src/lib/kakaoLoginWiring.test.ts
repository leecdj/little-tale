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

test("[결제화면] PreviewStory는 OAuth를 직접 부르지 않는다 — 카카오는 `quickPayLogin`이 로그인 화면과 같은 길로", () => {
  // 🔴 [2026-10-10 교체] 옛 계약은 «PreviewStory는 linkIdentity 고정»이었다(익명 세션이 만들던 책을 uid째 지키려고).
  // 익명 세션이 사라졌고(ADR-0031) 1분 책은 로그인 전엔 DB가 아니라 같은 탭 sessionStorage 초안이라
  // OAuth 왕복을 넘어 살아 있다(`quickBookDraft` 머리말) — 지킬 uid가 없다. 그리고 linkIdentity는
  // 이미 카카오로 가입한 사람을 GoTrue가 항상 거절한다(아래 로그인화면 테스트의 2026-08-01 사고).
  // 그래서 결제 시트의 «카카오로 계속하고 결제»는 로그인 화면과 같은 signInWithOAuth를 탄다.
  const code = read("pages/PreviewStory.tsx");
  assert.ok(!/auth\.signInWithOAuth\(/.test(code), "PreviewStory가 OAuth를 직접 부른다 — `quickPayLogin.ts`로 모은다");
  assert.ok(!/auth\.linkIdentity\(/.test(code), "PreviewStory에 linkIdentity가 되살아났다 — 카카오 가입자가 결제 화면에서 로그인 불가가 된다");
  const quick = read("lib/quickPayLogin.ts");
  assert.match(quick, /auth\.signInWithOAuth\(/);
  assert.ok(!/auth\.linkIdentity\(/.test(quick));
  assert.match(quick, /markTermsConsentPending\(/, "버튼 누름이 동의다 — 떠나기 전에 표식을 남겨야 앱 루트가 기록한다(ADR-0028)");
});

test("[로그인화면] 흐름은 signInWithOAuth 하나뿐 — link 갈래가 되살아나면 실패", () => {
  // 🔴 [2026-08-02 교체] 옛 계약은 "두 흐름이 모두 있고 chooseSocialFlow가 고른다"였다.
  // 두 갈래의 존재 이유는 "익명이 만들던 책을 지킬 것인가"였는데, 익명 세션이 사라져
  // (ADR-0031) 지킬 것이 없다 — 판정이 상수로 무너졌고 link는 도달 불가가 됐다.
  //
  // 이제 지켜야 하는 것은 **link가 되살아나지 않는 것**이다. 되살아나면 ADR-0029가 고친
  // 사고가 그대로 재발한다 — `linkIdentity`는 이미 그 소셜로 가입한 사람을 GoTrue가 항상
  // 거절하고(identity_already_exists), 그 거절은 OAuth 왕복 뒤 서버 콜백에서 나므로
  // 클라이언트 에러로 잡히지 않아 **소셜 가입자 전원이 침묵 속에 로그인 불가**였다.
  const code = read("pages/Login.tsx");
  assert.match(code, /auth\.signInWithOAuth\(/, "signin 경로가 없다 — 소셜 로그인이 통째로 죽는다");
  assert.ok(
    !/auth\.linkIdentity\(/.test(code),
    "로그인 화면에 linkIdentity가 되살아났다 — 재방문자가 다시 로그인 불가가 된다(2026-08-01 사고)",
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
