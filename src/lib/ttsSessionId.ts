/**
 * ttsSessionId — 챗 음성의 **세션 네임스페이스** 한 곳.
 *
 * 이름이 든 문장은 전역 캐시에 올리지 않는다(보안 8단계 P0-4 — 공개 버킷 + 계산 가능한
 * 텍스트 해시라 «이름 OO인 아이가 이 서비스를 썼다»를 무인증으로 확인하는 membership
 * oracle이 된다). 그래서 스토리 스코프로 격리하는데, 그 스코프 값이 바로 이것이다.
 *
 * 🔴 **왜 별도 모듈인가 — 순서 의존을 없애기 위해서다.**
 *
 * 이 값은 세 곳에서 필요하다: 인사 접두부 선굽기(이름 확정 직후) · 나머지 선굽기(「이야기 시작」) ·
 * 재생(StoryStudio). 종전엔 «먼저 부른 쪽이 만들고 나머지가 물려받는다»였는데, 그 사이에
 * `clearPerStorySession`이 끼면서 **먼저 구운 것이 통째로 고아**가 됐다
 * (2026-08-29 라이브 결함: 스텝1에서 구운 접두부를 시작 클릭이 지워 Q1이 다시 무음).
 * 같은 결함 클래스가 ADR-0041에서도 터졌다 — 그때는 `currentStoryId`가 세션 도중에 생겨서였다.
 * 두 번 같은 자리에서 터졌으므로 **«누가 먼저 부르나»를 계약에서 지운다.**
 *
 * 새 계약: **값이 정한다.** 네임스페이스는 `(아이 이름, 주인공 이름)` 쌍에 매인다.
 *  · 쌍이 그대로면 언제 어디서 불러도 **같은 값** — 호출 순서·정리 시점과 무관하다
 *  · 쌍이 바뀌면 새 이야기이므로 새 값 — 이전 버킷을 물려받지 않는다
 *  · 쌍을 모르는 호출부(재생·「이야기 시작」)는 인자 없이 부르면 **있는 값을 그대로** 받는다
 *
 * **감수하는 것 (검수 지적 2026-08-29)**: 같은 탭에서 **같은 이름 쌍**으로 새 이야기를 두 번
 * 시작하면 버킷을 **재사용**한다 — 종전 정리 목록이 주던 «새 이야기는 무조건 새 버킷»이
 * 이 경로에선 안 선다. 의도된 감수다:
 *  · 텍스트가 같으므로 재사용이 곧 **캐시 히트** — 두 번째 이야기의 Q1이 더 빨라진다
 *  · 버킷 id는 여전히 무작위라 membership oracle과 무관하다
 *  · 스토리 삭제 회수는 챗 TTS 전량이 원래 불가다(ADR-0041 Consequences에서 정정됨) — 변화 없음
 * 즉 잃는 것은 «격리 수준»뿐이고, 그 격리가 막던 해악은 이 경로에 존재하지 않는다.
 *
 * ⚠️ 이름에서 **해시로 유도하지 않는다.** 그러면 같은 이름 쌍을 쓰는 다른 사용자가 같은
 *    버킷을 공유해 위 membership oracle이 그대로 되살아난다. 값은 항상 무작위 UUID이고,
 *    이름은 «갱신할 때인가»를 판정하는 데만 쓴다(세션 안에만 머문다).
 */

/** 프리페치와 StoryStudio가 **같은 TTS 캐시 네임스페이스**를 쓰도록 넘기는 세션 키. */
export const TTS_SESSION_ID_KEY = "ttsSessionId";
/** 위 값이 **어느 이름 쌍의 것인가** — 갱신 판정에만 쓴다(전송되지 않는다). */
export const TTS_SESSION_OWNER_KEY = "ttsSessionOwner";

const ownerOf = (names?: { childName?: string | null; heroName?: string | null }): string | null => {
  if (!names) return null;
  const c = (names.childName ?? "").trim();
  const h = (names.heroName ?? "").trim();
  return c || h ? `${c}|${h}` : null;
};

/**
 * 이 세션의 TTS 네임스페이스를 돌려준다.
 *
 * @param names 아이·주인공 이름. 주면 «이 쌍의 네임스페이스»를 보장한다(다르면 새로 만든다).
 *              생략하면 **있는 값을 그대로** 준다(없을 때만 새로 만든다).
 */
export function ensureTtsSessionId(
  names?: { childName?: string | null; heroName?: string | null },
): string {
  const owner = ownerOf(names);
  try {
    const existing = sessionStorage.getItem(TTS_SESSION_ID_KEY);
    if (existing) {
      // 쌍을 모르고 불렀거나(재생·시작 클릭) 같은 쌍이면 그대로 쓴다.
      if (owner === null || sessionStorage.getItem(TTS_SESSION_OWNER_KEY) === owner) return existing;
    }
  } catch { /* 프라이빗 모드 — 아래로 */ }
  const id = `q1pre-${crypto.randomUUID()}`;
  try {
    sessionStorage.setItem(TTS_SESSION_ID_KEY, id);
    if (owner !== null) sessionStorage.setItem(TTS_SESSION_OWNER_KEY, owner);
  } catch { /* 캐시 워밍만 못 받고 동작은 정상(각자 합성) */ }
  return id;
}
