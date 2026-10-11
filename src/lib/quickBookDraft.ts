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
/**
 * [2026-10-10 편집장 실기 «1분으로 만든 책인데 나중에 갑자기 부모 확인(곱셈)이 뜨며 15분처럼 바뀌었다»]
 * «부모가 만든 1분 책» 표시. 화면 메모리에만 두면 결제창 취소·로그인 복귀로 화면이 새로 열릴 때 사라졌다.
 * 새 이야기를 시작하면 `clearPerStorySession`이 지운다.
 */
export const QUICK_PARENT_BOOK_KEY = "quick_parent_book_v1";
/** 값 = «draft»(아직 DB 없음) 또는 그 책의 DB id. 🔴 id를 담는 이유(검수 지적): «1»만 두면 같은 탭에서 책장의 다른 책을
 *  연 뒤 결제 취소로 돌아올 때 그 책도 어른 확인을 건너뛰었다. */
export function markQuickParentBook(store: Pick<Storage, "setItem"> | undefined | null, storyId: string = "draft"): void {
  try { store?.setItem(QUICK_PARENT_BOOK_KEY, storyId); } catch { /* 못 남기면 결제 때 어른 확인이 한 번 더 뜰 뿐 */ }
}
/** 지금 화면의 책이 이 탭에서 부모가 만든 1분 책인가. 주소에 책 id가 있으면 그 id와 정확히 같아야 한다. */
export function isQuickParentBook(
  store: Pick<Storage, "getItem"> | undefined | null,
  routeStoryId: string | undefined,
): boolean {
  try {
    const v = store?.getItem(QUICK_PARENT_BOOK_KEY);
    if (!v) return false;
    if (routeStoryId) return v === routeStoryId;
    return v === "draft" || v === store?.getItem("dbStoryId");
  } catch { return false; }
}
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
  /** [2026-10-11] 15분 챗 초안의 대화 기록(초상 dataURL 뺀 것) — 책장 «이어하기»·조각 무대용. 1분 책은 없다. */
  messages?: Json;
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
