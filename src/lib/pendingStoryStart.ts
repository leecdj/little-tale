/**
 * pendingStoryStart.ts — "이 캐릭터·테마로 이야기를 시작하려던 중"을 **브라우저를 떠났다 와도**
 * 잃지 않게 보관한다. 순수(주입식 저장소) 구현.
 *
 * 왜 필요한가: 홈에서 채팅으로 넘어갈 때 선택값은 React Router의 `location.state`로만 전달된다
 * (`HomePage.tsx` `navigate('/story-studio/new', { state: {...} })`). 그건 **그 history 항목의
 * 메모리**라, 다른 사이트를 거쳐 돌아오면 사라진다 → `generateFirstQuestion`이
 * "캐릭터를 찾을 수 없습니다" 토스트를 띄우고 홈으로 튕긴다.
 *
 * 지금도 재현되는 버그이고(주소창에 `/story-studio/new` 직접 입력), **채팅 진입 로그인**을 붙이면
 * 100% 재현된다 — 로그인하러 갔다 오는 것이 바로 "다른 사이트를 거쳐 돌아오는" 동선이다.
 *
 * 설계 규율:
 * - **sessionStorage**(탭 스코프). localStorage면 어제 고르다 만 캐릭터가 오늘 새 이야기에 끼어든다.
 * - **만료 시간**을 함께 저장한다. 로그인하다 말고 30분 뒤 돌아오면 그건 "이어서"가 아니다.
 * - 읽기는 **검증 후 반환**. 저장 포맷이 바뀌거나 손상되면 조용히 옛 값을 쓰는 대신 null이다
 *   (엉뚱한 캐릭터로 이야기가 시작되는 것이 튕기는 것보다 나쁘다).
 */

export const PENDING_START_KEY = "pending_story_start";

/** 시작 의도의 유효 기간. 이 시간이 지나면 "이어서"가 아니라 새로 고르는 게 맞다. */
export const PENDING_START_TTL_MS = 15 * 60 * 1000;

export interface PendingStoryStart {
  character: unknown;
  theme: string;
  language: string;
  level: string;
  variationSeed: number;
}

interface StoredShape extends PendingStoryStart {
  savedAtMs: number;
}

type WritableStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** 시작 의도를 저장한다. 실패(프라이빗 모드 등)는 삼킨다 — 저장 실패로 이야기를 막지 않는다. */
export function savePendingStoryStart(
  input: PendingStoryStart,
  store: WritableStore | undefined | null,
  nowMs: number,
): void {
  try {
    const payload: StoredShape = { ...input, savedAtMs: nowMs };
    store?.setItem(PENDING_START_KEY, JSON.stringify(payload));
  } catch {
    /* 저장 못 해도 같은 탭에서 바로 넘어가는 정상 경로는 location.state로 동작한다 */
  }
}

/**
 * 저장된 시작 의도를 읽는다. 없거나·손상됐거나·만료면 `null`.
 *
 * ⚠️ `character`가 없으면 null이다 — 나머지만 남은 조각으로 이야기를 시작하면
 * "캐릭터 없음"이 더 뒤에서(첫 질문 생성 중에) 터진다.
 */
export function readPendingStoryStart(
  store: Pick<Storage, "getItem"> | undefined | null,
  nowMs: number,
  ttlMs: number = PENDING_START_TTL_MS,
): PendingStoryStart | null {
  let raw: string | null = null;
  try {
    raw = store?.getItem(PENDING_START_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: Partial<StoredShape>;
  try {
    parsed = JSON.parse(raw) as Partial<StoredShape>;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  if (typeof parsed.savedAtMs !== "number" || !Number.isFinite(parsed.savedAtMs)) return null;
  if (nowMs - parsed.savedAtMs > ttlMs) return null;
  if (nowMs < parsed.savedAtMs) return null; // 시계가 뒤로 간 경우 — 믿지 않는다
  if (parsed.character === undefined || parsed.character === null) return null;
  if (typeof parsed.theme !== "string" || !parsed.theme) return null;
  if (typeof parsed.language !== "string" || !parsed.language) return null;
  if (typeof parsed.level !== "string" || !parsed.level) return null;
  if (typeof parsed.variationSeed !== "number" || !Number.isInteger(parsed.variationSeed)) return null;

  return {
    character: parsed.character,
    theme: parsed.theme,
    language: parsed.language,
    level: parsed.level,
    variationSeed: parsed.variationSeed,
  };
}

/** 화면에 띄울 이름의 상한. 커스텀 입력이라 길이를 믿지 않는다. */
const HERO_NAME_MAX = 12;

/**
 * 저장된 시작 의도에서 **주인공 이름만** 꺼낸다. 없으면 `null`.
 *
 * 왜 있나: 챗 진입 게이트(ADR-0026)에 막혀 로그인 화면에 선 사람에게 그 이름을 불러
 * 주기 위해서다 — "별이가 기다리고 있어요". 벽이 아니라 이어짐으로 읽히게 하는 장치이고,
 * 제품이 이미 쓰는 문장이다(톡! 시작 화면과 동일).
 *
 * 🔴 **작가 이름(= 아이 이름)은 절대 꺼내지 않는다.** `character.authorName`이 같은
 * 객체 안에 있지만 그건 실명이라 화면·책·로그 어디로도 새면 안 된다(childName 누수가드와
 * 같은 계열). 여기서 꺼내는 것은 **지어낸 주인공 이름** 하나뿐이고, 이 함수가 그 경계다.
 *
 * fail-closed: 조금이라도 이상하면 `null`을 주고 호출부가 이름 없는 문구로 폴백한다 —
 * 이름을 잘못 부르는 것이 안 부르는 것보다 나쁘다.
 */
export function readPendingHeroName(
  store: Pick<Storage, "getItem"> | undefined | null,
  nowMs: number,
  ttlMs: number = PENDING_START_TTL_MS,
): string | null {
  const pending = readPendingStoryStart(store, nowMs, ttlMs);
  if (!pending) return null;
  const c = pending.character;
  if (!c || typeof c !== "object") return null;
  const name = (c as { name?: unknown }).name;
  if (typeof name !== "string") return null;
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > HERO_NAME_MAX) return null;
  return trimmed;
}

/** 소비했으면 지운다 — 남겨 두면 다음 이야기에 옛 선택이 끼어든다. */
export function clearPendingStoryStart(store: WritableStore | undefined | null): void {
  try {
    store?.removeItem(PENDING_START_KEY);
  } catch {
    /* noop */
  }
}
