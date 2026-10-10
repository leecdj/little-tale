/**
 * [게임화 1단계] SFX 재생 훅 — 스펙 §3.2
 * 실패는 전부 무음 통과.
 *
 * 🔴 [2026-08-05] 이 파일의 원래 전제("탭 시점 재생이라 별도 언락 불필요")는 **틀렸다.**
 * 이 훅의 큐 중 둘은 탭이 아니라 **제스처 밖**에서 운다:
 *   - `fragment-embed` — 탭 +1.8초, MomentReward 애니메이션 완료 콜백/안전망 타이머
 *     (`StoryStudio.landPiece`). 미리보기 그림 확정(`finishPreviewCard`)도 같은 큐다.
 *   - `scene-complete` — 같은 경로의 5번째 조각.
 * 제스처 밖에서 만든 `new Audio()`의 play()는 iOS가 거부한다 — `audioUnlock.ts`가
 * 축복 엘리먼트 풀을 만든 이유가 정확히 이것이다. 증상은 "조각을 모았는데 소리가 안 난다".
 * ⇒ **효과음 전용 축복 풀**(`acquireBlessedSfx`)에서 빌려 쓴다. 낭독 풀과 분리돼 있어
 *    효과음이 재생 중인 버블 낭독을 끊지 않는다(대여 = pause라 섞으면 목소리가 잘린다).
 *    언락 전이면 null → 종전대로 `new Audio()` 폴백(동작 회귀 0).
 */
import { useCallback, useState } from "react";
import { acquireBlessedSfx } from "@/lib/audioUnlock";
import {
  pickSfxSrc,
  playbackRateForCue,
  vibrateForCue,
  volumeForCue,
  readSfxMuted,
  writeSfxMuted,
  type SfxCue,
} from "@/lib/sfxCore";

/**
 * `startUnmuted` — 만드는 화면(챗·바로 만들기)은 **들어올 때마다 소리 켬**에서 시작한다(편집장 2026-10-11
 * «디폴트로 항상 노래가 켜 있게»). 예전에 한 번 끈 기록이 폰에 남아 다음 책에서도 무음이던 것을 막는다.
 * 그 화면 안에서 끄면 종전처럼 같은 키에 저장돼 이어지는 책 화면도 꺼진 채다.
 */
export function useSfx({ startUnmuted = false }: { startUnmuted?: boolean } = {}) {
  const [muted, setMuted] = useState(() => {
    if (startUnmuted) {
      writeSfxMuted(localStorage, false);
      return false;
    }
    return readSfxMuted(localStorage);
  });

  const play = useCallback((cue: SfxCue) => {
    vibrateForCue(cue, navigator); // 햅틱은 음소거와 독립 (무음 환경에서도 타격감)
    if (readSfxMuted(localStorage)) return;
    try {
      const audio = acquireBlessedSfx() ?? new Audio();
      audio.src = pickSfxSrc(cue);
      // 큐별 볼륨 — 정책은 sfxCore.SFX_VOLUME이 원본(등장음만 낮다, 편집장 판정 2026-08-03)
      audio.volume = volumeForCue(cue);
      // card-select 피치 변주 재개(사용자 확정 2026-07-14) — 샘플은 단일 유지, 정책은 sfxCore.playbackRateForCue.
      audio.playbackRate = playbackRateForCue(cue);
      void audio.play().catch(() => {});
    } catch {
      /* 소리는 가산점 — 실패해도 시각 리액션만으로 경험 성립 */
    }
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((m) => {
      writeSfxMuted(localStorage, !m);
      return !m;
    });
  }, []);

  return { play, muted, toggleMuted };
}
