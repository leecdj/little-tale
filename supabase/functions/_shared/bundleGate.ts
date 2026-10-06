/**
 * 묶음 판매의 **서버측** 스위치.
 *
 * ## 왜 프런트 플래그로는 안 되나 (2026-10-06 검수 [심각])
 *
 * `src/lib/bundleFlag.ts`의 `isBundleEnabled()`는 `import.meta.env.VITE_BUNDLE`를 읽는다.
 * 그건 **번들러가 빌드 시점에 박는 값**이고 Deno 런타임에는 존재하지 않는다 —
 * 즉 **프런트 플래그는 Edge 함수를 하나도 막지 못한다.**
 *
 * 그 상태로 `create-payment-order`가 `bundle3`를 받으면, 화면에 묶음이 안 보여도
 * 누구든 본문에 `{"productKey":"bundle3"}`를 넣어 23,700원짜리 주문을 발급받을 수 있다.
 * 그런데 적립(`confirm-payment`)이 아직 배선되기 전이라면 **23,700원을 내고 1권만 열린다** —
 * 막는 쪽이 아니라 **돈을 받고 안 주는** 쪽의 사고다.
 *
 * ## 계약
 * - 기본 **OFF**. 시크릿이 없으면 묶음은 존재하지 않는 것으로 취급한다.
 * - 켜는 말은 프런트와 **같은 어휘**(on/true/1) — 두 스위치가 다른 말을 쓰면 한쪽만 켜진다.
 * - 켜는 순서: ① `confirm-payment` 적립까지 배포 완료 ② `supabase secrets set BUNDLE_ENABLED=on`
 *   ③ Vercel `VITE_BUNDLE=on` + 재배포. 🔴 **②를 ③보다 먼저** — 반대로 하면 화면엔 묶음이
 *   보이는데 서버가 400으로 끊는다.
 */
export const parseBundleGate = (raw: unknown): boolean =>
  ["on", "true", "1"].includes(String(raw ?? "").trim().toLowerCase());

export const isBundleEnabledServer = (): boolean =>
  parseBundleGate(Deno.env.get("BUNDLE_ENABLED"));
