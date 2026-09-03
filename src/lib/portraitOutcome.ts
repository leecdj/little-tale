/**
 * portraitOutcome.ts — 「초상을 만들었는데, 이걸 어디에 둔 것으로 볼 것인가」의 **순수 판정**.
 *
 * [ADR-0053 §2.6] 로그인 벽이 Q3 페이월 안으로 옮겨가면 무료 구간에는 세션이 없다. 그런데
 * 초상 업로드는 Storage RLS가 `{auth.uid()}/` 폴더를 요구해서 세션을 필수로 한다 —
 * **로그인 없이 깨지던 유일한 지점**이 그것이고, 옛 코드는 거기서 `"세션 오류"`로 throw했다.
 *
 * ## 🔴 왜 `userId == null`을 초안으로 읽으면 안 되나
 * `getSession()`은 **토큰 갱신 창에서 일시적으로 null**을 줄 수 있다. 그 null을 「초안이다」로
 * 읽으면 **로그인한 사용자의 초상이 조용히 dataURL로 굳는다.** 그리고 그 값은
 *   - 로컬 저장에서 벗겨지고(`storyStorage.ts:83` — base64는 quota를 위협한다)
 *   - 이미지 앵커로 못 쓴다(Gemini가 HTTPS로 당긴다 — **절대룰 #8**)
 * 즉 **시끄러운 실패가 조용한 실패로 바뀐다.** 옛 코드의 throw는 리빌을 Q2로 미루는 대신
 * 사실을 드러냈고, 그 성질을 잃으면 안 된다.
 *
 * 그래서 가르는 축은 「세션이 있나」가 아니라 **「초안이 허용됐나」**다. 호출부가
 * `resolveDraftMode() === "draft"`일 때만 `allowDraft: true`를 넘긴다 — 판정의 근거가
 * 우연한 상태(세션 유무)가 아니라 **선언된 모드**가 된다.
 *
 * ## 왜 별도 파일인가
 * `portraitGeneration.ts`는 supabase 클라이언트를 물어 `node --test`에 못 들어온다.
 * 같은 이유로 갈라 둔 형제가 이미 셋 있다 — `payStepGate.ts` · `claimOutcome.ts` ·
 * `portraitResponse.ts`. 이 파일은 **아무것도 import하지 않는다**(appearance는 제네릭).
 */

/** 업로드까지 끝났다 — 공개 URL이 있고 이미지 앵커로 쓸 수 있다(절대룰 #8). */
export interface UploadedPortrait<A = unknown> {
  url: string;
  appearance?: A;
  pending: false;
}

/** 아직 서버에 없다 — 초안이 dataURL을 보관하고, 로그인 시 플러시가 올린다. */
export interface PendingPortrait<A = unknown> {
  dataUrl: string;
  appearance?: A;
  pending: true;
}

export type PortraitOutcome<A = unknown> = UploadedPortrait<A> | PendingPortrait<A>;

/**
 * 초안 갈래인가.
 *
 * 🔴 **`r.pending ? … : …`로 직접 가르지 않는다.** 이 리포는 `tsconfig.app.json`이
 * `strict: false`라 불리언 리터럴 판별자로 유니온이 좁혀지지 않는다(실측: `r.url` 접근이
 * `TS2339`로 죽는다). 타입 가드는 strictness와 무관하게 양쪽 갈래를 모두 좁힌다 —
 * 캐스트(`as`)로 넘기면 나중에 필드 이름이 바뀔 때 컴파일러가 아무 말도 안 한다.
 */
export function isPendingPortrait<A>(o: PortraitOutcome<A>): o is PendingPortrait<A> {
  return o.pending === true;
}

export function resolvePortraitOutcome<A = unknown>(input: {
  /** `resolveDraftMode() === "draft"`. 세션 유무가 아니라 **선언된 모드**여야 한다. */
  allowDraft: boolean;
  userId: string | null;
  uploaded: { ok: true; publicUrl: string } | { ok: false; error: string } | null;
  dataUrl: string;
  appearance?: A;
}): PortraitOutcome<A> {
  // 세션이 없다 = 업로드할 곳이 없다. 초안이 허용됐을 때만 그것을 정상으로 본다.
  if (!input.userId) {
    if (!input.allowDraft) throw new Error("세션 오류 — 페이지를 새로 고침해주세요");
    return { dataUrl: input.dataUrl, appearance: input.appearance, pending: true };
  }
  // 세션이 있으면 갈 곳이 있다는 뜻이다. 실패를 초안으로 접지 않는다 —
  // 접으면 row가 이미 있는 사용자에게 초안이 생겨 두 진실이 공존한다.
  if (!input.uploaded || !input.uploaded.ok) throw new Error("Storage upload failed");
  return { url: input.uploaded.publicUrl, appearance: input.appearance, pending: false };
}
