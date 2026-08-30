import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * ADR-0028 배선 가드 — **동의는 계정이 생기는 순간에 받는다.**
 *
 * 왜 소스 검사인가: 이 계약은 "화면이 어떻게 생겼나"가 아니라 **"어느 순서로 무엇을 부르나"**이고,
 * 실행 경로가 리다이렉트를 건너 두 페이지 로드에 걸쳐 있어 컴포넌트 테스트로 재현할 수 없다.
 * (`kakaoLoginWiring.test.ts`와 같은 방침.)
 *
 * 🔴 이 가드가 없으면 소셜 가입자가 **동의 기록 0건**으로 서비스를 쓰는 상태로 조용히 되돌아간다 —
 * 화면은 멀쩡해 보이고 어떤 테스트도 안 깨진다. 실제로 그 상태로 라이브였다(2026-07-31 진단).
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (p: string) =>
  readFileSync(join(srcDir, p), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const login = codeOnly("pages/Login.tsx");
const app = codeOnly("App.tsx");
const hook = codeOnly("hooks/usePendingTermsConsent.ts");

/**
 * 카카오·구글이 **하나의 `startSocial`** 로 합쳐졌다(2026-08-01, 재로그인 경로 추가).
 * 이 파일의 불변식은 그대로다 — 대상 함수 이름만 옮긴다. 두 provider가 같은 함수를 타는지는
 * `googleLoginWiring.test.ts`가 따로 잠근다.
 */
const socialBody = (() => {
  const at = login.indexOf("const startSocial = async");
  if (at < 0) return "";
  // 함수가 길다(흐름 선택 + 소실 경고 + 두 호출 + 실패 정리). 넉넉히 자른다.
  return login.slice(at, at + 2600);
})();

test("[ADR-0028] 소셜 경로는 동의 게이트를 먼저 통과한다", () => {
  assert.ok(socialBody.length > 0, "startSocial이 없다 — 소셜 배선이 바뀌었다면 이 가드를 함께 옮겨야 한다");
  assert.match(
    socialBody,
    /if \(!requireSocialConsent\(\)\) return;/,
    "동의 확인 없이 OAuth로 간다 — 동의 기록 0건 상태로 되돌아간다",
  );
  // 게이트가 OAuth 호출 **앞**이어야 한다. 뒤면 이미 떠난 뒤다.
  const gate = socialBody.indexOf("requireSocialConsent");
  const call = Math.min(
    ...[/auth\.linkIdentity\(/, /auth\.signInWithOAuth\(/]
      .map((re) => socialBody.search(re))
      .filter((i) => i >= 0),
  );
  assert.ok(Number.isFinite(call), "startSocial 안에 OAuth 호출이 없다");
  assert.ok(gate < call, "동의 확인이 OAuth 호출보다 뒤에 있다");
});

test("[ADR-0028] 동의 게이트는 리다이렉트 전에 표식을 남긴다", () => {
  const at = login.indexOf("const requireSocialConsent");
  const body = login.slice(at, at + 600);
  assert.match(body, /validateTermsConsent\(/, "동의 여부 판정이 공용 함수가 아니다");
  assert.match(body, /markTermsConsentPending\(/, "표식을 안 남기면 복귀 후 기록할 근거가 없다");
});

test("[ADR-0028] 기록 마무리는 **앱 루트**에 있다 — 복귀 착지점이 로그인 화면이 아니다", () => {
  assert.match(app, /usePendingTermsConsent\(\)/, "앱 루트에서 안 부른다 — 정상 경로에서 영영 실행되지 않는다");
  assert.ok(
    !/usePendingTermsConsent\(\)/.test(login),
    "로그인 화면에서 부르고 있다 — 소셜 복귀는 returnTo로 착지하므로 그 화면을 다시 지나지 않는다",
  );
});

test("🔴 [ADR-0028] 소셜 연결이 **즉시 실패**하면 표식을 버린다 — 고아 표식 금지", () => {
  // reviewer 지적 2026-07-31: linkIdentity는 리다이렉트 없이 즉시 실패할 수 있다
  // (가장 흔한 것이 already_linked_elsewhere). 표식이 남으면 같은 탭에서 이후 정식 세션이 서고
  // 새로고침이 한 번 더 나는 순간 앱 루트가 소비해 **이미 동의한 사용자의 동의 시각을 덮어쓴다.**
  const cleanups = socialBody.match(/abandonSocialConsent\(\)/g) ?? [];
  // ⑴ err 분기 ⑵ catch 분기 — **떠나지 못한 모든 경로**에서 정리해야 한다.
  //
  // [2026-08-02] 옛 계약은 3건이었다. ⑶은 "소실 경고로 떠나지 않고 되돌아가는 분기"였는데,
  // 익명 소실 경고가 사라져(ADR-0031) 그 분기 자체가 없다. 남은 둘은 그대로 필수다 —
  // 표식이 남으면 이후 정식 세션이 서는 순간 **이미 동의한 사용자의 동의 시각을 덮어쓴다.**
  assert.ok(
    cleanups.length >= 2,
    `startSocial의 실패 정리가 ${cleanups.length}건 — err·catch **둘 다** 필요하다`,
  );
  assert.match(login, /clearPendingTermsConsent\(/, "표식 취소 함수를 쓰지 않는다");
});

test("[ADR-0028] 세션 확인이 표식 소비보다 **먼저**다 — 조회 실패로 동의가 유실되면 안 된다", () => {
  // 순서가 뒤집히면 getUser 실패 시 표식만 사라지고 기록은 안 되어 동의가 통째로 유실된다.
  const getUserAt = hook.indexOf("getUser()");
  const consumeAt = hook.indexOf("consumePendingTermsConsent(");
  assert.ok(getUserAt > 0 && consumeAt > 0, "두 호출이 다 있어야 한다");
  assert.ok(getUserAt < consumeAt, "표식 소비가 세션 확인보다 앞이다 — 조회 실패 시 동의가 유실된다");
});

test("[ADR-0028] 익명 세션에는 동의를 기록하지 않는다 — 유령 기록 방지", () => {
  assert.match(hook, /if \(user\.is_anonymous\) return;/, "익명 가드가 없다");
  // 가드가 **호출**보다 앞이어야 한다. `recordTermsAgreement`만 찾으면 import 줄을 잡는다.
  const callAt = hook.indexOf("recordTermsAgreement()");
  assert.ok(callAt > 0, "기록 호출이 없다");
  assert.ok(
    hook.indexOf("is_anonymous") < callAt,
    "익명 가드가 기록보다 뒤에 있다 — 사라질 계정에 동의가 붙는다",
  );
});

test("[ADR-0028] 결제 화면의 동의 체크박스는 남아 있다 — 기존 소셜 가입자를 계속 잡는다", () => {
  // [2026-08-30 Task 8] 결제 시트가 `PreviewStory` 인라인에서 `components/CheckoutSheet.tsx`로 옮겨졌다(2026-08-30 Task 8 — 챗 페이월이 같은 시트를 써야 해서. 근거는 그 파일 상단 주석).
  // 동의 조건·기록은 시트와 함께 옮겨갔다 — 지키려는 계약은 그대로다.
  const sheet = codeOnly("components/CheckoutSheet.tsx");
  assert.match(sheet, /requiresConsent/, "결제 화면의 동의 조건이 사라졌다");
  assert.match(sheet, /recordTermsAgreement\(\)/, "결제 경로의 동의 기록이 사라졌다");
});
