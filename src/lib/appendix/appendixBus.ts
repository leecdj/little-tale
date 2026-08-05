/**
 * 부록 활동 ↔ 무대를 잇는 **작은 외부 스토어**.
 *
 * ⚠️ 왜 React 상태(`useState` in `PreviewStory`)가 아닌가 — **실측으로 배웠다**(2026-08-04):
 *   상위 상태가 바뀌면 `buildAppendixLeaves`가 새 배열을 만들고, 그게 `HTMLFlipBook`의
 *   자식 교체로 이어져 **react-pageflip이 DOM을 뒤엎는다**. 리프는 남아 있는데 그 안의
 *   요소가 `width:0`으로 죽었다(스피커 버튼이 사라짐).
 *   같은 뿌리의 사고가 이 레포에 이미 둘 있다 — 회전 크래시(2026-07-18)·배경 소실(2026-08-04).
 *
 * 외부 스토어를 쓰면 **구독한 컴포넌트만** 리렌더된다. 플립북 자식 배열은 그대로다.
 *
 * 상태는 세션 한정이고 영속하지 않는다(스펙 비목표 — 재방문 시 초기화).
 */
import { useSyncExternalStore } from "react";

type State = {
  activeWordId: string | null;
  solvedWordIds: string[];
  solvedSlots: number[];
  /**
   * 부록 목소리가 **지금 나고 있는가** — 읽는 화면 BGM이 이걸 보고 물러선다.
   *
   * 왜 여기 사는가: 부록 오디오는 리프 안쪽 컴포넌트(`useAppendixAudio`)가 울리는데
   * BGM은 `PreviewStory`가 쥐고 있다. 사이에 props를 놓으면 상위 상태가 바뀌고,
   * 그러면 플립북 자식 배열이 교체돼 리프가 죽는다(이 파일 머리말의 사고). 버스가 유일한 길이다.
   *
   * 종전엔 `ducked: readAloudPlaying`뿐이라 **낱말 소리와 배경음악이 그대로 겹쳤다**
   * (사용자 보고 2026-08-05 "부록 소리도 나오고 노래도 같이 겹쳐진다").
   */
  voicePlaying: boolean;
};

let state: State = { activeWordId: null, solvedWordIds: [], solvedSlots: [], voicePlaying: false };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 지금 찾는 낱말 — 무대는 그 자리를 비운다. */
export function setActiveWord(id: string | null): void {
  if (state.activeWordId === id) return;
  state = { ...state, activeWordId: id };
  emit();
}

/** 맞힌 낱말 — 무대에 색이 찬다. 같은 낱말을 다시 맞혀도 한 번만 센다. */
export function markWordSolved(id: string): void {
  if (state.solvedWordIds.includes(id)) return;
  state = { ...state, solvedWordIds: [...state.solvedWordIds, id] };
  emit();
}

/** 슬롯을 끝까지 풀었다 — 무대가 한 단계 자라고 지도가 나타난다. */
export function markSlotSolved(slot: number): void {
  if (state.solvedSlots.includes(slot)) return;
  state = { ...state, solvedSlots: [...state.solvedSlots, slot] };
  emit();
}

/**
 * 부록 목소리 재생 상태 — BGM 더킹의 유일한 신호(위 `voicePlaying` 주석).
 *
 * ⚠️ 소리를 내는 훅 인스턴스가 여럿이라 **카운터**로 센다. 불리언이면 두 목소리가 겹쳤을 때
 *    먼저 끝난 쪽이 false로 덮어써서 아직 말하는 중인데 BGM이 올라온다.
 */
let voiceCount = 0;
export function setAppendixVoicePlaying(playing: boolean): void {
  voiceCount = Math.max(0, voiceCount + (playing ? 1 : -1));
  const next = voiceCount > 0;
  if (state.voicePlaying === next) return;
  state = { ...state, voicePlaying: next };
  emit();
}

/** 새 책·새 부록에 들어갈 때 — 이전 책의 진행이 남아 있으면 무대가 거짓말을 한다. */
export function resetAppendixProgress(): void {
  if (state.activeWordId === null && state.solvedWordIds.length === 0 && state.solvedSlots.length === 0) return;
  // 목소리 상태는 재생 중인 엘리먼트가 진실이라 여기서 건드리지 않는다(카운터가 스스로 0으로 내려온다).
  state = { ...state, activeWordId: null, solvedWordIds: [], solvedSlots: [] };
  emit();
}

export function getAppendixProgress(): State {
  return state;
}

/** 구독 훅 — 이걸 쓰는 컴포넌트만 리렌더된다(플립북 자식 배열 불변). */
export function useAppendixProgress(): State {
  return useSyncExternalStore(subscribe, getAppendixProgress, getAppendixProgress);
}
