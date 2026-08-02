import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 로그인 화면의 "로그인 없이 바로 만들기" CTA가 **채팅 진입 게이트 flag에 묶여 있는지** 확인한다.
 *
 * 왜 소스 검사인가: flag 판정이 `import.meta.env`라 번들러가 정적으로 인라인하고, 그래서
 * 컴포넌트 테스트에서 켜고 끌 수 없다(`kakaoLoginWiring.test.ts`와 같은 방침·같은 이유).
 * 지켜야 할 것은 "버튼이 어떻게 생겼나"가 아니라 **"언제 렌더되나"** 이고, 그건 한 줄이다.
 *
 * 🔴 지키는 것: **게이트가 켜진 동안 이 CTA는 렌더되지 않는다.**
 * 게이트가 보낸 사용자가 이 버튼을 누르면 홈 → 캐릭터 재선택 → 시작 → 다시 이 화면으로
 * 돌아온다(무한 루프). 하필 화면에서 가장 크고 밝은 버튼(`variant="hero"`)이 그 함정이고,
 * 게이트가 켜진 동안 "로그인 없이 만들 수 있다"는 문구 자체가 사실이 아니다.
 * (2026-07-31 편집장 실사용 지적 — 라이브에서 재현되던 상태다.)
 *
 * flag OFF(롤백)에서는 익명 우선 진입이 제품 기본 경로이므로 버튼은 살아 있어야 한다.
 * 그래서 "삭제"가 아니라 "flag 연동"이 계약이다.
 */
const loginPath = join(dirname(fileURLToPath(import.meta.url)), "..", "pages", "Login.tsx");
const code = readFileSync(loginPath, "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

test("[게이트] '로그인 없이 바로 만들기' CTA가 되살아나지 않는다", () => {
  // 🔴 [2026-08-02 강화] 옛 계약은 "CTA는 게이트 flag가 꺼졌을 때만 렌더된다"였다.
  // flag OFF(익명 우선 진입)라는 롤백 경로를 전제한 계약인데, 익명 세션이 사라져(ADR-0031)
  // 그 경로 자체가 없다. 이제 이 버튼은 **어떤 상태에서도 막다른 길**이다 —
  // 누르면 홈 → 캐릭터 재선택 → 시작 → 다시 이 화면으로 돌아오는 무한 루프이고,
  // 하필 화면에서 가장 크고 밝은 버튼이 그 함정이었다(2026-07-31 편집장 실사용 지적).
  // 그래서 "flag 연동"이 아니라 **"존재하지 않음"**이 계약이다.
  assert.ok(
    !/로그인 없이 바로 만들기/.test(code),
    "CTA가 되살아났다 — 익명 진입이 없으므로 누르면 무한 루프에 빠진다",
  );
});

test("[게이트] 게이트 flag를 화면이 직접 읽지 않는다 — 판정은 한 곳", () => {
  // 게이트는 이제 상시 ON이라 화면이 분기할 것이 없다. flag 이름을 직접 읽는 것도 금지 —
  // 판정이 두 곳에 생기면 한쪽만 바뀌어 조용히 어긋난다(원래 계약의 취지는 유지).
  assert.ok(
    !/VITE_CHAT_LOGIN_GATE/.test(code),
    "flag 이름을 직접 읽고 있다 — 판정은 chatEntryGate 한 곳이어야 한다",
  );
  assert.ok(
    !/chatGateEnabled/.test(code),
    "화면이 게이트 상태로 분기한다 — 게이트는 상시 ON이라 분기할 대상이 없다",
  );
});
