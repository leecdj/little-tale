/**
 * waitForValue.ts — "아직 준비 안 된 값"을 정해진 시간 안에서 기다린다. 순수(주입식) 구현.
 *
 * 왜 있나 (감사 2026-07-30 §B P0-5 / §E 순위 5): 책장의 완성책 조회가 `anon_child_profile_id`를
 * **한 번만** 읽는다. 프로필 적재는 비동기 2왕복이라(로그인 시 `useAuth`의 `onAuthStateChange`
 * → `ensureChildProfileForCurrentUser`, `auth.ts:8-31`) `/my-library`에 직접 착지하면 키가 없는
 * 상태로 조회가 끝나 **"완성된 동화책이 없어요"로 확정**된다.
 * 재조회 트리거가 없어 수동 새로고침 전까지 회복되지 않는다.
 *
 * ⚠️ 익명 제거(③-A)로도 이 필요는 안 사라진다 — 적재 주체가 `useAnonAuth`에서 `useAuth`로
 * 바뀌었을 뿐, **여전히 비동기**다. 지우면 P0-5가 로그인 사용자에게 그대로 재발한다.
 *
 * 이 파일을 따로 두는 이유: 결함의 본체는 "기다리지 않는다"라는 **타이밍 규칙**이고,
 * 규칙은 테스트로 잠글 수 있어야 한다. `sleep`·`now`를 주입받아 실시간 없이 검증한다.
 */

export interface WaitForValueOptions {
  /**
   * 이 시간이 지나면 포기하고 `null`. 무한 대기 금지 — 스켈레톤 영구 고착이 빈 화면보다 나쁘다.
   *
   * 🔴 기본값이 8초인 이유(2026-07-31 실측으로 4초에서 올림): 두 실패의 무게가 다르다.
   * 너무 짧으면 **"책이 없어요"라는 거짓말**(이 모듈이 고치려던 바로 그 버그)이 돌아오고,
   * 너무 길면 로딩 스켈레톤이 조금 더 보인다. 후자가 훨씬 가볍다.
   * 4초는 실제로 부족했다 — 프로필 적재는 왕복 3회(익명 로그인 → 조회 → 없으면 생성)라
   * 회선이 느리면 4초를 넘긴다(지연 주입 실측에서 타임아웃 → 조회 0회 재현).
   */
  timeoutMs?: number;
  /** 재시도 간격. */
  intervalMs?: number;
  /** 테스트 주입용. 기본은 실제 타이머. */
  sleep?: (ms: number) => Promise<void>;
  /** 테스트 주입용. 기본은 `Date.now`. */
  now?: () => number;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * `read()`가 비어 있지 않은 값을 줄 때까지 폴링한다.
 *
 * - 첫 호출은 **즉시** 한다(이미 준비된 경우 지연 0 — 정상 경로에 비용을 더하지 않는다).
 * - `null`·`undefined`·빈 문자열은 "아직 없음"으로 본다.
 * - `read()`가 던지면(사파리 프라이빗 모드의 localStorage 등) 그 회차는 없음으로 취급하고 계속한다.
 * - 시간이 다 되면 `null` — **"없다"가 아니라 "모르겠다"**이므로 호출부는 그렇게 다뤄야 한다.
 */
export async function waitForValue<T>(
  read: () => T | null | undefined,
  options: WaitForValueOptions = {},
): Promise<T | null> {
  const timeoutMs = options.timeoutMs ?? 8000;
  const intervalMs = options.intervalMs ?? 100;
  const sleep = options.sleep ?? realSleep;
  const now = options.now ?? (() => Date.now());

  const started = now();
  for (;;) {
    let v: T | null | undefined;
    try {
      v = read();
    } catch {
      v = null;
    }
    if (v !== null && v !== undefined && v !== ("" as unknown as T)) return v;
    if (now() - started >= timeoutMs) return null;
    await sleep(intervalMs);
  }
}
