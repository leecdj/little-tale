/**
 * 효과음 전용 축복 풀 — **낭독 풀과 격리**되어 있는가 (jsdom).
 *
 * 왜 이 테스트가 필요한가 (2026-08-05):
 * `useSfx`는 `new Audio()`로 mp3를 틀고 있었고, 그 파일은 "탭 시점 재생이라 언락 불필요"를
 * 전제로 삼았다. 그런데 `fragment-embed`(조각 착지)·`scene-complete`는 탭이 아니라
 * **탭 +1.8초 뒤 애니메이션 콜백**에서 운다 — 제스처 밖 `new Audio()`는 iOS가 거부한다.
 * 그래서 축복 엘리먼트로 옮겼는데, **낭독 풀을 같이 쓰면 정반대 사고**가 난다:
 * `acquireBlessedAudio`는 대여할 때 그 엘리먼트를 `pause()`하므로, 효과음 한 번이
 * 재생 중인 버블 낭독을 끊는다. 두 풀의 격리가 이 변경의 안전 조건이다.
 *
 * `.tsx`인 이유 = jsdom이 필요하다(node --test엔 `Audio`가 없어 풀 자체가 안 생긴다).
 */
import { test, expect, beforeEach } from "vitest";
import {
  acquireBlessedAudio,
  acquireBlessedSfx,
  unlockAudioOnGesture,
  resetAudioUnlockForTest,
} from "@/lib/audioUnlock";

beforeEach(() => {
  resetAudioUnlockForTest();
  // jsdom은 play/pause를 구현하지 않는다 — 축복(무음 재생→pause)만 통과시키면 된다.
  HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
    return Promise.resolve();
  };
  HTMLMediaElement.prototype.pause = function pause() {};
});

test("언락 전에는 null — 호출부가 new Audio() 폴백으로 떨어져 종전 동작이 유지된다", () => {
  expect(acquireBlessedSfx()).toBeNull();
});

test("언락 후에는 축복 엘리먼트를 돌려주고, 라운드로빈으로 순환한다", () => {
  unlockAudioOnGesture();
  const a = acquireBlessedSfx();
  const b = acquireBlessedSfx();
  const c = acquireBlessedSfx();
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  expect(a).not.toBe(b); // 겹칠 수 있는 두 큐(등장음 + 조각 착지)가 서로를 안 끊는다
  expect(c).toBe(a); // 풀 크기 2 순환
});

test("🔴 효과음 풀은 낭독 풀과 **한 개도 겹치지 않는다** — 효과음이 목소리를 끊으면 안 된다", () => {
  unlockAudioOnGesture();
  // 낭독 풀 전량(POOL_SIZE=4)을 한 바퀴 대여
  const narration = new Set([
    acquireBlessedAudio(),
    acquireBlessedAudio(),
    acquireBlessedAudio(),
    acquireBlessedAudio(),
  ]);
  expect(narration.size).toBe(4);
  const sfx = [acquireBlessedSfx(), acquireBlessedSfx()];
  for (const el of sfx) {
    expect(el).not.toBeNull();
    expect(narration.has(el as HTMLAudioElement)).toBe(false);
  }
});

test("🔴 재생 중인 낭독 엘리먼트는 효과음 대여로 pause되지 않는다 (회귀 가드)", () => {
  unlockAudioOnGesture();
  const voice = acquireBlessedAudio();
  let paused = 0;
  voice.pause = () => { paused += 1; };
  acquireBlessedSfx();
  acquireBlessedSfx();
  acquireBlessedSfx(); // 순환 한 바퀴 이상
  expect(paused).toBe(0);
});
