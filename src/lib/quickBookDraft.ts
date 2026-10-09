/**
 * quickBookDraft — 부모 1분 모드(A)의 «아직 DB에 없는 책»을 로그인 왕복 너머로 들고 가는 세션 기록.
 *
 * [2026-10-09 편집장 «로그인은 결제할 때(②)»] A는 로그인 없이 책을 만들고 무료 5장을 보여 준다(초안).
 * 결제를 누르면 로그인 → 돌아와서 이 기록으로 DB 책을 만들고(`createInProgressStory`) 결제 시트를 연다.
 * sessionStorage는 같은 탭의 OAuth 왕복을 넘어 살아남는다(챗의 `pendingStoryStart`와 같은 근거).
 *
 * 🔴 여기엔 dataURL 초상을 넣지 않는다 — 용량이 커서 핸드오프(`storyCreationData`)를 밀어낸다.
 *    초상은 핸드오프의 `visualAnchorBible.visualAnchor.selectedImageUrl`에서 읽는다.
 */
import type { Json } from "@/integrations/supabase/types";

export const QUICK_DRAFT_KEY = "quick_book_draft_v1";
/** 결제를 누른 채 로그인하러 갔다 — 돌아오면 결제 시트를 이어서 연다. */
export const QUICK_RESUME_PAY_PARAM = "quickPay";

export interface QuickBookDraft {
  savedAt: number;
  title: string;
  theme: string;
  language: string;
  variationSeed: number;
  /** 아이가 만든 주인공(Character) 그대로. */
  character: Record<string, unknown>;
  answers: Json;
  factPack: Json | null;
  outline20: Json | null;
  /** 초상 dataURL을 뺀 비블(DB에는 업로드한 https 주소로 넣는다). */
  storyBible: Json | null;
  artStyleIndex: number;
  characterUuid: string;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function saveQuickDraft(store: Store | undefined | null, d: QuickBookDraft): boolean {
  try {
    store?.setItem(QUICK_DRAFT_KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

/** 24시간이 지난 초안은 버린다 — 다른 날 같은 탭에서 엉뚱한 책이 DB에 생기지 않게. */
export function readQuickDraft(store: Pick<Storage, "getItem"> | undefined | null, nowMs: number): QuickBookDraft | null {
  try {
    const raw = store?.getItem(QUICK_DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as QuickBookDraft;
    if (!d || typeof d.savedAt !== "number" || nowMs - d.savedAt > 24 * 60 * 60 * 1000) return null;
    if (typeof d.theme !== "string" || typeof d.title !== "string" || !d.character) return null;
    return d;
  } catch {
    return null;
  }
}

export function clearQuickDraft(store: Pick<Storage, "removeItem"> | undefined | null): void {
  try { store?.removeItem(QUICK_DRAFT_KEY); } catch { /* noop */ }
}
