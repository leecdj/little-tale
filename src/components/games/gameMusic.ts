/**
 * [게임 프로토타입] 게임 전용 BGM — WebAudio 프로시저럴 작곡
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * ## 왜 mp3가 아니라 합성인가
 * 챗 BGM 6종은 이미 있고 전부 CC0다(`public/bgm/`). 하지만 게임에는 mp3가 못 하는 게 필요하다:
 * **콤보가 오를수록 레이어가 쌓이는** 음악. 잘하고 있다는 걸 귀로 알려준다.
 * 에셋 0 · 라이선스 0 · 큐레이션 라운드 0 (지난번 BGM 1차는 전량 폐기로 한 바퀴 돌았다).
 *
 * ## 구성
 * BPM 120, C major, I-vi-IV-V (C-Am-F-G) — 아동곡에서 가장 흔한 밝은 진행.
 * 레이어 3겹이 콤보에 따라 켜진다:
 *   L0 베이스+코드 패드 (항상)  ·  L1 아르페지오 (콤보 2+)  ·  L2 멜로디 벨 (콤보 5+)
 *
 * ## 타이밍
 * setTimeout으로 음을 재생하면 지터가 생긴다 → **lookahead 스케줄러**로
 * AudioContext 시계에 미리 예약한다(WebAudio 표준 패턴).
 */

/**
 * 음악 마스터 볼륨.
 * 0.13 → 0.26 ("너무 작아") → 0.39 ("1.5배 더 크게") — 전부 사용자 청취 판정(2026-07-18).
 * ⚠️ 0.39는 SFX(gameAudio 0.32)를 넘는다. 사용자가 귀로 정한 값이라 그대로 따르되,
 *    동시 발음 합(베이스+패드3+아르페지오+멜로디 ≈ 1.37배)이 클리핑에 근접하므로
 *    아래 컴프레서로 천장을 잡는다. 컴프레서가 없으면 콤보 최고조에서 소리가 깨진다.
 * ⚠️ 상수는 여기 하나뿐이어야 한다. ensure()와 setGameMusicMuted() 양쪽이 이 값을 쓴다.
 */
const MASTER_GAIN = 0.39;

/**
 * 기본 템포. 진행도에 따라 BPM_MAX까지 올라간다 —
 * "지금은 좀 calm하다"는 판정(2026-07-19)에 대한 처방. 후반부 긴박감을 음악이 만든다.
 */
const BPM = 120;
const BPM_MAX = 156;
/** 현재 템포 배율 (1.0 ~ BPM_MAX/BPM). setMusicTempo로 조절 */
let tempoScale = 1;
const BEAT = 60 / BPM; // 0.5s
const BAR = BEAT * 4;
/** 현재 박 길이 — 템포가 오르면 짧아진다 */
const beatNow = () => BEAT / tempoScale;
/** 이만큼 앞의 음까지 미리 예약한다(초) */
const LOOKAHEAD_S = 0.25;
/** 스케줄러 호출 주기(ms) */
const TICK_MS = 60;

/** C major — I vi IV V. 각 마디의 [베이스, 3화음] */
const PROGRESSION: Array<{ bass: number; triad: number[] }> = [
  { bass: 130.81, triad: [261.63, 329.63, 392.0] }, // C : C-E-G
  { bass: 110.0, triad: [261.63, 329.63, 440.0] }, // Am: A-C-E
  { bass: 174.61, triad: [261.63, 349.23, 440.0] }, // F : F-A-C
  { bass: 196.0, triad: [293.66, 392.0, 493.88] }, // G : G-B-D
];

/** 멜로디 — C 장5음계. 마디마다 4음, null은 쉼 */
const MELODY: Array<Array<number | null>> = [
  [523.25, null, 659.25, 587.33],
  [440.0, null, 523.25, null],
  [392.0, 440.0, 523.25, null], // F코드 위 G = add9. 5음계를 지켜 어떤 코드에서도 불협이 없다
  [587.33, 523.25, 493.88, null],
];

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let timer: number | null = null;
let nextNoteTime = 0;
let step = 0; // 8분음표 단위 (마디당 8)
let intensity = 0; // 0~1, 콤보에서 온다
let muted = false;

/**
 * 다음 startGameMusic()이 맞춰야 할 **다운비트 시각**(performance.now 기준). 0이면 즉시 시작.
 *
 * ## 왜 모듈 상태인가
 * 포털(2000ms) 동안 게임 BGM이 울리면 포털 전주와 겹친다. 그렇다고 게임 9곳의
 * `startGameMusic()` 호출부를 고치면 공유 계약이 넓어지고 회귀 위험이 생긴다.
 * 대신 **부르는 쪽이 미리 예약**하고 startGameMusic이 조용히 소비한다.
 *
 * ⚠️ 예약은 GameStage의 effect에서 걸면 늦는다 — React는 자식 mount effect를
 *    부모보다 먼저 실행하므로 게임의 startGameMusic()이 이미 돈다.
 *    반드시 GameStage가 마운트되기 **전**(StoryStudio의 선택 핸들러)에 건다.
 *
 * ⚠️ 기간이 아니라 시각인 이유: 지연은 탭 순간에 걸리지만 소비는 lazy 게임 청크가
 *    **마운트될 때** 일어난다. 기간을 저장하면 청크 로딩이 늦은 만큼 다운비트가
 *    통째로 밀려, 포털 전주(…1990ms)가 끝난 뒤 정적이 생긴다. 시각으로 저장하면
 *    로딩이 늦어도 남은 시간만 기다린다.
 */
let pendingStartAtMs = 0;

/**
 * 다음 게임 BGM 다운비트를 지금부터 이만큼(ms) 뒤로 예약한다. 한 번 소비되면
 * 초기화되므로 예약 후 게임이 안 뜨더라도 다음 게임에 새지 않는다.
 */
export function armGameMusicDelay(ms: number): void {
  pendingStartAtMs = Number.isFinite(ms) && ms > 0 ? performance.now() + ms : 0;
}

/** 예약된 다운비트까지 남은 ms를 읽고 비운다. 이미 지났으면 0 */
function takeStartDelay(): number {
  if (pendingStartAtMs === 0) return 0;
  const remain = pendingStartAtMs - performance.now();
  pendingStartAtMs = 0;
  return remain > 0 ? remain : 0;
}

/**
 * 게임 BGM 첫 음까지의 오프셋(초).
 *
 * 지연이 걸렸으면 **그 값이 곧 다운비트 시각**이다 — 기존 0.08 리드를 더하면
 * 포털 전주(…1990ms)가 끝난 뒤 그만큼 정적이 생긴다(2026-07-25 계측: 90ms 구멍).
 * 지연 자체가 충분한 스케줄러 여유라 lookahead를 따로 둘 필요가 없다.
 * 지연이 없으면(기존 경로·reduced-motion) 원래 리드를 그대로 쓴다.
 *
 * ⚠️ 순수 함수로 뽑은 이유: 이 산술이 유일한 계약이고, AudioContext 없이
 *    테스트로 잠글 수 있어야 회귀(0.08 재추가)를 잡는다.
 */
export function startOffsetS(delayMs: number): number {
  const delayS = delayMs / 1000;
  return delayS > 0 ? delayS : 0.08;
}

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      // 방어적 하드닝 — 동작상 뮤트는 play()의 매 호출 muted 가드(:154)가 이미 보장한다.
      // 태생 gain까지 muted에 맞추는 건 미래의 직접 연결이 가드를 우회해도 소리가
      // 새지 않게 하는 이중 방어(현재 동작 불변).
      master.gain.value = muted ? 0 : MASTER_GAIN;
      // 리미터 — 여러 성부가 동시에 울릴 때 합이 1을 넘어 깨지는 것을 막는다
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      master.connect(limiter);
      limiter.connect(ctx.destination);
    }
    return ctx;
  } catch {
    return null;
  }
}

type Voice = { freq: number; at: number; dur: number; type: OscillatorType; gain: number; detune?: number };

function play({ freq, at, dur, type, gain, detune = 0 }: Voice): void {
  const c = ctx;
  if (!c || !master || muted) return;
  try {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    // 부드러운 어택·릴리즈 — 딱딱한 클릭음은 아이 귀에 거슬린다
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  } catch {
    /* 음악은 가산점 — 실패해도 게임은 간다 */
  }
}

/** 한 스텝(8분음표) 분량을 예약한다 */
function scheduleStep(at: number): void {
  const bar = Math.floor(step / 8) % PROGRESSION.length;
  const inBar = step % 8;
  const chord = PROGRESSION[bar];

  // ── L0: 베이스 — 마디 1박·3박
  if (inBar === 0 || inBar === 4) {
    play({ freq: chord.bass, at, dur: BEAT * 0.9, type: "triangle", gain: 0.5 });
  }
  // ── L0: 코드 패드 — 마디 첫 박에 길게
  if (inBar === 0) {
    for (const f of chord.triad) {
      play({ freq: f / 2, at, dur: BAR * 0.92, type: "sine", gain: 0.16 });
    }
  }

  // ── L1: 아르페지오 (콤보가 붙으면 켜진다)
  if (intensity >= 0.25) {
    const f = chord.triad[inBar % chord.triad.length];
    play({ freq: f, at, dur: BEAT * 0.42, type: "square", gain: 0.115 * Math.min(1, intensity * 1.6) });
  }

  // ── L2: 멜로디 벨 (콤보가 높을 때만)
  if (intensity >= 0.6 && inBar % 2 === 0) {
    const note = MELODY[bar][inBar / 2];
    if (note !== null) {
      play({ freq: note, at, dur: BEAT * 0.8, type: "triangle", gain: 0.22 });
      play({ freq: note * 2, at, dur: BEAT * 0.5, type: "sine", gain: 0.05, detune: 4 });
    }
  }
}

function scheduler(): void {
  const c = ctx;
  if (!c) return;
  while (nextNoteTime < c.currentTime + LOOKAHEAD_S) {
    scheduleStep(nextNoteTime);
    nextNoteTime += beatNow() / 2; // 8분음표
    step += 1;
  }
}

/** 게임 진입 시 호출 — 사용자 제스처 이후여야 autoplay 정책을 통과한다 */
export function startGameMusic(): void {
  const c = ensure();
  if (!c || timer !== null) return;
  if (c.state === "suspended") void c.resume().catch(() => {});
  step = 0;
  intensity = 0;
  tempoScale = 1;
  nextNoteTime = c.currentTime + startOffsetS(takeStartDelay());
  timer = window.setInterval(scheduler, TICK_MS);
}

export function stopGameMusic(): void {
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
}

/**
 * 콤보를 음악 강도로 반영한다.
 * 0 → 베이스만 / 0.25+ → 아르페지오 / 0.6+ → 멜로디.
 * 즉시 끊지 않고 서서히 내려 음악이 뚝 끊기지 않게 한다.
 */
/**
 * 진행도(0~1)를 템포로 반영한다. 후반으로 갈수록 빨라진다.
 * 이미 예약된 음은 그대로 울리고 다음 스텝부터 새 템포가 적용된다(끊김 없음).
 */
export function setMusicTempo(progress01: number): void {
  const f = Math.max(0, Math.min(1, progress01));
  tempoScale = 1 + f * (BPM_MAX / BPM - 1);
}

export function setMusicIntensity(next: number): void {
  const clamped = Math.max(0, Math.min(1, next));
  intensity = clamped > intensity ? clamped : intensity * 0.9 + clamped * 0.1;
}

export function setGameMusicMuted(next: boolean): void {
  muted = next;
  if (master) master.gain.value = next ? 0 : MASTER_GAIN;
}

/** 테스트용 — 스케줄 로직이 순수하게 검증되도록 노출 */
export const __music = { BPM, BPM_MAX, BEAT, BAR, PROGRESSION, MELODY, MASTER_GAIN, beatNow, setMusicTempo, takeStartDelay, startOffsetS, masterGainValue: () => master?.gain.value ?? null };
