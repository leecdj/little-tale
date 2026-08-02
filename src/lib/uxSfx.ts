/**
 * uxSfx — 확정 사운드 팔레트 10곳의 WebAudio 합성 (편집장 청취 확정 2026-08-03).
 *
 * ## 무엇
 * `docs/DESIGN.md` §12가 확정한 팔레트의 실행부. 편집장이 30안을 **직접 듣고** 고른
 * 10개이고, 그 청취 원형이 `scripts/sound_board.html`이다 — **여기 레시피는 그 원형의
 * 이식이다.** 파라미터를 임의로 "개선"하면 편집장이 고른 소리가 아니게 된다(원형 파일과
 * 대조 가능하도록 각 함수에 보드의 후보 식별자를 적어 둔다).
 *
 * ## 왜 mp3가 아니라 합성인가
 * DESIGN §12가 구현 방식을 스프린 결정으로 남겼다. 합성을 택한 근거 셋:
 *   ① 자산 0개 — 원가 구조상 변동비를 늘리지 않고, 번들·CDN 왕복도 없다.
 *   ② 원형 그대로 — 보드에서 들은 것이 곧 제품 소리다(mp3면 "비슷하게 만든 것"이 된다).
 *   ③ 선례 — 이 리포는 이미 `gameAudio.ts`(게임)·`paperFlipSfx.ts`(넘김음)를 합성으로 낸다.
 *
 * ## 계약
 * - **뮤트 키 공유**: `readSfxMuted`(챗 헤더 스위치와 같은 키). 부모가 끈 소리가 다른
 *   화면에서 되살아나지 않는다.
 * - **제스처 이후**: 브라우저 오토플레이 정책상 첫 터치 전에는 소리가 나지 않는다.
 *   제스처 밖에서 부르는 큐(그림 완성·앰비언트)는 그 전에 사용자가 이미 탭을 한
 *   화면에서만 울린다 — 그래도 안 나면 무음 통과(소리는 가산점).
 * - **실패는 전부 무음 통과**. 소리 때문에 화면이 죽는 일은 없다.
 * - 앰비언트만 정지 핸들을 돌려준다(루프라 끄는 쪽이 필수).
 */
// 상대경로 + .ts 확장 — node --test(ESM)가 이 모듈을 import할 수 있게(리포 관례)
import { readSfxMuted } from "./sfxCore.ts";

/** 마스터 볼륨 — 챗 mp3(0.55)와 게임(0.32) 사이. 낭독·BGM 위에 얹히므로 존재감만. */
const MASTER = 0.3;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = MASTER;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/**
 * 사용자 제스처 시점에 호출 — 이후의 **비-제스처 큐**(그림 완성 ⑥·대기 앰비언트 ⑦·결제 성공 ⑧)가
 * 울릴 수 있게 컨텍스트를 미리 만들어 둔다.
 *
 * 🔴 [검수 2026-08-03] 초안에선 이 함수가 **호출부 0건인 orphan**이었다. 헤더 주석은 "제스처
 * 이후"를 계약이라 적어 놓고 실제로는 아무도 부르지 않아, 챗을 거쳐 온 경로에서 다른 큐가
 * 우연히 컨텍스트를 만들어 준 덕에 동작하는 상태였다 — 책장에서 `/preview/:id`로 직행하면
 * (⑩ 미배선) 첫 붓소리·앰비언트가 통째로 죽는다. 그래서 **전역 오디오 언락과 한 몸으로 묶는다**:
 * `unlockAudioOnGesture`는 이미 챗·게임·미리보기의 첫 제스처마다 불리는 단일 관문이다.
 */
export function unlockUxSfx(): void {
  ensure();
}

interface ToneOpts {
  f: number;
  at?: number;
  dur?: number;
  vol?: number;
  type?: OscillatorType;
  /** 목표 주파수까지 지수 램프 — 통통 튀거나 떨어지는 느낌을 만든다. */
  bend?: number;
  /** 어택(초). 짧으면 타격, 길면 스며듦. */
  a?: number;
}

function tone(c: AudioContext, o: ToneOpts): void {
  const t = c.currentTime + (o.at ?? 0);
  const dur = o.dur ?? 0.3;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.f, t);
  if (o.bend) osc.frequency.exponentialRampToValueAtTime(o.bend, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.vol ?? 0.35, t + (o.a ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(master!);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** 종(bell) — 기음 + 배음 2개. 오르골·차임 계열의 공통 재료. */
function bell(c: AudioContext, o: { f: number; at?: number; dur?: number; vol?: number }): void {
  const v = o.vol ?? 0.32;
  const d = o.dur ?? 1.0;
  tone(c, { f: o.f, at: o.at, dur: d, vol: v });
  tone(c, { f: o.f * 2.4, at: o.at, dur: d * 0.4, vol: v * 0.25 });
  tone(c, { f: o.f * 4.1, at: o.at, dur: d * 0.18, vol: v * 0.1 });
}

/** 오르골 한 음 — 기음 + 3배음, 아주 빠른 어택. */
function musicBox(c: AudioContext, f: number, at: number, vol = 0.28, d = 0.9): void {
  tone(c, { f, at, dur: d, vol, a: 0.002 });
  tone(c, { f: f * 3, at, dur: 0.22, vol: vol * 0.15, a: 0.002 });
}

interface NoiseOpts {
  at?: number;
  dur?: number;
  vol?: number;
  ftype?: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
  a?: number;
}

function noise(c: AudioContext, o: NoiseOpts): void {
  const t = c.currentTime + (o.at ?? 0);
  const dur = o.dur ?? 0.2;
  const len = Math.ceil(c.sampleRate * dur) + 1;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = o.ftype ?? "bandpass";
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.from, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.vol ?? 0.25, t + (o.a ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master!);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** 모든 큐의 공통 진입 — 뮤트·컨텍스트·예외를 한 곳에서 처리한다. */
function play(fn: (c: AudioContext) => void): void {
  try {
    if (readSfxMuted(localStorage)) return;
  } catch {
    /* storage 차단 — 소리는 켜진 것으로 본다(기본값과 동일) */
  }
  const c = ensure();
  if (!c) return;
  try {
    fn(c);
  } catch {
    /* 무음 통과 */
  }
}

// ─────────────────────────────────────────────────────────────
// 확정 팔레트 (DESIGN §12) — 보드 후보 id를 주석에 남긴다
// ─────────────────────────────────────────────────────────────

/** ① 입장 로고음 = A "별가루 상승"(보드 ent-a) — 5음계 상승. 게임 포털음과 같은 가족. */
export function sfxAppEnter(): void {
  play((c) => {
    [523, 659, 784, 880, 1047].forEach((f, i) => tone(c, { f, at: i * 0.09, dur: 0.35, vol: 0.3 }));
    tone(c, { f: 2093, at: 0.45, dur: 0.8, vol: 0.12 });
  });
}

/** ② 힌트 카드 탭 = C "물방울"(보드 card-c) — 하강 플링크. 가장 자주 나는 소리. */
export function sfxCardTap(): void {
  play((c) => {
    tone(c, { f: 950, bend: 340, dur: 0.2, vol: 0.4 });
    tone(c, { f: 1900, bend: 680, dur: 0.14, vol: 0.1 });
  });
}

/** ③ 내 답 보내기 = C "방울 두 개"(보드 send-c) — 상승 플링크 ×2. */
export function sfxSend(): void {
  play((c) => {
    tone(c, { f: 880, dur: 0.12, vol: 0.35 });
    tone(c, { f: 1320, at: 0.09, dur: 0.16, vol: 0.3 });
  });
}

/** ④ 친구(AI) 답 도착 = C "말풍선 팝(낮게)"(보드 rcv-c) — 보내기와 방향 대비. */
export function sfxReceive(): void {
  play((c) => {
    tone(c, { f: 290, bend: 520, dur: 0.14, vol: 0.35 });
  });
}

/**
 * ⑤ 페이지 넘김의 **하프 이슬** = B "종이 + 하프 이슬"(보드 page-b)의 하프 성분만.
 *
 * ⚠️ 종이 성분은 여기서 만들지 않는다 — 이미 `paperFlipSfx.ts`가 3겹(마찰·결·착지)으로
 * 내고 있고 그쪽이 보드 원형보다 정교하다(2026-08-01 재설계). 보드에서 편집장이 지적한
 * "바람 쇳소리"는 **보드 원형**의 결함이지 라이브 넘김음이 아니었다. 그래서 교체가 아니라
 * **덧댐**이다 — 확정안 B가 A와 다른 지점은 종이 위에 얹힌 하프 두 방울뿐이다.
 */
export function sfxPageFlipDew(): void {
  play((c) => {
    musicBox(c, 784, 0.12, 0.1);
    musicBox(c, 1047, 0.24, 0.09);
  });
}

/** ⑥ 그림 완성 = B "붓 마무리"(보드 img-b) — 붓 스윕 + 따뜻한 화음이 스며듦. */
export function sfxImageReady(): void {
  play((c) => {
    noise(c, { from: 2400, to: 600, dur: 0.3, vol: 0.14 });
    [262, 330, 392].forEach((f) =>
      tone(c, { f, at: 0.15, dur: 0.9, vol: 0.17, a: 0.15, type: "triangle" }),
    );
  });
}

/** ⑧ 결제 성공(부모) = C "차임 2음(상행)"(보드 pay-c) — 솔→도. 짧고 신뢰감(토스 문법). */
export function sfxPaymentSuccess(): void {
  play((c) => {
    bell(c, { f: 784, dur: 0.5, vol: 0.3 });
    bell(c, { f: 1047, at: 0.16, dur: 0.9, vol: 0.3 });
  });
}

/** ⑨ 책 완성(아이 축하) = A "미니 팡파레"(보드 done-a) — 3음 팡파레 + 종. 여정 최대. */
export function sfxBookComplete(): void {
  play((c) => {
    [392, 523, 659].forEach((f, i) =>
      tone(c, { f, at: i * 0.14, dur: 0.13, vol: 0.16, type: "sawtooth" }),
    );
    [523, 659, 784].forEach((f) =>
      tone(c, { f, at: 0.45, dur: 0.7, vol: 0.13, type: "sawtooth" }),
    );
    bell(c, { f: 1047, at: 0.45, dur: 0.9, vol: 0.25 });
  });
}

/** ⑩ 책장 카드 탭(이어하기) = A "팡파레 마중"(보드 lib-a) — 재방문은 축제처럼. */
export function sfxLibraryResume(): void {
  play((c) => {
    [392, 523, 659, 784].forEach((f, i) =>
      tone(c, { f, at: i * 0.09, dur: 0.14, vol: 0.2, type: "sawtooth" }),
    );
    [523, 659, 784, 1047].forEach((f) =>
      tone(c, { f, at: 0.4, dur: 0.9, vol: 0.12, type: "sawtooth" }),
    );
    [1047, 1319, 1568, 2093].forEach((f, i) =>
      bell(c, { f, at: 0.42 + i * 0.09, dur: 0.9, vol: 0.2 }),
    );
  });
}

/**
 * ⑦ 생성 대기 앰비언트 = A "마법 가루 아르페지오"(보드 amb-a) — 5음계가 천천히 흩날린다.
 *
 * 유일한 **루프** 큐다. 한 사이클(15음 × 0.45s ≈ 6.75s)을 스케줄하고 타이머로 이어 붙인다 —
 * 대기가 얼마나 길지 모르기 때문(이미지 생성 수십 초). 반드시 정지 핸들을 잡아 둘 것:
 * 화면을 떠나며 끄지 않으면 **다음 화면까지 따라간다**.
 */
const AMBIENT_CYCLE_MS = 6750;
const AMBIENT_NOTES = [
  523, 659, 784, 1047, 880, 659, 587, 784, 523, 1047, 784, 659, 523, 587, 659,
];

export function startWaitAmbient(): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;
  const cycle = () => {
    if (stopped) return;
    play((c) => {
      AMBIENT_NOTES.forEach((f, i) => tone(c, { f, at: i * 0.45, dur: 0.8, vol: 0.11 }));
      tone(c, { f: 2093, at: 2.2, dur: 1, vol: 0.05 });
      tone(c, { f: 2349, at: 5.0, dur: 1, vol: 0.05 });
    });
  };
  cycle();
  try {
    timer = setInterval(cycle, AMBIENT_CYCLE_MS);
  } catch {
    /* 타이머 실패 = 1회만 울리고 끝 — 무해 */
  }
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
  };
}

/** 테스트·검수용 — 팔레트 전 큐의 이름과 호출부(문서 대조용). 런타임 미사용. */
export const UX_SFX_PALETTE = [
  "app-enter",
  "card-tap",
  "send",
  "receive",
  "page-flip-dew",
  "image-ready",
  "wait-ambient",
  "payment-success",
  "book-complete",
  "library-resume",
] as const;
export type UxSfxCue = (typeof UX_SFX_PALETTE)[number];
