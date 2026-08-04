/**
 * castPortraits.ts — **조연 초상을 책에 남긴다** (순수 로직).
 *
 * ## 왜 (ADR-0034 1단)
 *
 * 조연(helper·helpee) 초상은 클라가 만들어 **ref에 들고만 있다**(`helperPortrait.ts`).
 * 스토리 row에 남지 않으므로 그 세션이 끝나면 사라진다. 결과:
 *
 * - **오늘 있는 결함**: 책장에서 다시 열어 빠진 그림을 채울 때(self-heal) 조연 참조가
 *   없어 **참조 없이** 그린다 → 같은 책 안에서 조연 얼굴이 바뀔 수 있다(절대룰 #8).
 * - **다음 단계의 전제**: 서버가 결제한 책을 끝까지 그리려면 조연 참조가 DB에 있어야 한다.
 *   없으면 서버는 그 페이지를 아예 건너뛰어야 한다(fail-closed).
 *
 * ## 어디에 저장하나 — `story_bible.cast`
 *
 * 새 컬럼을 만들지 않는다. 그림 프롬프트 조립부(`_shared/prompts/image.ts`)는 storyBible을
 * **필드명으로만** 읽으므로(`visualAnchor`·`characterName`·`traits`·`ability`·
 * `consistencyRules`) 키를 하나 더해도 프롬프트가 오염되지 않는다 — 확인하고 고른 자리다.
 *
 * ## 규칙
 * - **https URL만 남긴다.** data URL은 저장하지 않는다(row 비대 + 서버가 다시 못 읽는다).
 *   초상 생성기는 이미 스토리지에 업로드하고 실패 시에만 dataURL로 폴백하므로, 그 폴백
 *   케이스만 저장에서 빠진다(그 세션 안에서는 여전히 쓰인다).
 * - 같은 `ref`는 **덮어쓴다** — 한 책에 helper는 하나다.
 * - 기존 bible의 다른 키는 절대 건드리지 않는다.
 */

export type CastRef = 'helper' | 'helpee';

export interface CastPortraitEntry {
  ref: CastRef;
  name: string;
  imageUrl: string;
  /** Vision이 뽑은 외형 — 프롬프트에 anchor로 실린다. 형태는 소비부(generate-images) 소관. */
  appearance?: unknown;
}

type Bible = Record<string, unknown> | null | undefined;

function isHttps(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith('https://');
}

function sane(entry: CastPortraitEntry | null | undefined): CastPortraitEntry | null {
  if (!entry) return null;
  if (entry.ref !== 'helper' && entry.ref !== 'helpee') return null;
  const name = typeof entry.name === 'string' ? entry.name.trim() : '';
  if (!name) return null;
  if (!isHttps(entry.imageUrl)) return null; // data URL·빈 값은 저장 대상 아님
  return {
    ref: entry.ref,
    name,
    imageUrl: entry.imageUrl,
    ...(entry.appearance != null ? { appearance: entry.appearance } : {}),
  };
}

/** 저장된 조연 목록. 형태가 깨져 있으면 빈 배열(읽기는 절대 던지지 않는다). */
export function readCastPortraits(bible: Bible): CastPortraitEntry[] {
  const raw = (bible as { cast?: unknown } | null | undefined)?.cast;
  if (!Array.isArray(raw)) return [];
  return raw.map((e) => sane(e as CastPortraitEntry)).filter((e): e is CastPortraitEntry => e !== null);
}

/** 특정 역할의 저장된 초상. 없으면 null. */
export function readCastPortrait(bible: Bible, ref: CastRef): CastPortraitEntry | null {
  return readCastPortraits(bible).find((e) => e.ref === ref) ?? null;
}

/**
 * 조연 하나를 bible에 합친다. **저장할 값이 아니면 `null`을 반환**한다 —
 * 호출부는 null이면 DB 쓰기를 건너뛴다(의미 없는 write로 story_bible을 흔들지 않는다).
 */
export function mergeCastPortrait(bible: Bible, entry: CastPortraitEntry): Record<string, unknown> | null {
  const clean = sane(entry);
  if (!clean) return null;
  const existing = readCastPortraits(bible);
  const same = existing.find((e) => e.ref === clean.ref);
  // 이미 같은 값이면 쓰지 않는다(재진입마다 같은 update가 나가는 것 방지).
  if (same && same.imageUrl === clean.imageUrl && same.name === clean.name) return null;
  const next = [...existing.filter((e) => e.ref !== clean.ref), clean];
  return { ...(bible ?? {}), cast: next };
}
