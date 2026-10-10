/**
 * 아이 사진(선택) — 주인공 카드에서 고른 사진을 **초상 생성 한 번**까지만 들고 간다(2026-10-10).
 *
 * 왜 sessionStorage인가: 「아이와 함께」는 로그인 왕복(같은 탭 리다이렉트)을 거쳐 챗으로 가고, 1분 모드는 /quick으로
 * 페이지를 옮긴다 — 메모리 변수는 그 사이에 사라진다. 탭을 닫으면 지워지고, **초상을 한 번 만들면(성공·실패 모두) 즉시 지운다.**
 * DB·로컬 저장소·서버 어디에도 원본을 남기지 않는다(동의 창 약속 «따로 저장하지 않아요»).
 */
export const CHILD_PHOTO_KEY = "lt_child_photo_v1";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const ss = (): Store | null => {
  try { return typeof sessionStorage !== "undefined" ? sessionStorage : null; } catch { return null; }
};

export function saveChildPhoto(dataUrl: string | undefined, store: Store | null = ss()): void {
  if (!store) return;
  try {
    if (dataUrl) store.setItem(CHILD_PHOTO_KEY, dataUrl);
    else store.removeItem(CHILD_PHOTO_KEY);
  } catch { /* 저장 실패 = 사진 없이 캐릭터만으로 만든다 */ }
}

export function readChildPhoto(store: Store | null = ss()): string | null {
  try {
    const v = store?.getItem(CHILD_PHOTO_KEY) ?? null;
    return v && v.startsWith("data:image/") ? v : null;
  } catch { return null; }
}

export function clearChildPhoto(store: Store | null = ss()): void {
  try { store?.removeItem(CHILD_PHOTO_KEY); } catch { /* noop */ }
}

/** 사진으로 그린 주인공은 3D 화풍 하나다 — 쪽 그림 화풍도 같은 슬롯(0 = 3D CGI)으로 맞춘다. */
export const CHILD_PHOTO_STYLE_IDX = 0;
