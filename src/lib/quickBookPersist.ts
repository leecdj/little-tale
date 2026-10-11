/**
 * quickBookPersist — 부모 1분 모드(A)의 초안 책을 **로그인 뒤** DB 책으로 만든다.
 *
 * [2026-10-09 편집장 «로그인은 결제할 때(②)»] A의 책은 로그인 없이 세션에만 있다(`quickBookDraft`).
 * 결제 시트는 DB 책 id(`dbStoryId`)로 주문을 만들므로, 결제 직전 이 함수가 DB 책을 만든다:
 *   ① 초상이 아직 dataURL이면 스토리지에 올린다(챗의 `uploadPendingDraftPortrait`와 같은 일)
 *   ② `createInProgressStory` + 재유도 입력(seed·outline·비블) 갱신 — 실패를 삼키지 않는다(아래 주석)
 *      (특히 `answers`·`variationSeed` — 결제 뒤 서버가 이 둘로 나머지 쪽을 **재유도**한다).
 * 실패하면 null — 호출부는 결제 시트를 열지 않고 다시 시도하게 한다(조용히 다른 책에 주문이 붙지 않게).
 */
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { ensureChildProfileForCurrentUser } from "@/lib/auth";
import { createInProgressStory, type ProgressPayload } from "@/lib/storyPersistence";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import type { QuickBookDraft } from "@/lib/quickBookDraft";

type Bible = { visualAnchor?: { selectedImageUrl?: string } } & Record<string, unknown>;

export async function persistQuickDraft(
  draft: QuickBookDraft,
  /** 핸드오프의 비블(초상 dataURL이 여기 산다). 없으면 초안의 비블. */
  handoffBible: Bible | null | undefined,
): Promise<{ storyId: string; portraitUrl?: string } | null> {
  const { data } = await supabase.auth.getSession();
  const uid = data.session?.user?.id;
  if (!uid) return null;
  await ensureChildProfileForCurrentUser();

  const bible: Bible = JSON.parse(JSON.stringify(handoffBible ?? draft.storyBible ?? {}));
  let portraitUrl = bible.visualAnchor?.selectedImageUrl;
  if (portraitUrl?.startsWith("data:")) {
    const up = await uploadPortraitToStorage(portraitUrl, uid, draft.characterUuid, draft.artStyleIndex);
    portraitUrl = up.ok ? up.publicUrl : undefined;
    if (bible.visualAnchor) bible.visualAnchor.selectedImageUrl = portraitUrl ?? "";
  }

  const payload: ProgressPayload = {
    title: draft.title,
    theme: draft.theme,
    language: draft.language,
    characterData: { ...draft.character, ...(portraitUrl ? { avatarImageUrl: portraitUrl } : {}) } as unknown as Json,
    messages: (draft.messages ?? []) as unknown as Json,
    answers: draft.answers,
    currentQuestion: 10,
    storyBible: bible as unknown as Json,
    variationSeed: draft.variationSeed,
    artStyleIndex: draft.artStyleIndex,
    ...(draft.factPack ? { factPack: draft.factPack } : {}),
    ...(draft.outline20 ? { outline20: draft.outline20 } : {}),
  };
  const storyId = await createInProgressStory(payload);
  if (!storyId) return null;
  /* 🔴 `saveProgress`를 쓰지 않는다 — 그 함수는 실패를 삼킨다(void). 여기서 빠지면 `variation_seed`·`outline_20`이
     비어 결제 뒤 재유도가 LLM 폴백(다른 책)으로 떨어지는데, 결제 시트는 이미 열려 있다(검수 지적). 실패면 null →
     호출부가 결제 시트를 열지 않는다. */
  const { error } = await supabase
    .from("stories")
    .update({
      story_bible: payload.storyBible ?? null,
      variation_seed: draft.variationSeed,
      ...(draft.factPack ? { fact_pack: draft.factPack } : {}),
      ...(draft.outline20 ? { outline_20: draft.outline20 } : {}),
      last_saved_at: new Date().toISOString(),
    })
    .eq("id", storyId);
  if (error) {
    console.error("[quick] 재유도 입력 저장 실패 — 결제 시트를 열지 않는다:", error.message);
    return null;
  }
  return { storyId, portraitUrl };
}
