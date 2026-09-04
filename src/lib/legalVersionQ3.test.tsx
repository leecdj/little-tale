import { test, vi, expect } from "vitest";

/**
 * legalVersionQ3.test.tsx — [Fix round 1, 2026-09-04 — 리뷰 반영] `LEGAL_VERSION()`·
 * `LEGAL_EFFECTIVE_DATE()`의 **ON 분기**가 실제 날짜 모양인지 스텁 플래그로 직접 잰다.
 *
 * 이전 판(`legalVersionIgnition.test.ts`의 "[점화 전 임시]" 테스트)은 방향이 거꾸로였다
 * — "자리표시자가 남아 있다"를 통과 조건으로 삼아서, 점화 당일 자리표시자를 실제 날짜로
 * 바꾸면 오히려 그 테스트가 실패하고, 자리표시자를 그대로 둔 채 켜면 조용히 통과했다.
 * 그 테스트는 지웠다 — 이 파일이 방향을 바로잡은 것으로 대체한다.
 *
 * 🔴 **왜 지금 활성화하지 않았는가(`test.skip`)** — 오늘(점화 전) ON 분기의 진짜 값은
 * `PENDING_IGNITION_DATE` 자리표시자이고, **그게 지금은 맞는 상태다**(`legalVersion.ts`
 * 상단 주석 — 점화일을 모르는 채로 지어내지 않기로 한 결정, 이유 전문 거기 참고). 이
 * assert를 지금 켜 두면 "정상 상태인데 실패하는" 테스트가 되어 `npm run verify`를
 * 영원히 막는다. Phase 1의 "편집장 확정 대기" 접미사 잔존 0건 가드도 값이 전부 확정된 **뒤에**
 * 추가됐지 확정 전엔 없었다 — 같은 순서를 따른다.
 *
 * **활성화 방법(점화 당일, 자리표시자를 실제 날짜로 바꾸는 바로 그 커밋에서)**:
 * 아래 `test.skip`을 `test`로 한 단어만 바꾼다. 미리 심어 둔 이유가 이것이다 — 활성화가
 * "테스트를 새로 짜는 일"이 아니라 "한 단어 지우는 일"이 되게.
 *
 * 🔍 **검수 증거(양방향 뮤테이션, task-2-report.md에 원문 보존)** — 이 assert를 임시로
 * `test`로 바꿔 실행한 결과: ① 자리표시자 상태(오늘 상태 그대로) → **FAIL**
 * (`"PENDING_IGNITION_DATE"`가 날짜 정규식에 안 걸림). ② `LEGAL_VERSION_Q3`·
 * `LEGAL_EFFECTIVE_DATE_Q3`를 임시로 `"2026-09-10"`/`"2026년 9월 10일"`로 바꾼 뒤 재실행 →
 * **PASS**. 두 결과 다 확인 후 원상 복구(자리표시자 유지, `test.skip` 유지)하고 커밋했다
 * — 커밋에는 이 증거가 아니라 스킵 상태만 남는다.
 *
 * `.tsx`인 이유 — `vi.stubEnv`가 필요해서다(vitest 전용). `node --test`는 이 플래그를
 * 켤 수단이 없다(`legalVersion.ts` 상단 주석).
 */
test.skip("[점화 당일 활성화] 플래그 ON이면 LEGAL_VERSION()·LEGAL_EFFECTIVE_DATE()가 실제 날짜 모양이다", async () => {
  vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
  const mod = await import("./legalVersion.ts");
  expect(mod.LEGAL_VERSION()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(mod.LEGAL_EFFECTIVE_DATE()).toMatch(/^\d{4}년 \d{1,2}월 \d{1,2}일$/);
  vi.unstubAllEnvs();
});
