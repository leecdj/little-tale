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
 *   ③ 선례 — 이 리포는 이미 `gameAudio.ts`(게임)를 합성으로 낸다.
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

/* 오르골 헬퍼(`musicBox`)는 ⑤ 넘김음의 하프 성분 전용이었고, ⑤가 종이 마찰로 바뀌며
   호출부가 0이 되어 지웠다(2026-08-05). 되살릴 땐 git 이력에 원형이 있다. */

/**
 * 필터된 노이즈 한 겹 — 종이·마찰 계열의 재료. (⑥ 붓 스윕과 함께 지웠다가 ⑤가 종이로
 * 돌아오며 되살렸다. 지금 호출부는 `sfxPageFlip` 하나다.)
 *
 * `hp`는 고정, `lp`는 스윕 — 이 직렬 조합이 밴드패스 하나보다 "종이 대역"을 잘 만든다.
 * 밴드패스 한 겹으로 냈던 옛 버전은 대역이 안 좁혀져 "치익"으로 들렸다(2026-08-01 판정).
 */
function burst(
  c: AudioContext,
  o: { at: number; dur: number; peak: number; hp: number; lpFrom: number; lpTo: number; a?: number },
): void {
  const t = c.currentTime + o.at;
  const src = c.createBufferSource();
  src.buffer = noise(c);

  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(o.hp, t);

  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(o.lpFrom, t);
  lp.frequency.exponentialRampToValueAtTime(o.lpTo, t + o.dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.peak, t + Math.min(o.a ?? 0.012, o.dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);

  src.connect(hp);
  hp.connect(lp);
  lp.connect(g);
  g.connect(master!);
  src.start(t);
  src.stop(t + o.dur + 0.02);
}

/** 화이트 노이즈 1회 생성 후 재사용 — 넘김마다 새로 만들면 GC 압력만 는다. */
let noiseBuffer: AudioBuffer | null = null;
function noise(c: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
  const len = Math.ceil(c.sampleRate * 0.5);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

/** ±ratio 랜덤 배율 — 같은 소리가 반복되면 기계로 들린다(15장을 넘기는 화면이다). */
function jitter(ratio: number): number {
  return 1 + (Math.random() * 2 - 1) * ratio;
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

/*
 * ① 입장 로고음("별가루 상승") — **폐지**(편집장 판정 2026-08-05).
 * 챗 진입 순간은 무대 BGM(테마별 곡)이 이미 열어 준다. 그 위에 5음계 상승이 겹쳐
 * 한 사건을 두 소리가 나눠 말했다 — ③④⑥을 뺀 것과 같은 사유(한 사건에 한 소리).
 * 함수째 지운다(호출부만 지우면 orphan producer가 남는다 — uxSfxWiring RETIRED 계약).
 * 되살릴 땐 git 이력에 원형 레시피가 있다.
 */

/**
 * ② 힌트 카드 탭 = C "물방울"(보드 card-c) — 하강 플링크. 가장 자주 나는 소리.
 *
 * 🔊 **크기만 3.1배**(편집장 판정 2026-08-03). 주파수·벤드·길이는 보드 원형 그대로다 —
 * 고른 소리는 그대로 두고 음량만 올린다. 이유: 실측에서 이 소리(−29.6dB)가 바로 앞의
 * **카드 등장음**(−20.8dB)보다 9dB 작았다. 아이가 **누른** 소리가 화면이 **뜬** 소리보다
 * 조용하면 "내가 했다"가 지워진다. 등장음을 −1.5dB 낮추고 이쪽을 올려 순서를 뒤집는다
 * (등장 −22.3 / 탭 −19.7, 실측 기준). 등장음 쪽 노브는 `sfxCore.SFX_VOLUME`.
 */
export function sfxCardTap(): void {
  play((c) => {
    tone(c, { f: 950, bend: 340, dur: 0.2, vol: 1.24 });
    tone(c, { f: 1900, bend: 680, dur: 0.14, vol: 0.31 });
  });
}

/*
 * ③ 내 답 보내기 · ④ 친구(AI) 답 도착 — **폐지**(편집장 판정 2026-08-03).
 * 한 턴에 네 소리(도착·등장·탭·보내기)가 겹쳐 대화가 소리로 덮였다. 남기는 쪽은
 * "아이가 한 행동"(②)과 "이야기가 쌓였다"(조각·완성)이고, 주고받는 사실 자체는
 * 화면(버블 등장)과 낭독이 이미 알린다. 되살릴 땐 git 이력에 원형 레시피가 있다.
 */

/**
 * ⑤ 페이지 넘김 = **실크 스와이프**(넘김음 보드 후보 ③, 편집장 청취 확정 2026-08-05).
 *
 * ## 무엇이 바뀌었나
 * 직전까지 이 자리는 **하프 두 음뿐**이었다(오르골 솔→도). 원래 확정안은 "종이 + 하프"였는데
 * 종이 합성(`paperFlipSfx.ts`)이 폐지되며 하프만 남았고, 그래서 넘김이 **책이 아니라
 * 알림처럼** 들렸다("책 넘기는 소리 이상해" — 편집장 2026-08-05). 후보 5안을 직접 듣고
 * 고른 것이 이 안이다.
 *
 * ## 왜 이 안인가 (고르지 않은 넷과의 차이)
 * 넘김음은 **한 번이 아니라 15번+** 울린다 — 본문 15장에 낱말놀이가 붙고, 아이는 앞뒤로
 * 오간다. 그래서 판정 기준이 "한 번 들을 때 그럴듯한가"가 아니라 "열다섯 번째에 거슬리지
 * 않는가"였다. 종이 3겹(①)·하프 결합(②)·보드북 착지(④)는 전부 **착지 타격**이 있어 존재감이
 * 크고, 바람(⑤)은 공기 스윕이 길다. 이 안은 **마찰 한 겹뿐 — 착지도 음도 없다.**
 *
 * ## 레시피 (보드 원형 그대로 — 임의 "개선" 금지)
 * ① 결(본체) 0.22s · hp 620 · lp 2400→780. 어택을 0.022s로 **늦춰** 타격을 없앤다
 *   (0.012s 기본값이면 스치는 게 아니라 치는 소리가 된다).
 * ② 겹 0.05s 뒤 0.11s · 더 위 대역(hp 1100). 종이가 한 장이 아니라 여러 겹임을 만든다.
 * 밝은 쪽을 일찍 자른다(lp 상한 2400) — 그 위가 남으면 옛 실패 모드인 "치익"이 된다.
 * 매 호출 ±8% 변주: 같은 파형이 15번 반복되면 종이가 아니라 기계로 들린다.
 */
export function sfxPageFlip(): void {
  play((c) => {
    const j = jitter(0.08);
    burst(c, { at: 0, dur: 0.22 * j, peak: 0.2, hp: 620, lpFrom: 2400 * j, lpTo: 780 * j, a: 0.022 });
    burst(c, {
      at: 0.05 * j,
      dur: 0.11 * j,
      peak: 0.07,
      hp: 1100,
      lpFrom: 3000 * j,
      lpTo: 1200 * j,
      a: 0.02,
    });
  });
}

/*
 * ⑥ 그림 완성("붓 마무리") — **폐지**(편집장 판정 2026-08-03).
 * 20장이 도착하는 화면에서 장식음이었고, 그림이 뜨는 것은 화면이 이미 말한다.
 * 폐지와 함께 PreviewStory의 400ms 디바운스 타이머도 사라진다(그 타이머는 이 소리만의 장치였다).
 */

/** ⑧ 결제 성공(부모) = C "차임 2음(상행)"(보드 pay-c) — 솔→도. 짧고 신뢰감(토스 문법). */
export function sfxPaymentSuccess(): void {
  play((c) => {
    bell(c, { f: 784, dur: 0.5, vol: 0.3 });
    bell(c, { f: 1047, at: 0.16, dur: 0.9, vol: 0.3 });
  });
}

/*
 * ⑨ 책 완성(해금 팡파레) — **폐지**(편집장 판정 2026-08-05).
 * 동화책 화면은 **배경음악만** 흐르는 곳이다. 결제 완료 순간엔 이미 컨페티(BookCelebration)와
 * 토스트가 사건을 말하고, 그 직전에 결제 성공음 ⑧이 부모 쪽에서 한 번 울린다 —
 * 팡파레는 같은 사건의 세 번째 화자였다. 함수째 지운다(RETIRED 계약, ① 주석 참조).
 */

/**
 * ⑩ 밀리를 잡았다 = **까꿍**(보드 후보 A, 편집장 청취 확정 2026-09-17).
 *
 * ## 언제 우나
 * 아이가 숨은 밀리를 **눌러서 잡은 순간**. 한 권에 **최대 다섯 번**, 그것도 아이가 누를 때만
 * — 루프가 아니고, 자동으로 울지 않는다(§12 「새 큐를 더할 땐 몇 번 우는가를 먼저 답할 것」).
 *
 * ## 이 화면에 소리를 얹은 이유 (§12 2026-08-05 판정과의 관계)
 * 그날 「동화책 화면 = 배경음악만」으로 ⑦⑨를 폐지하셨다. 그 판정 때 **숨은 밀리는 없었고**,
 * 폐지 사유는 ⑦ = 루프가 읽는 화면 위에서 수십 초를 울렸다 · ⑨ = 같은 사건의 세 번째 화자였다는
 * 것이었다. 이 큐는 **아이가 누른 결과**이고 이 사건의 **유일한 소리**다 — 「한 사건에 한 소리」를
 * 깨지 않는다. 편집장이 소리를 요청하고(2026-09-17) 후보 넷을 듣고 A를 골랐다.
 *
 * ## 레시피 (보드 원형 그대로 — 임의 "개선" 금지)
 * 두 음이 «까–꿍»으로 **올랐다 내린다.** 술래잡기에서 잡힌 쪽이 내는 소리이고, 화면의
 * 말풍선 「앗, 들켰다!」와 같은 말을 소리로 한 번 더 한다.
 * ① 720Hz에서 +240 올림 0.11s — «까»
 * ② 0.11s 뒤 1040Hz에서 −300 내림 0.17s — «꿍»
 * ③ 배음 2080Hz 0.09s, 아주 작게 — 두 음이 «말»로 들리게 붙인다
 *
 * 🔊 **크기**: 편집장 「더 크게」(2026-09-17). 청취 보드에서 들은 값보다 **한 단계 위**
 *    (피크 −8.5dBFS · 보드 −10.8의 1.3배). 카드 탭(②, −19.7)보다 확실히 크다 — 탭은
 *    고르는 동작이고 이쪽은 **잡은 결과**라 그 순서가 맞다.
 *    ⚠️ 음정·길이·엔벨로프는 그대로 두고 **음량만** 움직인다(§12). 이 값만 바꾸면 된다.
 */
export function sfxMilliCaught(): void {
  play((c) => {
    tone(c, { f: 720, bend: 240, dur: 0.11, vol: 1.169 });
    tone(c, { f: 1040, bend: -300, at: 0.11, dur: 0.17, vol: 1.104 });
    tone(c, { f: 2080, at: 0.11, dur: 0.09, vol: 0.208 });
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

/*
 * ⑦ 생성 대기 앰비언트("마법 가루 아르페지오") — **폐지**(편집장 판정 2026-08-05).
 * 팔레트 유일의 루프 큐였고, 하필 **배경음악이 깔린 화면 위에서** 수십 초를 함께 울렸다.
 * 동화책 화면의 소리 층은 배경음악 하나로 정리한다 — 기다림은 화면(조각 극장)이 말한다.
 * 루프였던 만큼 정지 핸들·cleanup 계약도 함께 사라진다(uxSfxWiring의 [루프 정지] 테스트).
 */

/**
 * 테스트·검수용 — 팔레트 전 큐의 이름과 호출부(문서 대조용). 런타임 미사용.
 * 2026-08-03 편집장 청취 정리로 10 → 7, 2026-08-05 입장음 ① 폐지로 6,
 * 같은 날 **동화책 화면 = 배경음악만** 판정으로 ⑦ 앰비언트·⑨ 팡파레가 빠져 4.
 * 2026-09-17 ⑩ 「밀리 잡은 소리」가 편집장 요청·청취로 들어와 **5**.
 * 뺀 여섯(app-enter·send·receive·image-ready·wait-ambient·book-complete)은 폐지이지
 * 미배선이 아니다 — 함수 자체가 없으므로 orphan producer가 남지 않는다.
 *
 * ⚠️ ⑩은 「동화책 화면 = 배경음악만」과 부딪히는 것처럼 보인다. 왜 그래도 넣었는지는
 *    `sfxMilliCaught` 머리말에 있다 — 읽는 비트가 아니라 **아이가 누르는 게임 비트**이고,
 *    그 사건의 유일한 소리이며, 루프가 아니라 한 권에 최대 다섯 번이다.
 */
export const UX_SFX_PALETTE = [
  "card-tap",
  "page-flip",
  "payment-success",
  "library-resume",
  "milli-caught",
] as const;
export type UxSfxCue = (typeof UX_SFX_PALETTE)[number];
