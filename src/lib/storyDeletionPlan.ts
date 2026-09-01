/**
 * storyDeletionPlan — "이 스토리를 지우면 무엇을 지워야 하는가"를 계산하는 순수 함수.
 *
 * 삭제는 되돌릴 수 없고, 잘못 지우면 **다른 유저의 자산까지 파괴**할 수 있어
 * (아래 q9 참조) 대상 계산을 I/O에서 분리해 테스트로 잠근다.
 *
 * ⚠️ 절대 삭제 금지 — `story-tts/q9/` · `story-tts/t{n}/`(ADR-0041 턴 원테이크 · 버전 무관)
 *   전역 텍스트해시 TTS 캐시로 **전 유저가 공유**한다
 *   (supabase/functions/generate-tts/index.ts 의 q9 캐시히트 경로).
 *   한 유저의 삭제가 씨딩 코퍼스(1,372건)를 파괴하고 전체 합성비를 재발생시킨다.
 *   경로가 storyId 프리픽스가 아니므로 스토리 단위 삭제에 절대 포함되면 안 된다.
 *
 * ⚠️ 이번 범위 밖 — `character-portraits`
 *   경로가 `{userId}/{characterUuid}/`라 storyId와 매핑이 없어 스토리 단위로
 *   열거할 수 없다. 조연 초상은 `crypto.randomUUID()`(helperPortrait.ts)라
 *   어디에도 기록되지 않는 영구 고아다. GC 배치는 별건.
 */

export interface StorageDeletionTarget {
  bucket: "story-images" | "story-tts";
  /** 이 프리픽스 아래 객체를 전부 지운다. 반드시 `/`로 끝난다. */
  prefix: string;
  /**
   * 누가 실행할 수 있는가 — RLS 제약에서 나온다.
   *
   * `client`: story-images는 소유자 범위 SELECT/DELETE 정책이 있어 브라우저에서 가능
   *           (20260718000000 "Users can list own story images" + 기존 DELETE 정책)
   * `server`: story-tts는 storage.objects 정책이 **0건**이라 클라이언트가 list도
   *           delete도 못 한다. 경로에 userId 프리픽스가 없어 소유자 범위 정책을
   *           만들 수도 없다(`{storyId}/`·`q9/`). service_role 엣지에서만 가능.
   */
  executor: "client" | "server";
}

export interface StoryDeletionPlan {
  /** 삭제할 DB stories row id. 매핑이 없으면 null(로컬 기록만 지운다). */
  dbStoryId: string | null;
  /** 삭제할 스토리지 프리픽스 목록. dbStoryId가 없으면 빈 배열. */
  storage: StorageDeletionTarget[];
  /** 로컬 기록(localStorage SavedStory) id. DB 전용 항목이면 null. */
  localStoryId: string | null;
}

export interface BuildDeletionPlanInput {
  /** DB stories row id (UUID). 완성책은 항상 있고, 진행중은 매핑이 있을 때만. */
  dbStoryId?: string | null;
  /** localStorage SavedStory id (`story_<ts>_<rand>`). DB 전용 항목이면 생략. */
  localStoryId?: string | null;
  /** 소유자 uid — story-images 경로가 `{userId}/{storyId}/`라 필요. */
  userId?: string | null;
}

/** storyId가 스토리지 프리픽스로 안전한지 — 경로 조작·와일드카드 차단. */
function isSafePathSegment(v: string): boolean {
  // Supabase storyId는 UUID, userId도 UUID. 영숫자·하이픈만 허용.
  return /^[A-Za-z0-9-]+$/.test(v);
}

/**
 * 삭제 대상을 계산한다. I/O 없음.
 *
 * dbStoryId나 userId가 없거나 안전하지 않으면 **스토리지 대상을 비운다** —
 * 불완전한 프리픽스로 지우느니 안 지우는 게 낫다(과삭제 방지 fail-closed).
 */
export function buildStoryDeletionPlan(input: BuildDeletionPlanInput): StoryDeletionPlan {
  const dbStoryId = input.dbStoryId?.trim() || null;
  const localStoryId = input.localStoryId?.trim() || null;
  const userId = input.userId?.trim() || null;

  const storage: StorageDeletionTarget[] = [];

  if (dbStoryId && isSafePathSegment(dbStoryId)) {
    // story-tts 경로 = `{storyId}/...` (ttsHelpers). q9/ 는 여기에 걸리지 않는다.
    // 정책 0건이라 클라이언트로는 불가 — service_role 엣지 몫.
    storage.push({ bucket: "story-tts", prefix: `${dbStoryId}/`, executor: "server" });

    // story-images 경로 = `{userId}/{storyId}/...` — userId 없으면 프리픽스가
    // 불완전해 다른 유저 폴더를 건드릴 위험이 있으므로 생략한다.
    if (userId && isSafePathSegment(userId)) {
      storage.push({
        bucket: "story-images",
        prefix: `${userId}/${dbStoryId}/`,
        executor: "client",
      });
    }
  }

  return {
    dbStoryId: dbStoryId && isSafePathSegment(dbStoryId) ? dbStoryId : null,
    storage,
    localStoryId,
  };
}

/**
 * 계산된 프리픽스가 전역 공유 자산을 건드리지 않는지 최종 확인.
 * 삭제 실행 직전 호출한다(계획 계산과 실행 사이에 손이 타는 것 방지).
 */
export function isSafeToDelete(target: StorageDeletionTarget): boolean {
  const p = target.prefix;
  if (!p.endsWith("/")) return false; // 프리픽스가 아니면 거부
  if (p.startsWith("q9/") || p === "q9/") return false; // 전역 TTS 캐시
  if (p.startsWith("q2/") || p.startsWith("q3/") || p.startsWith("q-")) return false; // 구 전역 캐시 잔재
  // [ADR-0041] 턴 원테이크 전역 캐시. q9/와 같은 이유로 삭제 금지 —
  // 유저 간 공유 자산이라 한 스토리를 지운다고 없애면 남의 음성이 사라진다.
  // (이름이 든 턴은 `{storyId}/t-…`라 스토리 프리픽스로 정상 삭제된다.)
  // 🔴 **버전 번호를 박지 말 것.** `TURN_VER`(ttsHelpers.ts)는 목소리를 바꿀 때마다 오르는데
  //    t1만 막아 두면 다음 버전 코퍼스가 그대로 삭제 가능해진다 — 2026-09-01 t1→t2 범프에서
  //    실제로 뚫렸다(검수 전 발견). 전역 턴 네임스페이스는 «t + 숫자»가 계약이다.
  //    (`{storyId}/t-…`는 이 패턴에 안 걸린다 — 이름 든 턴은 스토리와 함께 지워지는 게 맞다.)
  if (/^t\d+\//.test(p)) return false;
  if (p.includes("..")) return false;
  if (p === "/" || p.trim() === "") return false;
  return true;
}
