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
import { portalPoolSchedule, portalRiseSchedule } from "./portalIntro.ts";
import { PORTAL_POOL_MS, PORTAL_SPREAD_MS } from "./portalTiming.ts";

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
 * 종이 결 한 겹 — 하이패스(고정) + 로우패스(스윕) 직렬로 "종이 대역"만 남긴다.
 * `noise()`는 로우패스 하나뿐이라 저역 럼블이 남아 종이가 아니라 바람으로 들린다.
 */
function paperBurst(o: { atMs: number; durMs: number; gain: number; hp: number; lpFrom: number; lpTo: number }): void {
  const c = ensure();
  if (!c || !master || muted) return;
  try {
    const t0 = c.currentTime + o.atMs / 1000;
    const dur = o.durMs / 1000;
    const frames = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, frames, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < frames; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(o.hp, t0);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(o.lpFrom, t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(60, o.lpTo), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.gain, t0 + Math.min(0.014, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch {
    /* 무음 통과 */
  }
}

/**
 * 포털 뜸 — **종이 판**(편집장 확정 2026-08-04, 시안 ⑤ "종이가 접힌다").
 *
 * ## 무엇을 고치는가
 * 구 뜸은 98Hz·196Hz 저역 페달 2초였다. 화성적으로는 도미넌트가 깔려 있었지만 **태블릿·
 * 노트북 스피커가 그 대역을 못 낸다** — 실기기에서 앞 2초가 통째로 무음으로 들렸고,
 * 편집장이 "첫음과 두 번째 음 사이 공백"으로 지적한 자리가 정확히 여기다.
 * 이제 그 2초를 **종이 소리**가 채운다: 집어 들고 · 넘기고 · 접히고 · 펼쳐진다.
 *
 * ## 계약은 그대로
 * 길이 2초(PORTAL_POOL_MS)·조성 무관(노이즈)·뒤이어 오는 펜타 상행과 다운비트는 불변이다.
 * 저역 페달은 **한 겹만 남긴다** — 화성 뿌리가 사라지면 상행이 붕 뜬다. 다만 들리는 몸통은
 * 이제 종이 쪽이다.
 */
export function sfxPortalPaper(): void {
  // 화성 뿌리 — 들리진 않아도 상행이 올라설 바닥이다(구 페달의 절반 세기)
  tone({ from: 98, durMs: 2050, type: "sine", gain: 0.13 });
  tone({ from: 196, durMs: 2050, type: "triangle", gain: 0.06 });
  // ① 집어 든다 — 짧은 마찰 두 겹(결)
  paperBurst({ atMs: 40, durMs: 170, gain: 0.30, hp: 850, lpFrom: 5400, lpTo: 1500 });
  paperBurst({ atMs: 95, durMs: 80, gain: 0.13, hp: 1600, lpFrom: 6200, lpTo: 2600 });
  // ② 넘긴다 — 조금 길게, 대역을 낮춰 "두꺼운 장"
  paperBurst({ atMs: 620, durMs: 240, gain: 0.26, hp: 700, lpFrom: 4200, lpTo: 1100 });
  // ③ 접힌다 — 저역 "딱". 이게 없으면 종이가 아니라 바람이다
  paperBurst({ atMs: 1180, durMs: 70, gain: 0.22, hp: 90, lpFrom: 620, lpTo: 220 });
  tone({ from: 320, to: 180, durMs: 90, type: "triangle", gain: 0.16, delayMs: 1180 });
  // ④ 펼쳐진다 — 문이 열리는 순간까지 밝아지며 상행에 손을 넘긴다
  paperBurst({ atMs: 1560, durMs: 460, gain: 0.20, hp: 600, lpFrom: 1400, lpTo: 6000 });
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
 * 포털 열림 — 이야기→게임 문턱 의식(ADR-0016)의 **여는 괄호**.
 * 매 게임 **같은 소리**여야 한다 — 반복이 "이 소리 나오면 놀이다"라는 기대를 만든다.
 *
 * ⚠️ 효과음이 아니라 **게임 BGM의 전주 1마디**다(스펙 2026-07-25 §2.4).
 *    조성·템포가 `gameMusic`(C major·BPM 120)과 같고, 마지막 음이 끝나는 자리에
 *    게임곡 첫 마디 C 화음이 들어온다. 그래서 **도착 반짝이 없다** — 있으면
 *    다운비트와 겹쳐 두 소리가 서로를 먹는다.
 *    음표 스케줄은 `portalIntro.ts`가 원본이고 테스트가 지킨다.
 */
export function sfxPortalOpen(): void {
  sfxPortalPool();
  sfxPortalRise(PORTAL_SPREAD_MS, PORTAL_POOL_MS);
}

/**
 * 전주 ① 뜸 — G 페달. 포털이 시작되는 순간 예약한다.
 * 릴리즈 시각은 아이의 손에 달려 있어 이 시점엔 아직 모른다(§sfxPortalRise).
 */
export function sfxPortalPool(): void {
  for (const n of portalPoolSchedule()) tone(n);
}

/**
 * 전주 ②③ 릴리즈 + 상행 — 문이 **실제로 열리는 순간** 예약한다.
 * `spreadMs`가 상행 음 개수를 정한다(일찍 밀수록 더 높이 올라간다).
 * `delayMs`는 지금부터의 상대 시각이라 추가 오프셋 없이 그대로 흘려보낸다.
 */
export function sfxPortalRise(spreadMs: number, offsetMs = 0): void {
  for (const n of portalRiseSchedule(spreadMs)) tone({ ...n, delayMs: n.delayMs + offsetMs });
}

/**
 * 포털 닫힘 — 게임→이야기 복귀의 **닫는 괄호**(여는 괄호의 역방향).
 * 부드럽게 내려앉는 스윕. 복귀 직후 챗의 result 음성이 이어받는다.
 *
 * 🔊 **1.6배**(편집장 판정 2026-08-03). 여는 괄호(포털 열림)는 4초를 들여 크게 여는데
 * 닫는 괄호가 −35.8dB로 작아 의식이 한쪽만 들렸다. 음정·길이는 그대로.
 */
export function sfxPortalClose(): void {
  tone({ from: 1174, to: 392, durMs: 620, type: "sine", gain: 0.41 });
  tone({ from: 784, durMs: 110, type: "triangle", gain: 0.32, delayMs: 500 });
}
