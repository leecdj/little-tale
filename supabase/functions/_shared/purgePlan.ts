/**
 * purgePlan.ts — "무엇을 지워도 되는가"의 **순수 판정**.
 *
 * 왜 순수 함수인가: 삭제는 되돌릴 수 없다. 판정이 Edge 본체에 인라인으로 있으면
 * 회귀를 테스트할 수 없고, 한 번 잘못 지우면 복구 경로가 없다
 * (`storyDeletionPlan.ts`와 같은 이유·같은 모델).
 *
 * 감사 근거: `docs/audits/2026-07-30-privacy.md` PRV-P0-004(삭제 미전파) · P0-006(무기한 보유)
 *
 * 🚫 **절대 규율 — 전역 공유 TTS 캐시(`q9/`)는 어떤 경우에도 삭제 대상이 아니다.**
 *    씨딩 코퍼스 1,372건이 들어 있고, 한 유저의 정리가 전 유저의 자산을 파괴한다.
 *    그래서 "지우면 안 되는 것을 뺀다"가 아니라 **"지워도 되는 것만 통과시킨다"**(fail-closed)로 짰다.
 */

/** 전역 공유 TTS 캐시 프리픽스. 이름이 안 든 문장의 음성이 여기 모인다. */
export const TTS_GLOBAL_CACHE_PREFIX = "q9";

/**
 * 방치 이야기를 파기하기까지의 유예.
 *
 * ⚠️ 이 숫자는 **제품 결정**이다. 30일은 실측 기반의 보수적 초기값이다 —
 * 2026-07-31 조회에서 3일 이상 방치된 미완성 이야기 45건 중 최고령이 33일이었고,
 * 그 사이 아무도 지우지 않았다. "돌아오는가"의 복귀 곡선은 아직 없으므로(그 쿼리는
 * 별건), 관측된 최고령보다 짧게 잡지 않는다. 곡선이 나오면 줄일 수 있다.
 */
export const ABANDONED_AFTER_DAYS = 30;

/** UUID v4 형태만 storyId로 인정한다. 그 외 이름의 디렉터리는 정체 불명 = 손대지 않는다. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `story-tts` 최상위 항목 이름이 **정리 대상 후보**인가.
 *
 * 통과 조건은 하나뿐이다: **storyId(UUID) 모양.**
 * `q9`도, 빈 문자열도, 점 파일도, 처음 보는 이름도 전부 거부한다 — 새 프리픽스가
 * 생겼을 때 자동으로 삭제 대상이 되는 것을 막는다(사람이 이 함수를 고쳐야 대상이 된다).
 */
export function isPurgeableTtsPrefix(name: string): boolean {
  const n = (name ?? "").trim().replace(/\/$/, "");
  if (!n || n === TTS_GLOBAL_CACHE_PREFIX) return false;
  return UUID_RE.test(n);
}

/**
 * 후보 프리픽스 중 **살아 있는 스토리가 없는 것**(고아)만 고른다.
 *
 * 고아 = 명시적 삭제(`deleteStoryEverywhere`)로 DB row는 지워졌는데 스토리지만 남은 것.
 * `story-tts`는 `storage.objects` 정책이 0건이라 브라우저가 못 지우고
 * `deferredToServer`에 쌓이기만 했다 — 그 소비자가 여기다.
 */
export function selectOrphanPrefixes(
  prefixes: readonly string[],
  liveStoryIds: ReadonlySet<string>,
): string[] {
  return prefixes
    .map((p) => (p ?? "").trim().replace(/\/$/, ""))
    .filter((p) => isPurgeableTtsPrefix(p))
    .filter((p) => !liveStoryIds.has(p.toLowerCase()));
}

/** 방치 파기의 기준 시각. 이 시각보다 오래된 것만 대상. */
export function abandonedCutoff(now: Date, days = ABANDONED_AFTER_DAYS): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}
