/**
 * legalVersionIgnition.test.ts — [점화 Phase 2 Task 4, 2026-09-04] `LEGAL_VERSION`·
 * `LEGAL_EFFECTIVE_DATE`가 상수에서 플래그-분기 함수로 바뀐 것의 계약을 잠근다.
 *
 * 왜 이 파일인가 — 왜 이렇게 바꿨는지(플랜의 "지금 올린다"와 이전 판단 "점화 커밋에서만
 * 올린다"의 충돌, 그리고 "같은 스위치로 분기"가 그 둘을 어떻게 화해시키는지)는
 * `legalVersion.ts` 상단의 큰 주석이 원본이다 — 여기서는 그 결정이 지키려는 계약만 잰다:
 *
 *   ① OFF(지금)에서 두 값이 오늘과 **문자 단위로 동일**해야 한다 — Global Constraint
 *      ("플래그 OFF는 끝까지 현행과 동일")가 이 파일에도 적용된다.
 *   ② 소비처(`legalConsent.ts`·`LegalLayout.tsx`)가 **함수 호출**로 참조해야 한다 —
 *      누군가 되돌려서 `LEGAL_VERSION`을 다시 평범한 값으로 참조하면, 그 순간부터
 *      OFF에서도 ON 분기가 우연히 평가될 수 있는 경로가 생긴다(타입 에러로 잡히긴
 *      하지만, "왜 함수인가"를 아는 사람이 실수로 되돌리는 것까지 typecheck가
 *      막아주지는 않는다 — 예: `LEGAL_VERSION` 자체를 다시 문자열 상수로 바꾸면
 *      호출부도 함께 고쳐질 뿐 이 회귀 자체는 안 걸린다).
 *   ③ 점화 당일 채워야 할 자리표시자가 **아직 실제 날짜가 아님**을 드러낸다 — 이건
 *      "0건이어야 통과"가 아니라 "지금 상태를 있는 그대로 보여주는" 문서화 테스트다.
 *      점화 당일 이 상수를 실제 날짜로 바꾸면 이 테스트도 함께 갱신해야 한다(그게
 *      바로 "잊지 않았는지" 확인하는 지점 — 아래 테스트 설명 참고).
 *
 * 🔴 이 파일은 `node --test`(Vite 밖)로 실행되므로 `import.meta.env`가 `undefined`다 —
 * `isChatPaywallCopyEnabled()`가 항상 OFF로 평가된다(`checkoutCopySplit.test.ts`와 같은
 * 사정). ON 분기의 실제 렌더 검증(시행일이 새 문안과 함께 바뀌는지)은 점화 리허설
 * (Phase 3, `vi.stubEnv`를 쓰는 vitest 스위트)의 몫이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(srcDir, rel), "utf8");

/**
 * 🔴 심사 대상 문장이다. OFF에서 이 값이 바뀌면 라이브가 바뀐 것이다 — 재동의 여부와
 * `/terms`·`/privacy` 시행일 표기가 동시에 움직인다.
 */
test("플래그 OFF에서 LEGAL_VERSION()·LEGAL_EFFECTIVE_DATE()가 현행과 동일하다", async () => {
  const mod = await import("./legalVersion.ts");
  assert.equal(mod.LEGAL_VERSION(), "2026-08-05");
  assert.equal(mod.LEGAL_EFFECTIVE_DATE(), "2026년 8월 5일");
});

test("LEGAL_VERSION·LEGAL_EFFECTIVE_DATE는 함수다 (평범한 상수로 되돌리지 않는다)", async () => {
  const mod = await import("./legalVersion.ts");
  assert.equal(typeof mod.LEGAL_VERSION, "function", "LEGAL_VERSION이 함수가 아니다 — 플래그 분기가 사라졌다");
  assert.equal(
    typeof mod.LEGAL_EFFECTIVE_DATE,
    "function",
    "LEGAL_EFFECTIVE_DATE가 함수가 아니다 — 플래그 분기가 사라졌다",
  );
});

test("legalConsent.ts는 LEGAL_VERSION을 함수로 호출한다 (참조만 하지 않는다)", () => {
  const src = read("lib/legalConsent.ts");
  assert.match(src, /terms_version:\s*LEGAL_VERSION\(\)/, "기록 경로가 LEGAL_VERSION()을 호출하지 않는다");
  assert.match(
    src,
    /data\?\.terms_version === LEGAL_VERSION\(\)/,
    "조회 경로가 LEGAL_VERSION()을 호출하지 않는다",
  );
});

test("LegalLayout.tsx는 LEGAL_EFFECTIVE_DATE를 함수로 호출한다 (참조만 하지 않는다)", () => {
  const src = read("components/LegalLayout.tsx");
  assert.match(src, /\{LEGAL_EFFECTIVE_DATE\(\)\}/, "시행일 렌더가 LEGAL_EFFECTIVE_DATE()를 호출하지 않는다");
});

/**
 * 점화 당일 이 자리표시자를 실제 날짜로 바꾸는 사람이 있어야 할 곳을 못 찾는 일이
 * 없도록 — 값 자체가 아니라 "아직 자리표시자"라는 사실을 잰다. 이 테스트가 실패하기
 * 시작하면(즉 정말로 실제 날짜로 바뀌면) 그건 점화가 진행됐다는 뜻이니, 이 assert를
 * 지우고 위 OFF 테스트처럼 실제 값을 박아 넣는 테스트로 바꾼다 — 삭제 자체가 "점화
 * 완료"의 코드 흔적이 된다(legalVersion.ts 상단 주석·체크리스트 그룹 3 #8과 같은 값).
 */
test("[점화 전 임시] ON 분기는 아직 실제 날짜가 아니라 자리표시자다", async () => {
  const mod = await import("./legalVersion.ts");
  const src = read("lib/legalVersion.ts");
  assert.match(src, /PENDING_IGNITION_DATE/, "자리표시자 자체가 사라졌다 — 실제 날짜로 바뀌었는지 확인 후 이 테스트를 갱신할 것");
  // OFF에서 평가하므로 함수 자체는 항상 BASE 값을 낸다 — 여기선 소스에 자리표시자
  // 문자열이 아직 남아 있다는 사실만 확인한다(위 assert.match가 그 확인이다).
  assert.equal(typeof mod.LEGAL_VERSION(), "string");
});
