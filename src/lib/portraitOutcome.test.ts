import test from "node:test";
import assert from "node:assert/strict";
import { resolvePortraitOutcome } from "./portraitOutcome.ts";

/**
 * [ADR-0053 §2.6] 초상 생성 결과 판정의 계약.
 *
 * 이 판정이 이 브랜치의 **가장 위험한 한 줄**이다. 옛 코드는 세션이 없으면 무조건 throw했고
 * (`portraitGeneration.ts` "세션 오류"), 그 throw가 로그인 벽을 붙잡던 유일한 구조적 의존이었다.
 * 그것을 여는 것이 이 브랜치의 본체인데, **여는 방식을 잘못 고르면 로그인 사용자가 조용히
 * 망가진다** — 그래서 「세션이 없다」가 아니라 「초안이 허용됐다」로 가른다.
 */

test("세션이 있으면 업로드 결과를 쓴다 (오늘 경로)", () => {
  assert.deepEqual(
    resolvePortraitOutcome({
      allowDraft: false,
      userId: "u1",
      uploaded: { ok: true, publicUrl: "https://x/p.webp" },
      dataUrl: "data:image/webp;base64,AA",
    }),
    { url: "https://x/p.webp", appearance: undefined, pending: false },
  );
});

test("🔴 allowDraft면 세션이 없어도 dataURL을 돌려준다 — 초안이 그것을 보관한다", () => {
  assert.deepEqual(
    resolvePortraitOutcome({
      allowDraft: true,
      userId: null,
      uploaded: null,
      dataUrl: "data:image/webp;base64,AA",
    }),
    { dataUrl: "data:image/webp;base64,AA", appearance: undefined, pending: true },
  );
});

test("🔴 allowDraft가 아니면 세션 부재는 여전히 throw — 조용한 강등 금지 (S8)", () => {
  // 왜 `userId == null`을 draft로 읽으면 안 되나:
  // `getSession()`은 토큰 갱신 창에서 **일시적으로** null을 줄 수 있다. 그것을 draft로 읽으면
  // 로그인 사용자의 초상이 조용히 dataURL로 굳는데, 그 값은 로컬 저장에서 벗겨지고
  // (`storyStorage.ts:83`) 이미지 앵커로도 못 쓴다(절대룰 #8). 시끄러운 실패가 조용한 실패로
  // 바뀌는 것이고, 그건 이 리포가 반복해서 경계해 온 실패 방향이다.
  assert.throws(() =>
    resolvePortraitOutcome({
      allowDraft: false,
      userId: null,
      uploaded: null,
      dataUrl: "data:image/webp;base64,AA",
    }),
  );
});

test("🔴 세션이 있으면 allowDraft여도 업로드 실패는 throw — 초안으로 도망가지 않는다", () => {
  // 세션이 있다는 건 갈 곳(Storage)이 있다는 뜻이다. 업로드가 실패했는데 초안으로 접으면
  // 플러시가 이미 끝난 상태(row 존재)에서 초안이 생겨 두 진실이 공존한다.
  assert.throws(() =>
    resolvePortraitOutcome({
      allowDraft: true,
      userId: "u1",
      uploaded: { ok: false, error: "boom" },
      dataUrl: "data:image/webp;base64,AA",
    }),
  );
});

test("appearance는 어느 갈래에서도 그대로 실린다 — 캐릭터 락의 입력이다", () => {
  const appearance = { hair: "짧은 갈색" };
  const live = resolvePortraitOutcome({
    allowDraft: false, userId: "u1",
    uploaded: { ok: true, publicUrl: "https://x/p.webp" },
    dataUrl: "data:,A", appearance,
  });
  const draft = resolvePortraitOutcome({
    allowDraft: true, userId: null, uploaded: null, dataUrl: "data:,A", appearance,
  });
  assert.equal(live.appearance, appearance);
  assert.equal(draft.appearance, appearance);
});

test("🔴 [전수] pending:true는 오직 «초안 허용 + 세션 없음»에서만 나온다", () => {
  const pendings: string[] = [];
  for (const allowDraft of [true, false]) {
    for (const userId of ["u1", null]) {
      for (const uploaded of [
        { ok: true as const, publicUrl: "https://x/p.webp" },
        { ok: false as const, error: "e" },
        null,
      ]) {
        let out: { pending: boolean } | null = null;
        try {
          out = resolvePortraitOutcome({ allowDraft, userId, uploaded, dataUrl: "data:,A" });
        } catch {
          continue;
        }
        if (out.pending) pendings.push(`${allowDraft}/${userId}/${JSON.stringify(uploaded)}`);
      }
    }
  }
  assert.deepEqual(pendings, [
    'true/null/{"ok":true,"publicUrl":"https://x/p.webp"}',
    'true/null/{"ok":false,"error":"e"}',
    "true/null/null",
  ]);
});
