/**
 * freePageImageCache — 무료 쪽 그림을 화면이 다시 열려도 쓰게 들고 있는 세션 보관함.
 *
 * [2026-10-10 편집장 실기 «이용권을 쓰고 나니 앞서 그린 3장이 바뀌었다 — 완전히 새로 그린다, 그림 낭비»]
 * 원인: 세션 책 사본(`generatedStorybook`)은 글만 담는다(그림 dataURL은 커서 빠진다). 그래서 카카오 왕복·결제창 복귀·새로고침으로
 * 책 화면이 다시 열리면 무료 쪽이 «그림 없음»으로 읽혀 **새로 그렸다**(다른 그림 · 이미지 비용 두 번 · 그동안 그림 없는 표지).
 * 해법: 무료 쪽 그림을 768px JPEG로 줄여(장당 ~150KB) 이 키에 둔다. 다시 열릴 때 **같은 책 · 같은 쪽 그림 설명**이면 그대로 꽂는다.
 * 🔴 열쇠는 제목 + 쪽마다의 그림 설명(imagePrompt)이다(검수 지적) — 제목만이면 같은 탭의 같은 제목 다른 책에 옛 그림이 들어갔다.
 * 장당 400KB를 넘으면(줄이기 실패) 넣지 않는다. 용량을 넘기면 조용히 포기한다(종전처럼 다시 그릴 뿐).
 */
export const FREE_PAGE_IMAGES_KEY = "free_page_images_v1";
const MAX_ENTRY_CHARS = 400_000;

type Store = Pick<Storage, "getItem" | "setItem">;
type Entry = { p: string; u: string };
type Saved = { title: string; images: Record<string, Entry> };

/** 그림 설명의 짧은 지문(djb2) — 설명 전체를 담지 않는다. */
export function promptKey(prompt: string | undefined): string {
  let h = 5381;
  const s = prompt ?? "";
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${s.length}:${(h >>> 0).toString(36)}`;
}

function read(store: Store | null | undefined): Saved | null {
  try {
    const raw = store?.getItem(FREE_PAGE_IMAGES_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Saved;
    return v && typeof v.title === "string" && v.images && typeof v.images === "object" ? v : null;
  } catch { return null; }
}

/** 이 책(제목)의 쪽 그림을 넣는다. 다른 책이 들어 있으면 갈아 끼운다. */
export function saveFreePageImage(
  store: Store | null | undefined, title: string, page: number, imagePrompt: string | undefined, url: string,
): void {
  if (!title || !url || url.length > MAX_ENTRY_CHARS) return;
  const cur = read(store);
  const next: Saved = cur && cur.title === title ? cur : { title, images: {} };
  const entry: Entry = { p: promptKey(imagePrompt), u: url };
  const prev = next.images[String(page)];
  if (prev && prev.p === entry.p && prev.u === entry.u) return;
  next.images[String(page)] = entry;
  try { store?.setItem(FREE_PAGE_IMAGES_KEY, JSON.stringify(next)); } catch { /* 용량 초과 — 포기(다시 그릴 뿐) */ }
}

/** 이 책의 보관된 쪽 그림 — 제목과 그 쪽 그림 설명이 둘 다 같을 때만. */
export function loadFreePageImages(
  store: Store | null | undefined, title: string, pages: ReadonlyArray<{ number: number; imagePrompt?: string }>,
): Map<number, string> {
  const cur = read(store);
  const out = new Map<number, string>();
  if (!cur || !title || cur.title !== title) return out;
  for (const pg of pages) {
    const e = cur.images[String(pg.number)];
    if (!e || typeof e.u !== "string" || e.p !== promptKey(pg.imagePrompt)) continue;
    if (e.u.startsWith("data:image/") || e.u.startsWith("https://")) out.set(pg.number, e.u);
  }
  return out;
}
