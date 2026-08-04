/**
 * childProfileCore.ts — "이 브라우저가 지금 어느 child_profile로 조회해야 하는가"의 **판정 규칙**.
 * 배선(supabase·auth)은 `childProfile.ts`가 진다. 여기는 순수 — 그래야 규칙을 테스트로 잠근다.
 *
 * ## 왜 생겼나 (2026-08-04 프로덕션 실측)
 * 책장은 이 값을 얻으려고 `waitForValue`로 **localStorage 키가 나타나기를 100ms 간격으로
 * 최대 8초 폴링**했다. 그 키를 쓰는 주체는 책장이 아니라 **TopNav 안의 `useAuth` 이펙트**다
 * (`useAuth.ts` → `ensureChildProfileForCurrentUser`). 페이지의 데이터 로드가 내비게이션
 * 컴포넌트의 이펙트 순서에 얹혀 있었고, 그래서 둘이 깨졌다:
 *   ⑴ 키가 늦으면 그 시간이 **통째로 죽은 시간**이다 — 그동안 조회를 시작조차 하지 않는다.
 *   ⑵ 키가 **영영 안 오는 경우**(로그아웃·프로필 적재 실패)에도 똑같이 8초를 태운다.
 *
 * 실측(1440px, 스켈레톤 노출→사라짐):
 *   · 로그인 + 키 있음   0.63s (Supabase 요청 3건)
 *   · 로그인 + 키 없음   1.00s (키 도착 0.81s, 요청 8건)
 *   · 키가 끝내 안 옴    **8.44s — 그동안 Supabase 요청 0건**
 * 8.1s는 `waitForValue`의 기본 타임아웃 8000ms와 정확히 일치했다. "느린 조회"가 아니라
 * **아무것도 안 하고 기다린 8초**였다.
 *
 * ## 승계한 규칙 (감사 §B P0-5)
 * 막아야 하는 것은 "**프로필이 준비되기 전에 '책이 없어요'로 확정하는 것**"이다. 폴링은 그
 * 규칙의 구현 수단이었을 뿐이고, 규칙 자체는 여기서 더 강하게 지켜진다 — 추측해서 기다리는
 * 대신 **적재를 직접 실행하고 그 결과를 기다린다**.
 *
 * ## 판정 순서
 *   1. 캐시에 있으면 즉시 반환 — 정상 경로 지연 0(왕복 0회).
 *   2. 로그인 세션이 없으면 **기다리지 않고 즉시 null**. 기다려도 절대 안 채워지는 값을
 *      8초 기다린 것이 옛 결함의 본체다.
 *   3. 세션이 있으면 적재를 직접 실행하고 결과를 기다린다. 동시 호출은 하나로 합친다
 *      (실측에서 `/auth/v1/user` 3회·`child_profiles` 2회 중복 왕복이 관측됐다).
 *
 * ⚠️ 반환 `null`은 **"없다"가 아니라 "모르겠다"**다 — 호출부가 그걸로 "책 없음"을 확정하면
 *    이 파일이 고치려던 P0-5로 되돌아간다.
 */

export interface ChildProfileDeps {
  /** 캐시(localStorage) 읽기. throw해도 "캐시 없음"으로 본다(프라이빗 모드). */
  readCached: () => string | null;
  /** 로그인 세션 유무. 네트워크가 필요하면 그건 토큰 갱신이라 "죽은 대기"가 아니다. */
  hasLoginSession: () => Promise<boolean>;
  /** 프로필 조회→없으면 생성→캐시 적재. */
  ensure: () => Promise<string | null>;
  /** 적재가 매달릴 때의 안전망. 넘기면 null(=모르겠다). */
  timeoutMs?: number;
  /** 테스트 주입용. 기본은 실제 타이머. */
  sleep?: (ms: number) => Promise<void>;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 진행 중인 적재 1건 — 동시 호출을 합쳐 왕복을 한 벌로 만든다. */
let inFlight: Promise<string | null> | null = null;

/** 테스트 격리용 — 모듈 스코프 in-flight가 케이스 간에 새지 않게 한다. */
export function __resetChildProfileInFlight(): void {
  inFlight = null;
}

export async function resolveChildProfile(deps: ChildProfileDeps): Promise<string | null> {
  const timeoutMs = deps.timeoutMs ?? 12000;
  const sleep = deps.sleep ?? realSleep;

  let cached: string | null = null;
  try {
    cached = deps.readCached();
  } catch {
    cached = null;
  }
  if (cached) return cached;

  // 로그아웃이면 기다릴 대상 자체가 없다 — 즉시 답한다(옛 8초 정체의 본체).
  let loggedIn = false;
  try {
    loggedIn = await deps.hasLoginSession();
  } catch {
    return null;
  }
  if (!loggedIn) return null;

  if (!inFlight) {
    const run = (async () => {
      try {
        return await deps.ensure();
      } catch {
        return null;
      }
    })();
    inFlight = run;
    void run.finally(() => {
      if (inFlight === run) inFlight = null;
    });
  }

  // 적재가 매달리면 스켈레톤이 영구 고착된다 — 빈 화면보다 나쁘므로 상한을 둔다.
  return Promise.race([inFlight, sleep(timeoutMs).then(() => null)]);
}
