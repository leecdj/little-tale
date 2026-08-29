import test from "node:test";
import assert from "node:assert/strict";
import { clearPerStorySession } from "./newStorySession.ts";
import { ensureTtsSessionId, TTS_SESSION_ID_KEY, TTS_SESSION_OWNER_KEY } from "./ttsSessionId.ts";

/** 세션 스토리지 흉내 — 테스트마다 새로 깐다. */
function installStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  const s = {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
  (globalThis as unknown as { sessionStorage: unknown }).sessionStorage = s;
  return s;
}

const NAMES = { childName: "지은", heroName: "토토" };

/**
 * 🔴 [Q1 무음 회귀 2026-08-29] **이 테스트가 라이브 결함 그 자체다.**
 *
 * 인사 접두부는 아이가 이름을 입력한 직후(스텝1)에 굽는데, 그 뒤 「이야기 시작」에서
 * `clearPerStorySession`이 돈다. 종전엔 그 정리 목록에 `ttsSessionId`가 들어 있어서
 * **스텝1에서 구운 접두부가 통째로 고아**가 됐고, 재생은 새 네임스페이스에서 조회해
 * 캐시 미스 → 콜드 6~7초 → 대기 상한 초과 → **Q1이 다시 무음**이 됐다.
 *
 * 같은 결함 클래스가 ADR-0041에서도 터졌다(그때는 `currentStoryId`가 도중에 생겨서).
 * 두 번 같은 자리에서 터졌으므로 계약을 «누가 먼저 부르나»에서 **«값이 정한다»**로 바꿨다.
 */
test("[Q1 무음] 이름 확정 때 만든 네임스페이스가 «이야기 시작» 정리에서 살아남는다", () => {
  const s = installStorage();
  const atStep1 = ensureTtsSessionId(NAMES);           // 스텝1 — 접두부를 여기에 굽는다
  clearPerStorySession(s);                              // 「이야기 시작」 — 세션 정리
  const atPlayback = ensureTtsSessionId();              // StoryStudio 재생이 읽는 값
  assert.equal(
    atPlayback,
    atStep1,
    "네임스페이스가 갈렸다 — 스텝1에서 구운 접두부가 고아가 되고 Q1이 다시 콜드가 된다",
  );
});

test("[Q1 무음] 호출 순서와 무관하다 — 쌍이 같으면 언제 불러도 같은 값", () => {
  installStorage();
  const a = ensureTtsSessionId(NAMES);
  const b = ensureTtsSessionId();                       // 쌍을 모르는 호출부(시작 클릭·재생)
  const c = ensureTtsSessionId(NAMES);                  // 다시 스텝1(이름을 고쳐 되돌아온 경우)
  assert.equal(b, a);
  assert.equal(c, a, "같은 쌍인데 새로 만들었다 — 앞서 구운 것이 버려진다");
});

test("이름 쌍이 바뀌면 새 네임스페이스 — 이전 이야기의 버킷을 물려받지 않는다", () => {
  installStorage();
  const first = ensureTtsSessionId(NAMES);
  const second = ensureTtsSessionId({ childName: "서아", heroName: "토토" });
  assert.notEqual(second, first, "다른 아이인데 같은 버킷을 쓴다");
  const third = ensureTtsSessionId({ childName: "서아", heroName: "별이" });
  assert.notEqual(third, second, "주인공이 바뀌었는데 같은 버킷을 쓴다");
});

test("네임스페이스는 항상 무작위다 — 이름에서 유도하지 않는다(membership oracle 방지)", () => {
  installStorage();
  const a = ensureTtsSessionId(NAMES);
  installStorage(); // 다른 사용자의 세션
  const b = ensureTtsSessionId(NAMES);
  assert.notEqual(a, b, "같은 이름 쌍이 같은 버킷을 낳는다 — 남의 사용 여부를 무인증으로 알 수 있다");
  for (const v of [a, b]) assert.match(v, /^q1pre-[0-9a-f-]{36}$/);
});

test("소유자 키는 이름 쌍을 세션 밖으로 내보내지 않는다 — 갱신 판정 전용", () => {
  const s = installStorage();
  ensureTtsSessionId(NAMES);
  assert.equal(s.getItem(TTS_SESSION_OWNER_KEY), "지은|토토");
  assert.match(s.getItem(TTS_SESSION_ID_KEY) ?? "", /^q1pre-/, "네임스페이스 자체엔 이름이 없다");
});

test("프라이빗 모드(스토리지 throw)에서도 값을 돌려준다 — 워밍만 못 받고 동작은 정상", () => {
  (globalThis as unknown as { sessionStorage: unknown }).sessionStorage = {
    getItem() { throw new Error("SecurityError"); },
    setItem() { throw new Error("SecurityError"); },
    removeItem() { throw new Error("SecurityError"); },
  };
  assert.match(ensureTtsSessionId(NAMES), /^q1pre-/);
});
