/**
 * paperFlipSfx — 책장 넘김음 (WebAudio 프로시저럴 합성)
 *
 * ## 왜 에셋이 아니라 합성인가
 * 미리보기 구간은 지금까지 **완전 무음**이었다(감사 P0-1 ③ — 챗에서 넘어오는 순간 소리 절벽).
 * 그런데 `public/sfx/`에 종이 넘김 소리가 없다. 있는 큐(card-appear·fragment-embed·
 * scene-complete)는 전부 의미가 다르고, **의미가 어긋난 소리는 무음보다 나쁘다**
 * (아이가 "무슨 일이 일어났지?"로 읽는다).
 * 그래서 이 레포가 게임 SFX에서 이미 검증한 방식(`gameAudio.ts` — 오실레이터·노이즈 합성,
 * mp3 0개)을 그대로 쓴다.
 *
 * ## 왜 3겹인가 (2026-08-01 재설계 — 편집장 판정 "책 같지 않다")
 * 구버전은 **밴드패스 노이즈 한 겹**(Q=0.8, 0.18s)이었다. Q 0.8은 대역이 거의 안 좁혀져
 * 광대역 노이즈가 그대로 남고, 종이의 특징인 **결·착지**가 없어 "치익"으로 들렸다.
 * 실제 책장 넘김은 단일 잡음이 아니라 세 사건이 겹친 것이다:
 *   ① **마찰(rustle)** — 종이가 손가락·다음 장을 스치는 광대역 잡음. 밝은 쪽이 먼저 빠진다.
 *   ② **결(grain)** — 그 마찰이 한 겹이 아니라 여러 겹. 살짝 늦게 겹쳐야 "종이 여러 장"이 된다.
 *   ③ **착지(landing)** — 넘어간 장이 반대편에 닿는 **저역 툭**. 이게 없으면 종이가 아니라 바람이다.
 * 대역도 좁혔다: 밴드패스 1개 → **하이패스(고정) + 로우패스(스윕)** 직렬. 저역 럼블과
 * 초고역 히스를 각각 잘라 "종이 대역"만 남는다.
 * 매 호출 ±8% 랜덤 변주 — 같은 소리가 반복되면 기계로 들린다(20페이지를 넘기는 화면이다).
 *
 * ## 계약 (변경 없음)
 * - 챗 헤더의 음소거 스위치와 **같은 키**를 읽는다(`readSfxMuted`) — 부모가 끈 소리가
 *   미리보기에서 되살아나는 일이 없다(감사 P1 B-1이 게임에서 지적한 바로 그 사고).
 * - 사용자 제스처(탭·스와이프) 안에서만 호출된다 → iOS 오토플레이 정책 통과.
 * - 실패는 전부 **무음 통과**. 소리는 가산점이지 기능이 아니다.
 */
// 상대경로 + .ts 확장 — node --test(ESM)가 이 모듈을 테스트에서 import할 수 있게(레포 관례)
import { readSfxMuted } from "./sfxCore.ts";

/** 마스터 볼륨 — 챗 SFX(0.55)보다 낮게. 읽는 중 끼어드는 소리라 존재감만 준다. */
const MASTER_GAIN = 0.22;
/** 착지는 마찰보다 작게 — 크면 "탁" 하고 때리는 소리가 돼 책이 아니라 문이 된다. */
const LANDING_GAIN = 0.15;
/** 결(2번째 마찰)은 보조라 더 작게. */
const GRAIN_GAIN = 0.1;

/** 노이즈 버퍼 길이(초) — 세 레이어 중 가장 긴 것보다 길면 된다. */
const NOISE_S = 0.4;
/** 마찰 길이. 실제 종이 소리는 매우 짧다 — 길면 "쉬익" 하는 노이즈로 들린다. */
const RUSTLE_S = 0.16;
/** 결이 마찰보다 늦게 들어오는 간격 — 겹쳐야 "여러 겹"이 된다. */
const GRAIN_DELAY_S = 0.035;
const GRAIN_S = 0.075;
/** 착지 시점 — 마찰이 거의 끝날 때 닿는다. */
const LANDING_DELAY_S = 0.125;
const LANDING_S = 0.055;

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
  const len = Math.ceil(c.sampleRate * NOISE_S);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/** ±ratio 범위 랜덤 배율 — 같은 소리 반복을 깬다. */
function jitter(ratio: number): number {
  return 1 + (Math.random() * 2 - 1) * ratio;
}

/**
 * 노이즈 한 겹을 만들어 스케줄한다.
 * `hp`(하이패스)는 고정, `lpFrom→lpTo`(로우패스)는 스윕 — 이 조합이 "종이 대역"을 만든다.
 */
function burst(
  c: AudioContext,
  opts: { at: number; dur: number; peak: number; hp: number; lpFrom: number; lpTo: number },
): void {
  const src = c.createBufferSource();
  src.buffer = ensureNoise(c);

  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(opts.hp, opts.at);

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(opts.lpFrom, opts.at);
  lp.frequency.exponentialRampToValueAtTime(opts.lpTo, opts.at + opts.dur);

  // 빠른 어택 + 지수 감쇠 = 스치고 지나가는 종이. 선형 감쇠면 "뚝" 끊긴다.
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, opts.at);
  gain.gain.exponentialRampToValueAtTime(opts.peak, opts.at + Math.min(0.012, opts.dur * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.at + opts.dur);

  src.connect(hp);
  hp.connect(lp);
  lp.connect(gain);
  gain.connect(c.destination);
  src.start(opts.at);
  src.stop(opts.at + opts.dur);
}

/**
 * 책장 넘김음 1회. 넘김 방향에 따라 스윕 방향이 바뀐다 —
 * 앞으로 넘기면 밝은 쪽에서 시작해 닫히고, 뒤로 넘기면 어두운 쪽에서 열린다.
 */
export function playPaperFlip(direction: "next" | "prev" = "next"): void {
  if (readSfxMuted(localStorage)) return;
  const c = ensure();
  if (!c) return;
  try {
    const t0 = c.currentTime;
    const j = jitter(0.08);

    // ① 마찰 — 본체. next는 밝게 시작해 닫히고, prev는 어둡게 시작해 열린다.
    const [lpFrom, lpTo] = direction === "next" ? [5400 * j, 1500 * j] : [1600 * j, 5000 * j];
    burst(c, { at: t0, dur: RUSTLE_S * j, peak: MASTER_GAIN, hp: 850, lpFrom, lpTo });

    // ② 결 — 살짝 늦은 두 번째 마찰. 대역을 조금 위로 올려 첫 겹과 구분되게.
    burst(c, {
      at: t0 + GRAIN_DELAY_S * j,
      dur: GRAIN_S * j,
      peak: GRAIN_GAIN,
      hp: 1600,
      lpFrom: 6200 * j,
      lpTo: 2600 * j,
    });

    // ③ 착지 — 넘어간 장이 반대편에 닿는 저역 툭. 이게 "책"을 만든다.
    burst(c, {
      at: t0 + LANDING_DELAY_S * j,
      dur: LANDING_S,
      peak: LANDING_GAIN,
      hp: 90,
      lpFrom: 520 * j,
      lpTo: 220 * j,
    });
  } catch {
    /* 무음 통과 */
  }
}
