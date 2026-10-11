import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import {
  __resetTurnAudioCacheForTest,
  isTurnAudioInFlight,
  peekTurnAudio,
  prewarmTurnAudio,
  requestTurnAudio,
} from "@/lib/turnAudioCache";

/**
 * 이 캐시가 존재하는 이유는 **이중 합성 방지** 하나다(ADR-0041). 선굽기가 굽는 중인데
 * 재생이 따로 요청하면 서버는 캐시 미스로 보고 같은 턴을 두 번 합성한다 —
 * 지갑은 이미지 생성과 공유라 그 낭비가 곧 그림 429다. 그래서 여기를 테스트한다.
 */
const STORY = "story-1";
const BUBBLES = ["안녕 지우!", "무엇을 할까?"];

function mockOk(url = "https://cdn/x.mp3", offsets: number[] | null = null) {
  return vi.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ audioUrl: url, offsets }),
    } as unknown as Response),
  );
}

beforeEach(() => {
  __resetTurnAudioCacheForTest();
  vi.stubEnv("VITE_SUPABASE_URL", "https://edge.test");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "anon-key");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("turnAudioCache", () => {
  test("같은 턴을 동시에 두 번 요청해도 합성은 **한 번** — 선굽기와 재생이 겹치는 그 순간", async () => {
    const fetchMock = mockOk();
    vi.stubGlobal("fetch", fetchMock);
    const [a, b] = await Promise.all([
      requestTurnAudio(STORY, BUBBLES),
      requestTurnAudio(STORY, BUBBLES),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  test("한 번 받아 두면 다시 요청해도 네트워크 0회", async () => {
    const fetchMock = mockOk();
    vi.stubGlobal("fetch", fetchMock);
    await requestTurnAudio(STORY, BUBBLES);
    await requestTurnAudio(STORY, BUBBLES);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(peekTurnAudio(STORY, BUBBLES)?.audioUrl).toBe("https://cdn/x.mp3");
  });

  test("선굽기가 데운 턴은 재생 시 캐시 히트 — 이게 콜드 7.3초를 없애는 지점", async () => {
    const fetchMock = mockOk("https://cdn/warm.mp3", [0, 4.88]);
    vi.stubGlobal("fetch", fetchMock);
    await prewarmTurnAudio(STORY, [BUBBLES]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const got = await requestTurnAudio(STORY, BUBBLES);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(got).toEqual({ audioUrl: "https://cdn/warm.mp3", offsets: [0, 4.88] });
  });

  test("굽는 중에는 in-flight로 보인다 — 대기 상한이 이 신호로 갈린다", async () => {
    let release: (v: unknown) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise((r) => { release = r; })));
    expect(isTurnAudioInFlight(STORY, BUBBLES)).toBe(false);
    const p = requestTurnAudio(STORY, BUBBLES);
    expect(isTurnAudioInFlight(STORY, BUBBLES)).toBe(true);
    release({ ok: true, json: () => Promise.resolve({ audioUrl: "https://cdn/y.mp3" }) });
    await p;
    expect(isTurnAudioInFlight(STORY, BUBBLES)).toBe(false);
  });

  test("스토리가 다르면 다른 항목 — 이름 든 턴은 스토리 스코프라 섞이면 안 된다", async () => {
    const fetchMock = mockOk();
    vi.stubGlobal("fetch", fetchMock);
    await requestTurnAudio("story-A", BUBBLES);
    await requestTurnAudio("story-B", BUBBLES);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("실패는 null이고 캐시에 남지 않는다 — 다음 기회에 다시 굽는다", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false, status: 500 } as unknown as Response)));
    expect(await requestTurnAudio(STORY, BUBBLES)).toBeNull();
    expect(peekTurnAudio(STORY, BUBBLES)).toBeNull();
  });

  test("선굽기는 순차로 부른다 — 동시 다발 합성은 제공사 403을 부른 이력이 있다", async () => {
    const order: string[] = [];
    vi.stubGlobal("fetch", vi.fn((_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { bubbles: string[] };
      order.push(`start:${body.bubbles[0]}`);
      return Promise.resolve({
        ok: true,
        json: () => { order.push(`done:${body.bubbles[0]}`); return Promise.resolve({ audioUrl: "u" }); },
      } as unknown as Response);
    }));
    await prewarmTurnAudio(STORY, [["가"], ["나"]]);
    expect(order).toEqual(["start:가", "done:가", "start:나", "done:나"]);
  });
});

describe("turnAudioCache 상한", () => {
  test("오래된 항목부터 버린다 — 상한 없는 캐시는 언젠가 문제를 만든다", async () => {
    vi.stubGlobal("fetch", mockOk());
    for (let i = 0; i < 45; i++) await requestTurnAudio(`s${i}`, ["가"]);
    // 가장 오래된 것은 밀려났고, 최근 것은 남아 있다
    expect(peekTurnAudio("s0", ["가"])).toBeNull();
    expect(peekTurnAudio("s44", ["가"])?.audioUrl).toBe("https://cdn/x.mp3");
  });

  /**
   * [챗 무음 2026-10-11] 주소만 받아 두면 재생 때 파일 받기가 2.5초 바닥을 넘어 소리를 버렸다.
   * 바이트까지 받아 blob 주소로 넘기면 재생은 네트워크 0회로 즉시 시작한다.
   */
  test("소리 파일을 미리 받아 blob 주소로 넘긴다 — 재생 때 네트워크 0회", async () => {
    const fetchMock = vi.fn((url: string) =>
      url.includes("/functions/v1/")
        ? Promise.resolve({ ok: true, json: () => Promise.resolve({ audioUrl: "https://cdn/b.mp3", offsets: [0, 1] }) } as unknown as Response)
        : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(["mp3"])) } as unknown as Response),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:local-1") }));
    const out = await requestTurnAudio(STORY, BUBBLES);
    expect(out?.audioUrl).toBe("blob:local-1");
    expect(out?.offsets).toEqual([0, 1]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("파일 받기가 실패하면 원격 주소 그대로 — 종전 동작으로 물러난다", async () => {
    const fetchMock = vi.fn((url: string) =>
      url.includes("/functions/v1/")
        ? Promise.resolve({ ok: true, json: () => Promise.resolve({ audioUrl: "https://cdn/c.mp3", offsets: null }) } as unknown as Response)
        : Promise.reject(new Error("network")),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:never") }));
    const out = await requestTurnAudio(STORY, BUBBLES);
    expect(out?.audioUrl).toBe("https://cdn/c.mp3");
  });
});

