/**
 * 「이 브라우저에 **진짜 계정** 세션이 저장돼 있나」를 **동기로** 본다 — 모르면 `null`.
 *
 * ## 왜 생겼나 (2026-10-16 편집장 발견)
 *
 * 랜딩 CTA 가 첫 페인트와 탭 복귀마다 두 얼굴을 오갔다:
 *   「우리 아이 영어 동화 만들기 / 미리보기 무료 · 카드 등록 없이」  ↔
 *   「첫 권 무료로 만들기 / 끝까지 다 열려요 · 카드 등록 없이」
 *
 * `useAuth` 는 `loading: true` 로 시작해 **비동기** `getSession()` 뒤에야 답한다. 그 사이
 * `mayHaveAccount` 는 「모른다 = 있을 수도 있다」라 `priceFace` 가 `pending` 이 되고,
 * CTA 는 중립 얼굴을 띄웠다가 **답이 오면 갈아 끼웠다.** 랜딩 방문의 대부분은 비로그인이라
 * **거의 모든 방문자가 그 전환을 봤다.**
 *
 * 🔴 고치는 방향은 「전환을 예쁘게」가 아니라 **「전환이 아예 없게」** 다.
 *    세션은 `localStorage` 에 있고(`client.ts`: `storage: localStorage, persistSession: true`)
 *    거기엔 `user.is_anonymous` 까지 들어 있다. 즉 **첫 페인트 전에 알 수 있는 것**을
 *    비동기로 기다리고 있었을 뿐이다.
 *
 * ## 계약 — 틀리면 «모른다»로 떨어진다
 *
 * 이건 **화면 힌트**이지 권한 판단이 아니다. 저장 형식이 바뀌거나 읽기가 막히면(사생활 모드 등)
 * `null` 을 돌려주고, 호출부는 **종전과 똑같이** 기다린다. 즉 최악이 지금이고 더 나빠지지 않는다.
 * 🔴 **자격(무료 한 권을 썼나)을 여기서 판단하지 않는다** — 그건 서버만 안다(`claim-free-book`).
 *    여기서 아는 것은 오직 「로그인한 계정이 있나 / 없나 / 모르겠나」 셋뿐이다.
 */

/**
 * 저장된 값 한 덩어리를 읽어 판정 — **순수 함수**(브라우저 없이 테스트한다).
 *
 * @returns `true` 진짜 계정 세션이 있다 · `false` 없다(익명이거나 아예 없다) · `null` 모른다
 */
export function accountHintFromRaw(raw: string | null | undefined): boolean | null {
  // 키가 없다 = 저장된 세션이 없다. supabase 가 쓰기 전이라도 **비로그인이 참**이다
  // (로그인한 적이 있으면 이 키가 남아 있다 — 그게 `persistSession` 의 뜻이다).
  if (raw == null || raw === '') return false;

  let text = raw;
  // supabase-js 는 버전에 따라 `base64-` 접두사로 감싼 값을 쓴다. 못 풀면 「모른다」.
  if (text.startsWith('base64-')) {
    try {
      text = atob(text.slice('base64-'.length));
    } catch {
      return null;
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;

  const user = (parsed as { user?: unknown }).user;
  if (typeof user !== 'object' || user === null) return null;

  const anon = (user as { is_anonymous?: unknown }).is_anonymous;
  // 🔴 `is_anonymous` 가 **boolean 으로 명시**될 때만 믿는다. 없으면 모양이 바뀐 것이고,
  //    그때 「진짜 계정이다」로 단정하면 비로그인에게 기다림을 떠넘긴다.
  if (typeof anon !== 'boolean') return null;
  return !anon;
}

/** `VITE_SUPABASE_URL` 에서 저장 키를 만든다 — supabase-js 기본값 `sb-<ref>-auth-token`. */
export function authStorageKey(supabaseUrl: string): string | null {
  try {
    const host = new URL(supabaseUrl).hostname;
    const ref = host.split('.')[0];
    return ref ? `sb-${ref}-auth-token` : null;
  } catch {
    return null;
  }
}

/** 브라우저에서 한 번 읽는다. 읽기가 막히면(사생활 모드·차단) 「모른다」. */
export function storedAccountHint(): boolean | null {
  try {
    const key = authStorageKey(String(import.meta.env?.VITE_SUPABASE_URL ?? ''));
    if (!key) return null;
    return accountHintFromRaw(localStorage.getItem(key));
  } catch {
    return null;
  }
}
