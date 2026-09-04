import { test, vi, beforeEach, expect } from "vitest";

/**
 * legalConsentMonotonic.test.tsx — [Fix round 1, 2026-09-04 — CRITICAL 리뷰 반영]
 * `recordTermsAgreement()`가 실제로 뒤로 안 가는지를 **소스 스캔이 아니라 함수를 직접
 * 호출해서** 잰다. 배경·시나리오 전문은 `legalConsent.ts` 상단 주석 — 요약하면 플래그가
 * 롤백돼 `LEGAL_VERSION()`이 옛 값으로 돌아왔을 때, 이미 기록된 더 나중(narrower 8조②에
 * 동의한) 버전을 옛 값으로 덮어써서 유일한 증거를 지우던 사고를 막는 가드다.
 *
 * 왜 vitest(.tsx)인가 — `legalConsent.ts`가 `supabase.from(...)` 체인을 실제로 호출하므로
 * 그 체인과 `@/lib/legalVersion`을 목으로 갈아 끼워야 한다. `node --test`는 `vi.mock`도
 * `@/` 별칭도 없다(`legalVersion.ts` 상단 주석 참고). `.tsx`인 이유는 vitest.config.ts가
 * `src/**\/*.test.tsx`만 수집해서다(내용은 JSX 없이 순수 로직).
 *
 * `@/lib/legalVersion`을 통째로 목한 이유 — 플래그를 스텁해서 실제 `LEGAL_VERSION()`을
 * 움직이는 방법도 있지만, 그러면 이 테스트가 `legalVersion.ts`의 **현재 자리표시자
 * 리터럴 값**("PENDING_IGNITION_DATE")에 묶인다 — 점화 당일 그 리터럴이 실제 날짜로
 * 바뀌면 이 테스트가 의미를 잃는다(legalVersionQ3.test.tsx가 바로 그 자리를 진다).
 * 이 파일은 "버전 문자열이 어떻든 규칙 자체가 지켜지는가"만 보므로 값을 직접 주입한다.
 */

const getUser = vi.fn();
const selectMaybeSingle = vi.fn();
const upsertMaybeSingle = vi.fn();
const legalVersionMock = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: () => getUser() },
    from: (table: string) => {
      if (table !== "profiles") throw new Error(`unexpected table in test double: ${table}`);
      return {
        select: () => ({ eq: () => ({ maybeSingle: () => selectMaybeSingle() }) }),
        upsert: () => ({ select: () => ({ maybeSingle: () => upsertMaybeSingle() }) }),
      };
    },
  },
}));

vi.mock("@/lib/legalVersion", () => ({
  LEGAL_VERSION: () => legalVersionMock(),
  LEGAL_EFFECTIVE_DATE: () => "무관(이 파일에서 안 씀)",
}));

import { recordTermsAgreement } from "./legalConsent";

beforeEach(() => {
  getUser.mockReset().mockResolvedValue({ data: { user: { id: "u1", email: "a@b.com" } } });
  selectMaybeSingle.mockReset();
  upsertMaybeSingle.mockReset().mockResolvedValue({
    data: { id: "u1", terms_agreed_at: "2026-09-04T00:00:00.000Z", terms_version: "placeholder" },
    error: null,
  });
  legalVersionMock.mockReset().mockReturnValue("2026-08-05");
});

test("[CRITICAL] 저장된 버전이 더 나중(사전순으로 큰) 값이면 지금 버전으로 덮어쓰지 않는다", async () => {
  // 이미 "2026-09-10"(예: Q3 점화일)에 동의한 이력이 있는데, 지금 계산된 LEGAL_VERSION()은
  // "2026-08-05"(예: 플래그 롤백 후)다 — 옛 값으로 덮으면 narrower 8조②에 동의했다는
  // 유일한 증거가 사라진다.
  legalVersionMock.mockReturnValue("2026-08-05");
  selectMaybeSingle.mockResolvedValue({ data: { terms_version: "2026-09-10" }, error: null });

  const result = await recordTermsAgreement();

  expect(result.ok).toBe(true); // 유저 입장에선 실패가 아니다 — no-op 성공.
  expect(upsertMaybeSingle).not.toHaveBeenCalled();
});

test("저장된 이력이 없으면(신규 동의) 정상적으로 기록한다", async () => {
  selectMaybeSingle.mockResolvedValue({ data: null, error: null });

  const result = await recordTermsAgreement();

  expect(result.ok).toBe(true);
  expect(upsertMaybeSingle).toHaveBeenCalledTimes(1);
});

test("저장된 버전이 지금 버전보다 더 오래됐으면(진짜 개정) 갱신한다", async () => {
  legalVersionMock.mockReturnValue("2026-09-10");
  selectMaybeSingle.mockResolvedValue({ data: { terms_version: "2026-08-05" }, error: null });

  const result = await recordTermsAgreement();

  expect(result.ok).toBe(true);
  expect(upsertMaybeSingle).toHaveBeenCalledTimes(1);
});

test("저장된 버전과 지금 버전이 같으면 다시 쓰지 않는다(불필요한 재기록 방지)", async () => {
  legalVersionMock.mockReturnValue("2026-08-05");
  selectMaybeSingle.mockResolvedValue({ data: { terms_version: "2026-08-05" }, error: null });

  const result = await recordTermsAgreement();

  expect(result.ok).toBe(true);
  expect(upsertMaybeSingle).not.toHaveBeenCalled();
});

/**
 * 🔴 [Fix round 1 — CRITICAL, 두 번째 구멍] 화면(`/terms`)만 자리표시자가 눈에 띄게
 * 깨지고 DB는 조용히 오염된다던 리뷰 지적을 직접 잰다 — `LEGAL_VERSION()`이 날짜
 * 모양이 아니면(자리표시자 추정) 아예 쓰지 않는다.
 */
test("[CRITICAL] LEGAL_VERSION()이 날짜 모양이 아니면(자리표시자) 저장을 거부한다", async () => {
  legalVersionMock.mockReturnValue("PENDING_IGNITION_DATE");
  selectMaybeSingle.mockResolvedValue({ data: null, error: null });

  const result = await recordTermsAgreement();

  expect(result.ok).toBe(false);
  expect(upsertMaybeSingle).not.toHaveBeenCalled();
});
