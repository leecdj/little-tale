import { test, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { useAppendixAudio } from "./useAppendixAudio";

/**
 * 부록 오디오 훅의 **스코프 가드**를 mock 없이 직접 검사한다(reviewer 지적 2026-08-06).
 *
 * `ListenAndFind.test.tsx`는 이 훅을 통째로 대역으로 바꾸므로, "scoped 재생은 storyId 없이
 * 절대 네트워크를 타지 않는다"(P0-4 이중 방어의 둘째 줄)가 거기서는 한 번도 실행되지 않는다.
 * 여기서는 fetch를 세는 방식으로 그 방어선 자체를 잠근다.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let fetchMock: ReturnType<typeof vi.fn>;

const bodies = () =>
  fetchMock.mock.calls.map((c) => JSON.parse(String((c[1] as RequestInit).body)) as Record<string, unknown>);

beforeEach(() => {
  fetchMock = vi.fn(async () =>
    ({ ok: true, status: 200, json: async () => ({ audioUrl: "https://cdn.test/a.mp3" }) }) as unknown as Response);
  vi.stubGlobal("fetch", fetchMock);
  // jsdom엔 미디어 재생이 없다 — 재생 성공만 흉내낸다(useQuestionAudio.test와 같은 방식).
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("scoped 재생은 storyId 없이는 네트워크를 아예 안 탄다 — 이름 문장이 전역 캐시로 샐 경로 차단(P0-4)", async () => {
  const { result } = renderHook(() => useAppendixAudio(true));
  await act(async () => { await result.current.play("코코는 까르르 웃었지요.", { scoped: true }); });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("scoped 재생은 스토리 id와 childName을 함께 보낸다 — generate-tts가 이걸로 스코프를 고른다", async () => {
  const { result } = renderHook(() => useAppendixAudio(true, { storyId: "s1", childName: "지우" }));
  await act(async () => { await result.current.play("코코는 까르르 웃었지요.", { scoped: true }); });
  expect(bodies()).toEqual([
    expect.objectContaining({ storyId: "s1", childName: "지우", kind: "question", persona: "child", text: "코코는 까르르 웃었지요." }),
  ]);
});

test("일반 재생(낱말·뜻풀이)은 종전 그대로 전역 바디다 — childName이 실리면 전역 캐시가 무너진다", async () => {
  const { result } = renderHook(() => useAppendixAudio(true, { storyId: "s1", childName: "지우" }));
  await act(async () => { await result.current.play("찰방찰방"); });
  const [body] = bodies();
  expect(body.storyId).toBe("appendix");
  expect("childName" in body).toBe(false);
});
