/**
 * sequenceClaimGuard.ts — 「순번 주장」 금칙의 **단일 원본**. (2026-10-15 검수 [심각])
 *
 * 🔴 **이 파일은 자[尺] 전용이다**(생산 코드가 import 하지 않는다). 그래도 테스트 파일에
 * 두지 않는 이유: 두 자[尺](`checkoutProduct.test.ts` · `landingPriceCopy.test.ts`)가 같은
 * 목록을 봐야 하는데, 테스트 파일을 import 하면 그쪽 테스트가 **두 번 돈다**.
 *
 * ## 왜 목록이 아니라 정규식인가
 * 종전 목록은 `["첫 책","첫책","첫 동화책","첫 번째 책","생애 첫"]` 이었다. 검수가 미끼로
 * **일곱 형태를 통과**시켰다 — `첫${NB}권` · NBSP 리터럴 · `첫번째 책` · `처음 한 권` ·
 * `첫 한 권` · `1권 무료` · `First book free`. 낱말 목록은 띄어쓰기 한 칸에 샌다.
 *
 * ## 🔴 NBSP 가 가장 아팠다
 * `checkoutProduct.ts` 는 **항목 안 공백을 NBSP 로** 쓴다(`다음${NB}책부터` — `break-keep` 이
 * 일반 공백에서 끊어 금액만 다음 줄에 혼자 남기 때문). 그래서 순번도 `첫${NB}권` 으로 들어올
 * 가능성이 가장 높은데, 종전 검사는 **소스의 `${NB}`** 도 **값의 U+00A0** 도 못 봤다.
 * 비교 전에 **둘 다 일반 공백으로 접는다.**
 */

/** 비교 전 정규화 — 소스의 `${NB}` 보간과 값의 U+00A0 를 일반 공백으로, 연속 공백은 하나로. */
export function normalizeClaim(s: string): string {
  return s
    .replace(/\$\{NB\}/g, " ")
    .replace(/[  ]/g, " ")
    .replace(/\s+/g, " ");
}

/**
 * 순번을 주장하는 형태들. **정규화한 문자열**에 대고 쓴다.
 * ⚠️ `1권` 자체는 금칙이 아니다 — `CHECKOUT_PRODUCTS` 의 `label: "1권"` 이 정당하게 있다.
 *    「무료」와 붙을 때만 순번 주장이 된다.
 */
export const SEQUENCE_CLAIM_PATTERNS: readonly RegExp[] = [
  /첫 ?책/,
  /첫 ?동화책/,
  /첫 ?번째/,
  /생애 ?첫/,
  /첫 ?권/,
  /처음 ?한 ?권/,
  /첫 ?한 ?권/,
  /1 ?권 ?무료/,
  /[Ff]irst book/,
];

/** 걸린 형태를 돌려준다(없으면 null) — 단정 메시지에 **무엇이** 걸렸는지 싣기 위해. */
export function findSequenceClaim(raw: string): string | null {
  const s = normalizeClaim(raw);
  for (const re of SEQUENCE_CLAIM_PATTERNS) {
    const m = re.exec(s);
    if (m) return m[0];
  }
  return null;
}
