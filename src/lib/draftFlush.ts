/**
 * draftFlush.ts — 초안을 서버로 올리는 **순서**. I/O는 주입받는다(순수 테스트 가능).
 *
 * [ADR-0053 §2.3] 로그인 성공이 유일한 트리거이고, 순서가 계약이다:
 *   프로필 확보 → 초상 업로드 → row 확보 → 진행 저장
 *
 * ## 🔴 이 함수가 **하지 않는** 두 가지
 * **초안을 지우지 않고, 결제 시트를 열지 않는다.** 둘 다 `ok: true`를 확인한 호출부의 일이다.
 * 여기서 하면 "실패하면 초안이 남는다"(S7)가 구현 세부에 걸리게 되는데, 그 보장이 이
 * 브랜치에서 가장 비싼 실패 — **«결제했는데 빈 책»** — 을 막는 장치다. 구조로 두면
 * 나중에 누가 이 파일을 고쳐도 그 보장이 깨지지 않는다(테스트가 소스로 잠근다).
 *
 * ## 🔴 실패에도 `dbStoryId`를 실어 보낸다 (H17)
 * `createInProgressStory`는 2026-08-02에 재사용을 **의도적으로 폐기**했다
 * (`storyPersistence.ts:58-81` — "한 기록 = 한 row"). 부를 때마다 새 row가 생기므로,
 * row는 만들었는데 저장이 실패한 상태에서 **재시도가 또 row를 만든다.** 그러면 반쪽 row가
 * 쌓이고 `MyLibrary`(DB만 읽는다)가 그것들을 진행중 카드로 그린다.
 * 그 폐기를 되살리지 않고 푸는 방법이 이것이다 — **만든 id를 실패 결과에 실어** 호출부가
 * 기록하게 하고, 다음 시도는 `createRow`에서 그것을 재사용한다.
 *
 * ## 던져도 접는다
 * 각 단계는 네트워크를 탄다. 예외가 위로 새면 로그인 직후 화면이 죽는데, 그 자리는
 * 부모가 결제하려고 막 로그인한 순간이다 — 이 브랜치에서 이탈이 가장 비싼 지점.
 * 그래서 예외를 **그 단계의 실패**로 접고, 뒤 단계는 부르지 않는다.
 */

export type FlushStage = "profile" | "upload" | "row" | "save";

export type FlushResult =
  | { ok: true; dbStoryId: string; portraitUrl: string }
  /** `dbStoryId`가 있으면 **그 row는 이미 만들어졌다** — 호출부가 기록해 재시도가 재사용한다. */
  | { ok: false; stage: FlushStage; dbStoryId?: string };

export interface FlushIO {
  /** `ensureChildProfileForCurrentUser` — 없으면 RLS가 모든 쓰기를 0행으로 막는다. */
  ensureProfile: () => Promise<string | null>;
  /** 초안 dataURL → Storage → public URL. 이미 올라가 있으면 그 URL을 그대로 준다. */
  uploadPortrait: () => Promise<string | null>;
  /** 이미 있으면 그 id, 없으면 새로 만든다(호출부가 `dbStoryIdRef ?? create`로 조립). */
  createRow: () => Promise<string | null>;
  saveProgress: (dbStoryId: string) => Promise<boolean>;
}

/** 단계 하나를 실행하고 예외를 `null`/`false`로 접는다. */
async function step<T>(run: () => Promise<T>, onThrow: T): Promise<T> {
  try {
    return await run();
  } catch (e) {
    console.error("[draftFlush] step failed", e);
    return onThrow;
  }
}

export async function flushDraft(io: FlushIO): Promise<FlushResult> {
  if (!(await step(io.ensureProfile, null))) return { ok: false, stage: "profile" };

  const portraitUrl = await step(io.uploadPortrait, null);
  if (!portraitUrl) return { ok: false, stage: "upload" };

  const dbStoryId = await step(io.createRow, null);
  if (!dbStoryId) return { ok: false, stage: "row" };

  const saved = await step(() => io.saveProgress(dbStoryId), false);
  // 🔴 실패해도 id를 들려 보낸다 — 이게 없으면 재시도마다 row가 하나씩 는다(위 §H17).
  if (!saved) return { ok: false, stage: "save", dbStoryId };

  return { ok: true, dbStoryId, portraitUrl };
}
