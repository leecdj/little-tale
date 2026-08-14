/**
 * perfTrackCore.ts — 체감 지연을 **비율 지표(SLI)** 로 접는 순수 규칙.
 *
 * ## 왜 퍼센타일이 아니라 버킷인가
 * 우리 계측 경로(`trackFunnel` → `increment_funnel_stage`)는 **단계 이름 카운터**다.
 * 숫자 필드가 없고, 단계 이름은 `^[a-z0-9_]{1,40}$`만 통과한다
 * (`20260804020000_funnel_dimensions.sql:84`). 그래서 `duration_ms`를 그대로 실을 수 없다.
 *
 * 새 테이블을 파는 대신 버킷을 쓰는 이유는 타협이 아니라 **벤치마크의 원래 모양**이다 —
 * LY Corp(네이버·LINE)의 SLI 예시가 "HTTP GET이 300ms 내에 응답을 완료한 **비율**"이다.
 * 퍼센타일이 아니라 임계 이하의 비율이고, 그건 카운터 두 개로 정확히 표현된다.
 * 즉 이 구조는 스키마 변경 0으로 SLO를 걸 수 있는 형태다.
 *
 * ## 왜 다리(leg)마다 임계가 다른가
 * 책장은 밀리초, 미리보기는 십수 초가 정상이다. 한 임계를 공유하면 둘 중 하나는
 * 항상 100%거나 항상 0%라 지표가 죽는다.
 *
 * ## 이 파일이 순수한 이유
 * `node --test`가 alias(`@/`) 없이 도므로, supabase를 import하는 순간 규칙을 테스트로
 * 잠글 수 없게 된다(`childProfileCore.ts`와 같은 분리 — 배선은 `perfTrack.ts`).
 */

/** 측정 대상 구간. 새 구간을 늘리려면 여기와 화이트리스트를 **함께** 고친다. */
export type PerfLeg = 'library' | 'preview';

/** 버킷 경계(ms 이하). `fast`가 SLI의 분자, 셋의 합이 분모다. */
export interface LegThresholds {
  /** 이 값 이하 = `fast`. SLO를 걸 대상. */
  readonly fast: number;
  /** 이 값 이하 = `slow`. 초과는 `vslow`. */
  readonly slow: number;
}

/**
 * 구간별 임계 — **각 구간이 실제로 재는 양에서 역산했다**(임의값 아님).
 *
 * ## `library` — 프로필 해석 + 진행중 목록 1왕복
 * 측정 지점은 `inProgressTask`의 종료다(`MyLibrary.tsx`). 콜드 경로는 `child_profiles` →
 * `stories` **직렬 2왕복**이고, 같은 파일에 기록된 프로덕션 PostgREST 실측이
 * median 185ms · p90 452ms이므로 콜드 p90 ≈ 904ms다.
 *
 * ⚠️ 그 실측은 완성 탭 조회(`completedTask`)에서 잰 값이라 이 구간과 쿼리가 다르다.
 *    다만 이쪽은 1왕복이고 프로필 해석이 얹히므로 같은 자릿수로 본다 — `fast = 1000ms`는
 *    그 p90 위에 여유를 둔 선이다. 500ms로 잡으면 콜드가 전부 slow로 몰려 웜/콜드 구분이
 *    사라지고, 2000ms면 오늘 이미 100%라 무엇을 고쳐도 지표가 안 움직인다.
 *
 * ## `preview` — 이 화면에서 **표지를 기다린 잔여 시간**
 * 🔴 원시 생성 시간(18~23초)이 아니다. 그 오해로 임계를 15초로 잡았다가 검수에서 잡혔다.
 * 티저는 Q3 답변 직후 착수해 Q4~제목선택 동안 흡수되고(`StoryStudio.ensurePreviewSample`),
 * 흡수가 통하면 표지가 **마운트 시점에 이미 sessionStorage에 있어 동기로 세팅된다**
 * (`PreviewStory.tsx:861-864`). 즉 통한 판은 수십 ms다 — 15초 임계면 지표가 영구히 100%다.
 *
 * 그래서 이 구간이 답하는 질문은 **"흡수 설계가 실제로 통했나"**이고, 그건 지금까지 한 번도
 * 측정된 적이 없다. `fast = 2000ms`는 "기다렸다고 느끼지 않는 선"(흡수 성공),
 * `slow = 10000ms` 초과는 명백히 기다린 판이다. 흡수가 실패했거나, 책장에서 재진입했거나,
 * 결제 후 배달 중인 세션이 여기 잡힌다.
 */
export const PERF_THRESHOLDS: Readonly<Record<PerfLeg, LegThresholds>> = {
  library: { fast: 1_000, slow: 3_000 },
  preview: { fast: 2_000, slow: 10_000 },
};

export type LatencyBucket = 'fast' | 'slow' | 'vslow';

/**
 * 이 소요 시간이 어느 버킷인가.
 *
 * ⚠️ 음수·NaN·Infinity는 `null`이다. 측정 실패를 `fast`로 접으면 시계가 고장난 세션이
 * 지표를 좋게 만든다 — 그건 계측이 거짓말을 시작하는 지점이다.
 */
export function latencyBucket(leg: PerfLeg, ms: number): LatencyBucket | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return null;
  const t = PERF_THRESHOLDS[leg];
  if (!t) return null;
  if (ms <= t.fast) return 'fast';
  if (ms <= t.slow) return 'slow';
  return 'vslow';
}

/**
 * 카운터에 올릴 단계 이름. 측정 불가면 `null`(발화하지 않는다).
 *
 * ⚠️ 결과는 반드시 `^[a-z0-9_]{1,40}$`를 만족해야 한다 — 서버 RPC가 그 밖을 **조용히
 * 버린다**(예외가 아니라 0 반환). 다리 이름을 늘릴 때 길이를 넘기면 계측이 소리 없이 죽는다.
 * 그 계약은 `perfTrackCore.test.ts`가 잠근다.
 */
export function latencyStage(leg: PerfLeg, ms: number): string | null {
  const bucket = latencyBucket(leg, ms);
  return bucket ? `lat_${leg}_${bucket}` : null;
}

/**
 * 세션 중복 제거 키 — **버킷이 아니라 다리 단위**다.
 *
 * 버킷별로 잠그면 한 세션이 콜드(slow)와 웜(fast)에 **동시에** 들어가 비율의 분모가
 * 부풀고 "몇 %의 세션이 빨랐나"를 답할 수 없게 된다. 다리 단위로 잠가야
 * `fast / (fast+slow+vslow)`가 곧 세션 비율이 된다.
 *
 * 그래서 이 지표는 **세션 단위 SLI**다(요청 단위가 아니다) — 한 세션의 첫 측정이 대표값이고,
 * 그건 "사용자가 처음 겪은 인상"이라는 뜻이라 SLI로서 오히려 정직하다.
 */
export function latencyDedupKey(leg: PerfLeg): string {
  return `lat_${leg}`;
}

/** 화이트리스트·대시보드가 참조하는 전체 단계 목록(생성 순서 고정). */
export const ALL_LATENCY_STAGES: readonly string[] = (['library', 'preview'] as const).flatMap(
  (leg) => (['fast', 'slow', 'vslow'] as const).map((b) => `lat_${leg}_${b}`),
);
