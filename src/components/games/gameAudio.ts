/**
 * [게임 프로토타입] 프로시저럴 사운드 — WebAudio 신디사이저
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md §3.3
 *
 * mp3 에셋 0개. 오실레이터로 즉석 합성한다.
 * 이유: 게임 SFX는 5큐 × 변주가 필요한데 에셋을 기다리면 "소리 없이 판정"하게 된다.
 *   4-8세에게 무음 게임은 미완성으로 느껴진다(Sago Mini 설계 원칙: 모든 인터랙션이 소리로 반응).
 * 기존 `sfxCore.ts`(mp3 레지스트리)는 챗 전용 — 게임은 합성이라 별도 모듈로 둔다.
 *
 * 브라우저 autoplay 정책: AudioContext는 사용자 제스처 이후에만 resume된다.
 * 게임 진입 자체가 탭이므로 unlock()을 그 시점에 부른다. 실패는 전부 무음 통과(소리는 가산점).
 */

// .ts 확장 명시 — node --test(ESM)가 이 모듈을 테스트에서 import할 수 있게 (엔진들과 동일 패턴)

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

/** 마스터 볼륨 상수 — ensure()와 setGameAudioMuted() 양쪽이 이 값을 쓴다(gameMusic과 동일 규칙). */
const MASTER_GAIN = 0.32;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      // 방어적 하드닝 — 동작상 뮤트는 tone()/noise()의 매 호출 muted 가드(:76,:100)가 이미
      // 보장한다. 여기서 태생 gain까지 muted에 맞추는 건, master에 직접 연결하는 미래
      // 코드가 그 가드를 우회해도 소리가 새지 않게 하는 이중 방어(현재 동작 불변).
      master.gain.value = muted ? 0 : MASTER_GAIN;
      master.connect(ctx.destination);
    }
    return ctx;
  } catch {
    return null;
  }
}

/** 사용자 제스처 시점에 호출 — autoplay 정책상 여기서만 resume이 먹는다 */
export function unlockGameAudio(): void {
  const c = ensure();
  if (c && c.state === "suspended") void c.resume().catch(() => {});
}

export function setGameAudioMuted(next: boolean): void {
  muted = next;
  if (master) master.gain.value = next ? 0 : MASTER_GAIN;
}

export function isGameAudioMuted(): boolean {
  return muted;
}

/** 테스트용 — ensure()가 muted를 존중하는지 검증할 수 있게 마스터 gain을 노출 */
export const __audio = { MASTER_GAIN, masterGainValue: () => master?.gain.value ?? null };

/**
 * [GAM-P1-004] 게임 햅틱 — 손에 붙는 감각의 마지막 채널.
 *
 * ## 왜 이제야
 * 게임 감사(2026-08-02)에서 **8개 게임 전부 햅틱 0건**이 나왔다. 태블릿·폰이 주 디바이스인데
 * 촉감이 통째로 비어 있었다. `sfxCore.ts:54`에 `vibrateForCue`가 이미 있지만 그건 **챗 큐 어휘**
 * (card-select·fragment-embed…)라 게임에 그대로 못 쓴다 — 게임은 합성 사운드로 별도 모듈이다.
 *
 * ## 두 가지 규율
 * 1. **성공 비트에만.** 입력마다 울리지 않는다 — slide는 5초에 47번 미는데 그때마다 떨면
 *    손맛이 아니라 소음이고 배터리다. 그래서 `sfxStar`에 옵트아웃 인자를 뒀다.
 * 2. **음소거면 함께 끈다.** 잠자리 시간대(BGM·낭독 자산이 그 톤이다)에 "소리 껐는데 책상이
 *    드르륵"은 음소거를 누른 이유를 배신한다.
 *
 * 미지원(iOS Safari는 Vibration API가 없다)·권한 차단은 전부 무해 통과 — 햅틱은 가산점이다.
 */
function haptic(pattern: number | number[]): void {
  if (muted) return;
  if (typeof navigator === "undefined") return;
  // ⚠️ Chrome은 **사용자 제스처 전** vibrate를 거부하면서 콘솔 경고를 남긴다(throw가 아니라
  //    로그라 try/catch로 안 잡힌다 — 실캡처에서 경고 2건으로 드러났다, 2026-08-02).
  //    실제 흐름에선 카드 탭이 제스처라 문제없지만, 자동화·프리렌더 경로에서 콘솔이 더러워진다.
  //    `userActivation` 미지원 브라우저에선 그냥 진행한다(막으면 그 브라우저는 영영 안 떤다).
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* 권한 차단 등 — 햅틱은 가산점 */
  }
}

type ToneOpts = {
  /** 시작 주파수(Hz) */
  from: number;
  /** 끝 주파수(Hz). 생략하면 from 유지 */
  to?: number;
  durMs: number;
  type?: OscillatorType;
  /** 0~1 */
  gain?: number;
  delayMs?: number;
};

function tone({ from, to, durMs, type = "sine", gain = 0.6, delayMs = 0 }: ToneOpts): void {
  const c = ensure();
  if (!c || !master || muted) return;
  try {
    const t0 = c.currentTime + delayMs / 1000;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + durMs / 1000);
    // 어린이용 — 어택은 짧게, 릴리즈는 부드럽게(딱딱한 클릭음 회피)
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + durMs / 1000 + 0.02);
  } catch {
    /* 소리는 가산점 — 실패해도 게임은 간다 */
  }
}

/** 짧은 노이즈 버스트 — 착지·충돌의 '툭' */
function noise(durMs: number, gain = 0.35, lowpassHz = 1200): void {
  const c = ensure();
  if (!c || !master || muted) return;
  try {
    const frames = Math.floor((c.sampleRate * durMs) / 1000);
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      // 뒤로 갈수록 감쇠 — 자연스러운 임팩트
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = lowpassHz;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start();
  } catch {
    /* 무음 통과 */
  }
}

/**
 * 활강 바람 — **속도가 나는 소리**. 미끄럼틀 전용.
 *
 * 게임필 문헌의 공통 처방 중 하나가 "속도에 따라 볼륨이 오르는 소리"다. 화면만으로는 속도가
 * 절반만 전달된다 — 귀가 나머지를 채운다. 짧은 효과음이 아니라 **연속 루프**라 별도 핸들을
 * 돌려주고, 화면을 떠날 때 반드시 끈다(앰비언트와 같은 규율: 정지가 본체다).
 *
 * 밴드패스를 속도에 따라 올린다 — 볼륨만 키우면 "커진 잡음"이고, 대역이 올라가야 "빨라진 바람"이다.
 */
export function startSlideWind(): { set: (v01: number) => void; stop: () => void } {
  const noop = { set: () => {}, stop: () => {} };
  const c = ensure();
  if (!c || !master) return noop;
  try {
    const secs = 2;
    const frames = Math.floor(c.sampleRate * secs);
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.7;
    bp.frequency.value = 420;
    const g = c.createGain();
    g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start();
    let stopped = false;
    return {
      set: (v01) => {
        if (stopped || muted) return;
        const v = Math.max(0, Math.min(1, v01));
        try {
          const t = c.currentTime;
          // 상한 0.22 — 낭독·음악 위에 얹히므로 존재감만. 무입력(v=0)이면 완전 무음.
          g.gain.setTargetAtTime(v * v * 0.22, t, 0.12);
          bp.frequency.setTargetAtTime(420 + v * 1500, t, 0.16);
        } catch { /* 무음 통과 */ }
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        try { g.gain.setTargetAtTime(0, c.currentTime, 0.08); src.stop(c.currentTime + 0.4); } catch { /* no-op */ }
      },
    };
  } catch {
    return noop;
  }
}

/** 점프 — 위로 솟는 스윕 */
export function sfxJump(): void {
  tone({ from: 320, to: 720, durMs: 170, type: "triangle", gain: 0.5 });
}

/** 착지 — 낮은 툭 + 짧은 노이즈 */
export function sfxLand(): void {
  tone({ from: 180, to: 110, durMs: 110, type: "sine", gain: 0.42 });
  noise(90, 0.22, 900);
}

/**
 * 별 획득 — 밝은 3음 상승 아르페지오.
 * @param withHaptic 성공 비트면 true(기본). **입력마다 부르는 곳은 false로 꺼야 한다** —
 *   slide는 밀 때마다(5초에 47회) 이걸 부르므로 링 명중일 때만 켠다.
 */
export function sfxStar(pitch = 1, withHaptic = true): void {
  if (withHaptic) haptic(12);
  // pitch>1이면 콤보가 쌓일수록 높은 소리 — "쌓인다"는 느낌(기본 1 = 기존 동작).
  tone({ from: 880 * pitch, durMs: 90, type: "triangle", gain: 0.4 });
  tone({ from: 1174 * pitch, durMs: 90, type: "triangle", gain: 0.38, delayMs: 70 });
  tone({ from: 1568 * pitch, durMs: 150, type: "triangle", gain: 0.36, delayMs: 140 });
}

/** 충돌 — 하강 톤. 벌이 아니라 "앗!"에 가깝게 짧고 부드럽게 */
export function sfxHit(): void {
  tone({ from: 420, to: 170, durMs: 220, type: "sawtooth", gain: 0.28 });
  noise(140, 0.18, 700);
}

/** 폭탄 — 낮게 떨어지는 톤. 벌주는 소리가 아니라 "앗!"에 가깝게 짧고 부드럽게 */
export function sfxBomb(): void {
  tone({ from: 300, to: 90, durMs: 300, type: "sawtooth", gain: 0.3 });
  noise(200, 0.22, 520);
}

/** 클리어 — 5음 팡파레 */
export function sfxClear(): void {
  haptic([24, 60, 36]); // 완주는 한 틱이 아니라 짧은 패턴 — "해냈다"의 촉감
  const notes = [523, 659, 784, 1047, 1319];
  notes.forEach((f, i) => tone({ from: f, durMs: i === notes.length - 1 ? 420 : 130, type: "triangle", gain: 0.42, delayMs: i * 105 }));
}

/**
 * 판정 비트 "톡" — 리듬 게임에서 빛이 다음 돌에 **앉는 순간** 울리는 메트로놈.
 * 리듬 게임인데 판정 박자가 안 들렸다(배경 음악 120BPM ≠ 판정 800ms — 서로 다른 박자,
 * 2026-07-24): 아이가 눈으로만 타이밍을 잡아야 했다. 착지 시각은 렌더·판정이 공유하는
 * `nextBeatAt`과 같은 식에서 발화한다 — 들리는 것 = 눌러야 하는 순간(신호=판정 원칙).
 * 낮고 짧고 조용하게 — 안내지 알람이 아니다.
 *
 * 🔊 **2배**(편집장 판정 2026-08-03). 실측 −35.8dB로 게임 SFX 최저였는데, 이건 장식이 아니라
 * **눌러야 할 순간을 알려주는 신호**다. 게임 음악(gameMusic 마스터 0.39)이 SFX 마스터(0.32)보다
 * 크게 깔리는 화면이라 원래 값으로는 박자가 음악에 묻혔다. 여전히 "안내지 알람이 아닌" 크기.
 */
export function sfxBeatTick(): void {
  tone({ from: 940, to: 640, durMs: 70, type: "sine", gain: 0.4 });
}

/**
 * 게임 닫힘 — 게임→이야기 복귀의 짧은 신호. 부드럽게 내려앉는 스윕. 복귀 직후 챗의 result 음성이 이어받는다.
 * 여는 소리는 없다(ADR-0042) — 열림은 중앙 아이리스 450ms이고, 도착의 소리는 게임 BGM 첫 마디 그 자체다.
 * 🔊 1.6배(편집장 판정 2026-08-03)는 유지 — 값은 청음으로 정해졌고 짝이 사라졌다고 되돌릴 근거가 없다.
 */
export function sfxGameClose(): void {
  tone({ from: 1174, to: 392, durMs: 620, type: "sine", gain: 0.41 });
  tone({ from: 784, durMs: 110, type: "triangle", gain: 0.32, delayMs: 500 });
}
