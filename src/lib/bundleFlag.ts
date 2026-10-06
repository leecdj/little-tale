/**
 * bundleFlag — 묶음(3·5권) 판매의 단일 스위치.
 *
 * 🔴 **기본 OFF. 켜는 날은 런칭일이다** — 토스 회신으로 재심사 없이 열 수 있음이 확인됐다
 *    (2026-10-06 1:1 문의: *"동일하시다면 별도 검토 없이 판매 가능"* · *"추가 설정하실 것은 없습니다"*).
 *    조건은 **제공기간 표기를 기존과 동일하게 유지하는 것** 하나이고, 그건
 *    `deliveryPeriodLock.test.ts`가 잠근다. 켜기 전까지 코드는 완성된 채 꺼져 있다.
 *
 * 🔴 **이 플래그는 프런트만 막는다.** Edge 함수는 `import.meta.env`를 못 읽으므로
 *    서버는 `supabase/functions/_shared/bundleGate.ts`(`BUNDLE_ENABLED` 시크릿)가 따로 막는다.
 *    **서버를 먼저 켜고 프런트를 나중에** 켠다 — 반대면 화면엔 묶음이 보이는데 서버가 400을 준다.
 *
 * 🔴 OFF면 오늘과 **완전히 같아야 한다** — 결제 시트도, 페이월도, 약관도.
 *    특히 약관: 묶음을 안 파는 동안 묶음 조항이 떠 있으면 «없는 상품의 규칙»을 계약서에
 *    적어 둔 것이 되고, 그건 심사에서 설명할 수 없다.
 *
 * 판정 어휘는 bookTalkFlag·livingStageFlag와 같다(on/true/1).
 */
export const parseBundleFlag = (raw: unknown): boolean =>
  ["on", "true", "1"].includes(String(raw ?? "").trim().toLowerCase());

export const isBundleEnabled = (): boolean => parseBundleFlag(import.meta.env?.VITE_BUNDLE);
