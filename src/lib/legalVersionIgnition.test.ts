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
 * 🔴 [Fix round 1, 2026-09-04 — 리뷰 반영] 이 파일에는 원래 ③번 계약("점화 당일
 * 채워야 할 자리표시자가 아직 실제 날짜가 아님을 드러낸다")을 재는 테스트가 있었는데
 * **방향이 거꾸로였다** — "자리표시자가 남아 있다"를 통과 조건으로 삼아서, 점화 당일
 * 자리표시자를 실제 날짜로 **제대로 바꾸면 그 테스트가 실패**하고, 자리표시자를 그대로
 * 방치한 채 켜면 조용히 통과했다. 그건 가드가 아니라 가드의 반대다. 그 테스트는 지웠다
 * — 방향이 바로잡힌 대체 가드는 `legalVersionQ3.test.tsx`다. [Fix round 2, 코디네이터
 * 회신] 처음엔 이것도 `test.skip`이었는데 "스킵된 가드는 가드가 아니다"는 지적을
 * 받아 스킵 없이 **항상 실행**되는 두 테스트(배선 + 조건부 값 형식)로 다시 짰다 —
 * 이유·양방향(3방향) 뮤테이션 증거는 그 파일 상단 주석.
 *
 * 🔴 이 파일은 `node --test`(Vite 밖)로 실행되므로 `import.meta.env`가 `undefined`다 —
 * `isChatPaywallCopyEnabled()`가 항상 OFF로 평가된다(`checkoutCopySplit.test.ts`와 같은
 * 사정). ON 분기의 실제 렌더 검증(시행일이 새 문안과 함께 바뀌는지)은 위 `legalVersionQ3
 * .test.tsx`(점화 당일)와 점화 리허설(Phase 3)의 몫이다.
 *
 * ⚠️ [Fix round 1] 아래 "함수로 호출한다" 계열 두 테스트(legalConsent.ts·LegalLayout.tsx
 * 호출부 검사)는 소스 정규식 검사라 **깨지기 쉽다** — 예: `const v = LEGAL_VERSION();
 * ...terms_version: v` 처럼 호출을 지역 변수로 끌어올리는 리팩터는 동작은 정확히 같은데
 * 이 정규식엔 안 걸려 테스트가 실패한다(오탐). 그래도 지금 배선 그대로일 때 "다시
 * 상수 참조로 되돌리는" 진짜 회귀는 확실히 잡으므로 남겨 둔다 — 문자열 그대로 두되,
 * 리팩터하다 이 테스트가 실패하면 "버그"가 아니라 "정규식이 새 형태를 못 따라온다"부터
 * 의심할 것.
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
/* [2026-10-10] 아이 사진 주인공이 **기본 켜짐**이 되면서 기본 버전은 사진 발효일이다(수집 항목·국외 이전 수신자 추가).
   Q3 플래그와 무관하게 사진 쪽이 우선한다(`legalVersion.ts`). */
test("기본(사진 기능 켜짐)에서 LEGAL_VERSION()·LEGAL_EFFECTIVE_DATE()는 사진 발효일이고 같은 날이다", async () => {
  const mod = await import("./legalVersion.ts");
  assert.equal(mod.LEGAL_VERSION(), "2026-10-10");
  assert.equal(mod.LEGAL_EFFECTIVE_DATE(), "2026년 10월 10일");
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

/**
 * ⚠️ [Fix round 1] 이 테스트는 정규식이 `newVersion`이라는 **정확한 변수 이름**에
 * 묶여 있다 — CRITICAL 단조성 가드(`legalConsent.ts` 참고)를 넣으면서 `LEGAL_VERSION()`
 * 호출을 지역 변수로 끌어올렸기 때문. 변수 이름을 바꾸는 리팩터는 동작이 정확히 같아도
 * 이 테스트를 깨뜨린다 — 실패하면 먼저 "회귀냐, 이름만 바뀐 거냐"부터 확인할 것
 * (파일 상단 주석에도 같은 경고가 있다).
 */
test("legalConsent.ts는 LEGAL_VERSION을 함수로 호출한다 (참조만 하지 않는다)", () => {
  const src = read("lib/legalConsent.ts");
  assert.match(src, /const newVersion = LEGAL_VERSION\(\);/, "기록 경로가 LEGAL_VERSION()을 호출해 지역 변수로 받지 않는다");
  assert.match(src, /terms_version:\s*newVersion/, "upsert가 검증·비교를 거친 newVersion을 쓰지 않는다");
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
