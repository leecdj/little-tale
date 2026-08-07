import { test, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { useQuestionAudio } from "./useQuestionAudio";

/**
 * 힌트 카드 라벨 낭독의 **지연**을 만드는 기계를 직접 검사한다.
 *
 * 종전 동작: 탭 → generate-tts 왕복 → (라벨은 씨딩 대상이 아니라) 실합성 → mp3 다운로드 → 재생.
 * 아이가 스피커를 누르고 나서 그 전부를 기다렸다("음성 읽는거 너무 늦음", 2026-08-04 편집장).
 *
 * 고침의 계약은 하나다: **카드가 뜰 때 미리 받아두고, 탭은 네트워크를 0회 탄다.**
 * 이 계약이 깨져도 소리는 여전히 나므로 UI에는 아무 증상이 없다 — 초시계로만 보인다.
 * 그래서 "탭 시점의 추가 요청 수"를 세는 방식으로 잠근다.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const EDGE = "generate-tts";
const urlFor = (text: string) => `https://cdn.test/${encodeURIComponent(text)}.mp3`;

let fetchMock: ReturnType<typeof vi.fn>;
/** 훅이 `new Audio()`로 만드는 엘리먼트는 DOM에 없다 — play() 스파이의 this로 붙잡는다. */
let playedEl: HTMLAudioElement | null = null;

const edgeCallTexts = () =>
  fetchMock.mock.calls
    .filter((c) => String(c[0]).includes(EDGE))
    .map((c) => JSON.parse(String((c[1] as RequestInit).body)).text as string);

beforeEach(() => {
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    if (String(input).includes(EDGE)) {
      const text = JSON.parse(String(init?.body)).text as string;
      return { ok: true, status: 200, json: async () => ({ audioUrl: urlFor(text) }) } as unknown as Response;
    }
    return { ok: true, status: 200 } as unknown as Response; // mp3 바이트 워밍
  });
  vi.stubGlobal("fetch", fetchMock);
  // jsdom엔 미디어 재생이 없다 — play()는 "not implemented"로 던진다. 재생 성공만 흉내낸다.
  playedEl = null;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLAudioElement) {
    playedEl = this;
    return Promise.resolve();
  });
  // pause도 jsdom 미구현 — 던지진 않지만 콘솔을 시끄럽게 한다(정리·stop 경로에서 매번).
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const setup = () =>
  renderHook(() => useQuestionAudio({ storyId: "s1", enabled: true, childName: undefined }));

test("[지연] 프리페치 후의 탭은 네트워크를 0회 탄다 — 지연 고침의 본체", async () => {
  const { result } = setup();
  await act(async () => { await result.current.prefetch(["몰래 따라가 볼까"]); });
  expect(edgeCallTexts()).toEqual(["몰래 따라가 볼까"]);

  const before = fetchMock.mock.calls.length;
  await act(async () => { await result.current.playQuestion("몰래 따라가 볼까", false); });
  expect(fetchMock.mock.calls.length).toBe(before); // 합성도, mp3 다운로드도 없다
});

test("[지연] 프리페치가 없으면 탭이 그제서야 합성을 부른다 (회귀 시 이 모양으로 돌아온다)", async () => {
  const { result } = setup();
  await act(async () => { await result.current.playQuestion("큰 소리로 불러 볼까", false); });
  expect(edgeCallTexts()).toEqual(["큰 소리로 불러 볼까"]);
});

test("[버스트 방지] 라벨 2개는 순차로 — 동시 발사는 Typecast 403 인시던트의 재현", async () => {
  const { result } = setup();
  const order: string[] = [];
  fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
    if (String(input).includes(EDGE)) {
      const text = JSON.parse(String(init?.body)).text as string;
      order.push(`start:${text}`);
      await new Promise((r) => setTimeout(r, 5));
      order.push(`end:${text}`);
      return { ok: true, status: 200, json: async () => ({ audioUrl: urlFor(text) }) } as unknown as Response;
    }
    return { ok: true, status: 200 } as unknown as Response;
  });

  await act(async () => { await result.current.prefetch(["가자", "기다려"]); });
  // 두 번째 시작이 첫 번째 종료보다 뒤 = 겹치지 않았다
  expect(order.indexOf("start:기다려")).toBeGreaterThan(order.indexOf("end:가자"));
});

test("[지연] 같은 라벨을 두 번 데우지 않는다", async () => {
  const { result } = setup();
  await act(async () => { await result.current.prefetch(["가자"]); });
  await act(async () => { await result.current.prefetch(["가자"]); });
  expect(edgeCallTexts()).toEqual(["가자"]);
});

test("[덕킹] isPlaying이 재생 시작/종료를 따라간다 — BGM 덕킹의 유일한 신호", async () => {
  const { result } = setup();
  expect(result.current.isPlaying).toBe(false);

  await act(async () => { await result.current.playQuestion("가자", false); });
  expect(result.current.isPlaying).toBe(true);

  // 재생 종료 — 여기서 false로 안 돌아오면 **음악이 계속 작은 채로 남는다**
  expect(playedEl).not.toBeNull();
  act(() => { (playedEl as HTMLAudioElement & { onended: () => void }).onended(); });
  expect(result.current.isPlaying).toBe(false);
});

test("[덕킹] stop()은 즉시 낭독 중 상태를 푼다 (읽어주기 OFF·화면 이탈)", async () => {
  const { result } = setup();
  await act(async () => { await result.current.playQuestion("가자", false); });
  expect(result.current.isPlaying).toBe(true);
  act(() => { result.current.stop(); });
  expect(result.current.isPlaying).toBe(false);
});

// ── [오퍼 동기화 2026-08-07] busy 수명 + waitForIdle — 그림 공개를 낭독 끝에 맞추는 신호 ──
// 이 신호가 새면 두 방향으로 깨진다: 일찍 풀리면 카피가 문장 중간에 잘리고(공개가 앞지름),
// 안 풀리면 그림 공개가 상한(6s)까지 유령 대기한다. 둘 다 화면만 봐서는 원인이 안 보인다.

test("[오퍼 동기화] waitForIdle: 합성 대기 중에도 기다리고, 낭독이 끝나야 풀린다", async () => {
  const { result } = setup();
  let release!: (v?: unknown) => void;
  fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
    if (String(input).includes(EDGE)) {
      await new Promise((r) => { release = r; }); // 합성을 손으로 풀 때까지 붙잡는다
      const text = JSON.parse(String(init?.body)).text as string;
      return { ok: true, status: 200, json: async () => ({ audioUrl: urlFor(text) }) } as unknown as Response;
    }
    return { ok: true, status: 200 } as unknown as Response;
  });

  let playPromise!: Promise<void>;
  act(() => { playPromise = result.current.playQuestion("편지로 보낼게", false); });
  let idle = false;
  const wait = result.current.waitForIdle(60_000).then(() => { idle = true; });
  await act(async () => { await Promise.resolve(); });
  expect(idle).toBe(false); // 합성 중 — isPlaying은 아직 false지만 수명은 살아 있다(이게 busy의 존재 이유)

  await act(async () => { release(); await playPromise; });
  expect(idle).toBe(false); // 재생 중 — 여전히 대기

  act(() => { (playedEl as HTMLAudioElement & { onended: () => void }).onended(); });
  await wait;
  expect(idle).toBe(true);
});

test("[오퍼 동기화] 낭독이 없거나 이미 끝났으면 waitForIdle은 즉시 통과 — 읽어주기 OFF 아이를 안 붙잡는다", async () => {
  const { result } = setup();
  await result.current.waitForIdle(60_000); // 낭독 자체가 없음 — 즉시 (여기서 멈추면 테스트가 타임아웃)

  await act(async () => { await result.current.playQuestion("가자", false); });
  act(() => { (playedEl as HTMLAudioElement & { onended: () => void }).onended(); });
  await result.current.waitForIdle(60_000); // 끝난 뒤 — 즉시
});

test("[오퍼 동기화] stop()은 대기자를 즉시 푼다 — 다음 턴·화면 이탈이 공개를 볼모로 잡지 않는다", async () => {
  const { result } = setup();
  await act(async () => { await result.current.playQuestion("가자", false); });
  let idle = false;
  const wait = result.current.waitForIdle(60_000).then(() => { idle = true; });
  await act(async () => { await Promise.resolve(); });
  expect(idle).toBe(false);

  act(() => { result.current.stop(); });
  await wait;
  expect(idle).toBe(true);
});

test("[오퍼 동기화] 지나간 낭독의 늦은 종료가 새 낭독의 수명을 끄지 않는다 (stale-seq 소유권)", async () => {
  const { result } = setup();
  await act(async () => { await result.current.playQuestion("가자", false); });
  // 새 낭독이 onended를 갈아끼우기 전에 옛 핸들러(seq=1 클로저)를 붙잡아 둔다
  const oldEnded = (playedEl as HTMLAudioElement).onended;
  await act(async () => { await result.current.playQuestion("기다려", false); });

  let idle = false;
  const wait = result.current.waitForIdle(60_000).then(() => { idle = true; });
  act(() => { oldEnded?.call(playedEl as HTMLAudioElement, new Event("ended")); });
  await act(async () => { await Promise.resolve(); });
  expect(idle).toBe(false); // 옛 seq의 종료 — 새 낭독의 busy는 그대로여야 한다

  act(() => { (playedEl as HTMLAudioElement & { onended: () => void }).onended(); });
  await wait;
  expect(idle).toBe(true);
});
