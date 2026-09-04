import { test, vi, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * legalVersionQ3.test.tsx — [Fix round 2, 2026-09-04 — 코디네이터 회신 반영] ON 분기 가드,
 * 스킵 없이 항상 실행되는 버전.
 *
 * 이전 판은 `test.skip`이었다 — "스킵된 가드는 가드가 아니다"는 지적이 맞다. 그런데 실제로
 * 시도해 보니 문제는 **스텁 기법의 어색함이 아니었다**: `vi.stubEnv`는 실제로 정상 작동한다
 * (양방향 뮤테이션으로 이미 확인했다, 이전 리포트 참고). 진짜 문제는 이것이다 —
 * **"ON 분기의 실제 값이 날짜 모양이다"라는 단언은 점화 전인 지금 문자 그대로 거짓이다**
 * (`LEGAL_VERSION_Q3 = "PENDING_IGNITION_DATE"`, 의도된 정상 상태). 이 저장소의
 * pre-commit 훅은 `npm test`가 초록이어야 커밋을 받아 준다 — 그 단언을 조건 없이 항상
 * 실행하는 채로 두면 **점화 전까지 이 브랜치의 모든 커밋이 막힌다**(Phase 3 리허설·
 * Phase 4 배포 준비 커밋까지 전부). 그건 가드가 아니라 자물쇠다. 그래서 두 테스트로
 * 나눴다 — 둘 다 **항상 실행**되고, 둘 다 **지금 진짜로 통과**하며(자리표시자를 눈감아
 * 주는 게 아니라 지금 상태에서 검사할 대상이 없어서), 점화가 실제로 일어나면 그 순간부터
 * 진짜로 검사를 시작한다:
 *
 *   ① **배선 테스트** — 플래그 ON이면 `LEGAL_VERSION()`이 `LEGAL_VERSION_Q3`의 **현재
 *      값이 무엇이든 그 값 그대로**를 반환하는지(`vi.doMock` + `vi.resetModules` + 동적
 *      import — `Terms.q3Variant.test.tsx`와 같은 패턴, 코디네이터가 지목한 그 파일).
 *      값의 내용은 안 따진다 — "분기 자체가 죽었는가"만 본다. 이건 언제나 참이어야
 *      하고, 실제로 지금도 참이다(자리표시자든 실제 날짜든 그대로 반환되면 통과).
 *   ② **값 형식 테스트** — 소스에서 `LEGAL_VERSION_Q3`·`LEGAL_EFFECTIVE_DATE_Q3` 리터럴을
 *      직접 읽어(런타임 실행 없이) **자리표시자가 아니라면** 반드시 날짜 모양이어야
 *      한다는 조건부 계약을 잰다. 자리표시자인 지금은 전제가 거짓이라 검사 자체가
 *      비어 있고(공허하게 참) — 점화 당일 그 값을 실제 날짜로 바꾸는 순간 전제가 참이
 *      되어 **그때부터 진짜로 형식을 검사한다.** 반쪽만 바꾸거나(버전만 바꾸고 시행일은
 *      안 바꾸는 등) 형식을 틀리면 그 자리에서 실패한다 — `test.skip`과 달리 **아무도
 *      기억해서 한 단어를 지울 필요가 없다.** 활성화가 자동이다.
 *
 * 두 테스트 다 이 시나리오로 뮤테이션 검증했다(task-2-report.md에 원문 보존):
 *   - 배선 테스트: `legalVersion.ts`의 삼항 분기를 일부러 뒤집으면(`isChatPaywallCopyEnabled()`
 *     앞에 `!`를 붙이면) FAIL, 원복하면 PASS.
 *   - 값 형식 테스트: 지금 상태(자리표시자) → PASS(공허 참). `LEGAL_VERSION_Q3`만 실제
 *     날짜로 바꾸고 `LEGAL_EFFECTIVE_DATE_Q3`는 자리표시자로 남기면(반쪽 교체) → FAIL.
 *     둘 다 실제 날짜로 바꾸면 → PASS. 셋 다 확인 후 원상 복구했다.
 */

afterEach(() => {
  vi.doUnmock("@/lib/chatPaywallFlag");
  vi.resetModules();
});

const legalVersionPath = join(dirname(fileURLToPath(import.meta.url)), "legalVersion.ts");
const readLegalVersionSrc = () => readFileSync(legalVersionPath, "utf8");

function readQ3Literals(src: string): { version: string; effectiveDate: string } {
  const versionMatch = src.match(/const LEGAL_VERSION_Q3 = "([^"]*)";/);
  const dateMatch = src.match(/const LEGAL_EFFECTIVE_DATE_Q3 = "([^"]*)";/);
  if (!versionMatch || !dateMatch) {
    throw new Error("LEGAL_VERSION_Q3/LEGAL_EFFECTIVE_DATE_Q3 리터럴을 못 찾았다 — legalVersion.ts 구조가 바뀌었다. 이 테스트를 갱신할 것");
  }
  return { version: versionMatch[1], effectiveDate: dateMatch[1] };
}

test("[배선] 플래그 ON이면 LEGAL_VERSION()·LEGAL_EFFECTIVE_DATE()가 Q3 리터럴을 그대로 반환한다 (값이 무엇이든 분기가 살아있는지만 본다)", async () => {
  const { version, effectiveDate } = readQ3Literals(readLegalVersionSrc());

  vi.doMock("@/lib/chatPaywallFlag", () => ({ isChatPaywallCopyEnabled: () => true }));
  const mod = await import("./legalVersion.ts");

  expect(mod.LEGAL_VERSION()).toBe(version);
  expect(mod.LEGAL_EFFECTIVE_DATE()).toBe(effectiveDate);
});

test("[값 형식] Q3 리터럴이 자리표시자가 아니라면(=점화 이후) 반드시 날짜 모양이어야 한다", () => {
  const { version, effectiveDate } = readQ3Literals(readLegalVersionSrc());

  if (version === "PENDING_IGNITION_DATE") {
    // 아직 점화 전 — 이 조건에서는 검사할 대상이 없다(전제가 거짓이라 공허하게 참).
    return;
  }
  expect(version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(effectiveDate).toMatch(/^\d{4}년 \d{1,2}월 \d{1,2}일$/);
});
