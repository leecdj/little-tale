/**
 * paperFlipSfx — 책장 넘김음 (WebAudio 프로시저럴 합성)
 *
 * ## 왜 에셋이 아니라 합성인가
 * 미리보기 구간은 지금까지 **완전 무음**이었다(감사 P0-1 ③ — 챗에서 넘어오는 순간 소리 절벽).
 * 그런데 `public/sfx/`에 종이 넘김 소리가 없다. 있는 큐(card-appear·fragment-embed·
 * scene-complete)는 전부 의미가 다르고, **의미가 어긋난 소리는 무음보다 나쁘다**
 * (아이가 "무슨 일이 일어났지?"로 읽는다).
 * 그래서 이 레포가 게임 SFX에서 이미 검증한 방식(`gameAudio.ts` — 오실레이터·노이즈 합성,
 * mp3 0개)을 그대로 쓴다. 종이 넘김은 물리적으로 **짧은 광대역 노이즈의 감쇠**라
 * 합성이 오히려 정확하다.
 *
 * ## 계약
 * - 챗 헤더의 음소거 스위치와 **같은 키**를 읽는다(`readSfxMuted`) — 부모가 끈 소리가
 *   미리보기에서 되살아나는 일이 없다(감사 P1 B-1이 게임에서 지적한 바로 그 사고).
 * - 사용자 제스처(탭·스와이프) 안에서만 호출된다 → iOS 오토플레이 정책 통과.
 * - 실패는 전부 **무음 통과**. 소리는 가산점이지 기능이 아니다.
 */
// 상대경로 + .ts 확장 — node --test(ESM)가 이 모듈을 테스트에서 import할 수 있게(레포 관례)
import { readSfxMuted } from "./sfxCore.ts";

/** 마스터 볼륨 — 챗 SFX(0.55)보다 낮게. 읽는 중 끼어드는 소리라 존재감만 준다. */
const MASTER_GAIN = 0.22;
/** 넘김음 길이(초). 실제 종이 소리는 매우 짧다 — 길면 "쉬익" 하는 노이즈로 들린다. */
const DURATION_S = 0.18;

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** 화이트 노이즈 1회 생성 후 재사용 — 넘김마다 새로 만들면 GC 압력만 는다. */
function ensureNoise(c: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
  const len = Math.ceil(c.sampleRate * DURATION_S);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/**
 * 책장 넘김음 1회. 넘김 방향에 따라 필터 스윕 방향이 바뀐다 —
 * 앞으로 넘기면 밝아지고(열림), 뒤로 넘기면 어두워진다(닫힘).
 */
export function playPaperFlip(direction: "next" | "prev" = "next"): void {
  if (readSfxMuted(localStorage)) return;
  const c = ensure();
  if (!c) return;
  try {
    const src = c.createBufferSource();
    src.buffer = ensureNoise(c);

    // 밴드패스로 "종이" 대역만 남긴다 — 광대역 그대로면 백색소음(치익)이 된다.
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.8;
    const t0 = c.currentTime;
    const [from, to] = direction === "next" ? [900, 2600] : [2600, 900];
    band.frequency.setValueAtTime(from, t0);
    band.frequency.exponentialRampToValueAtTime(to, t0 + DURATION_S);

    // 빠른 어택 + 지수 감쇠 = 스치고 지나가는 종이. 선형 감쇠면 "뚝" 끊긴다.
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(MASTER_GAIN, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + DURATION_S);

    src.connect(band);
    band.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
    src.stop(t0 + DURATION_S);
  } catch {
    /* 무음 통과 */
  }
}
