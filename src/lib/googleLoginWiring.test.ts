import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { isGoogleLoginEnabled, googleLinkMessage, classifyLinkError } from "./googleAccount.ts";

/**
 * 구글 로그인이 **uid를 보존하는 함수**로 배선돼 있는지 소스에서 확인한다.
 *
 * 왜 소스 검사인가: flag 판정이 `import.meta.env`라 번들러가 정적으로 인라인해서 컴포넌트
 * 테스트로는 켤 수 없다(`kakaoLoginWiring.test.ts`와 같은 방침·같은 실측 근거).
 * 지켜야 할 것은 "버튼이 보이나"가 아니라 **"어느 함수를 부르나"** 이고, 그건 소스가 곧 계약이다.
 *
 * 🔴 `signInWithOAuth`는 **새 계정**을 만들어 익명 uid를 갈아치운다 → 만들던 책이 남의 것이 된다.
 * `linkIdentity`는 현재 유저에 신원을 덧붙여 uid를 보존한다. 이 한 글자 차이가 소실 방지의 전부다
 * (ADR-0026 §2 — 카카오에 이미 걸린 규율을 구글에도 그대로 건다).
 */
const loginPath = join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "Login.tsx");
const code = readFileSync(loginPath, "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

test("[ADR-0026] 구글도 linkIdentity를 쓴다 — provider: \"google\"", () => {
  assert.match(
    code,
    /linkIdentity\(\{\s*provider:\s*"google"/,
    "구글이 linkIdentity로 배선되지 않았다 — 익명 uid가 갈아치워져 만들던 것이 사라진다",
  );
  assert.ok(!/auth\.signInWithOAuth\(/.test(code), "signInWithOAuth 사용 금지");
});

test("[게이트] 구글 버튼은 flag로 감싼다 — 콘솔 설정 전 노출 금지", () => {
  assert.match(code, /googleEnabled && \(\s*<GoogleLoginButton/);
  assert.match(code, /const googleEnabled = isGoogleLoginEnabled\(\)/);
  assert.ok(
    !/VITE_GOOGLE_LOGIN/.test(code),
    "flag 이름을 직접 읽고 있다 — 판정이 두 곳이 되면 한쪽만 바뀌어 조용히 어긋난다",
  );
});

test("isGoogleLoginEnabled: '1'·'true'만 ON, 나머지는 OFF(기본 OFF)", () => {
  assert.equal(isGoogleLoginEnabled({ VITE_GOOGLE_LOGIN: "1" }), true);
  assert.equal(isGoogleLoginEnabled({ VITE_GOOGLE_LOGIN: "true" }), true);
  assert.equal(isGoogleLoginEnabled({ VITE_GOOGLE_LOGIN: "0" }), false);
  assert.equal(isGoogleLoginEnabled({ VITE_GOOGLE_LOGIN: "" }), false);
  assert.equal(isGoogleLoginEnabled({}), false, "미설정이면 OFF여야 한다");
});

test("googleLinkMessage: 분류별로 **사용자가 할 일**이 달라진다 — 뭉개면 안 된다", () => {
  // "이미 가입됨"은 사용자가 할 일이 있는 상태, "설정 안 됨"은 아무것도 할 수 없는 상태다.
  const already = googleLinkMessage("already_linked_elsewhere");
  const notConf = googleLinkMessage("not_configured");
  assert.notEqual(already, notConf);
  assert.match(already, /로그인/, "재로그인 안내가 없다");
  assert.ok(!/undefined|null/.test(googleLinkMessage("unknown")));
});

test("classifyLinkError는 provider 무관 — 구글 경로에서도 같은 판정을 준다", () => {
  assert.equal(classifyLinkError({ message: "Identity is already linked to another user" }), "already_linked_elsewhere");
  assert.equal(classifyLinkError({ message: "Manual linking is disabled" }), "not_configured");
  assert.equal(classifyLinkError({ status: 422 }), "not_configured");
  assert.equal(classifyLinkError({ message: "access_denied" }), "cancelled");
});
