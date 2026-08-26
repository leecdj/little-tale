/**
 * turnAlign — 원테이크 오디오에서 **버블 경계 시각**을 찾는다 (순수, node:test 가능).
 *
 * 왜 필요한가 (ADR-0041 §5): 턴은 통짜로 합성하므로 버블이 어디서 시작하는지 오디오만 봐선
 * 모른다. 무음 탐지만으로도 안 된다 — 실측에서 버블 3개짜리 턴에 무음이 **4개** 잡혔다
 * (버블 *안쪽* 문장 쉼). 무음 중 아무 2개나 고르면 자막과 음성이 어긋난 채 나간다.
 *
 * 그래서 두 단계로 간다:
 *   ① STT 낱말 타임스탬프로 각 버블의 시작 낱말을 찾는다 (`offsetsFromWords`)
 *   ② 그 시각을 근처 무음 끝에 스냅한다 (`snapToSilence`) — 말이 시작되는 정확한 지점으로
 *
 * 🔴 **확신이 없으면 통째로 버린다**(null). 한 경계만 틀려도 그 뒤 버블이 전부 어긋나고,
 *    어긋난 자막은 «없는 것»보다 나쁘다. 버리면 프런트가 글자수 비례로 추정한다.
 */

/** 비교용 정규화 — 문장부호·공백을 지운다. STT는 부호를 제멋대로 찍으므로 글자만 남긴다. */
export function normalizeForAlign(text: string): string {
  return text.replace(/[^0-9a-zA-Z가-힣]/g, "");
}

export interface AlignWord {
  word: string;
  /** 초 */
  start: number;
}

/** 앵커 길이 — 몇 글자로 위치를 잡을지. 짧으면 오매칭, 길면 STT 오인식에 취약. */
const ANCHOR_CHARS = 6;
/** 앵커를 버블 안쪽으로 밀어 보는 간격 — 첫머리가 오인식돼도 뒷부분으로 잡는다. */
const ANCHOR_STRIDE = 2;

/**
 * STT 낱말 타임스탬프 → 각 버블의 시작 시각(초).
 *
 * 🔴 **앵커를 버블 안쪽으로 밀어 가며 찾는다** (2026-08-27 실측으로 고침).
 *    첫머리 고정 앵커는 STT 오인식 한 번에 무너진다 — 대본의 의성어 「낑낑」을 Whisper가
 *    「끼잉끼잉」으로 받아적자 앵커 «어낑낑풀숲에»가 통째로 안 맞아 그 턴의 오프셋이 다 날아갔다.
 *    (Gemini는 호출마다 다른 테이크를 내므로 같은 턴도 어떤 날은 되고 어떤 날은 안 됐다.)
 *    안쪽 앵커가 맞으면 **맞은 지점에서 앵커 위치만큼 되짚어** 버블 시작 낱말을 구한다 —
 *    글자 수는 어긋나도 낱말 경계는 대체로 살아남는다. 되짚기가 몇십 ms 늦어도 무해하다
 *    (늦게 뜨는 건 자연스럽고, 이르게 뜨는 것만 나쁘다 — snapToSilence 주석).
 *
 * 하나라도 못 찾거나 순서가 어긋나면 **전체를 버린다**. 부분적으로 맞는 오프셋은
 * 부분적으로 어긋난 자막이다.
 */
export function offsetsFromWords(
  bubbles: readonly string[],
  words: readonly AlignWord[],
): number[] | null {
  if (bubbles.length === 0 || words.length === 0) return null;
  if (bubbles.length === 1) return [0];

  // 낱말들을 정규화해 한 줄로 잇고, 각 글자가 어느 낱말에서 왔는지 기억한다.
  let stream = "";
  const charToWord: number[] = [];
  for (let w = 0; w < words.length; w++) {
    const n = normalizeForAlign(words[w].word);
    for (let c = 0; c < n.length; c++) charToWord.push(w);
    stream += n;
  }
  if (!stream) return null;

  const offsets: number[] = [0];
  let cursor = 0;
  for (let i = 1; i < bubbles.length; i++) {
    const norm = normalizeForAlign(bubbles[i]);
    if (!norm) return null;
    let startChar = -1;
    for (let k = 0; k + 1 <= norm.length - 1; k += ANCHOR_STRIDE) {
      const anchor = norm.slice(k, k + ANCHOR_CHARS);
      if (anchor.length < 3) break; // 너무 짧은 앵커는 오매칭이 난다
      const at = stream.indexOf(anchor, cursor);
      if (at < 0) continue;
      startChar = Math.max(cursor, at - k); // 앵커 위치만큼 되짚어 버블 머리로
      break;
    }
    if (startChar < 0) return null; // 어느 앵커도 못 찾았다 — 추정으로 넘긴다
    const start = words[charToWord[startChar]]?.start;
    if (typeof start !== "number" || !Number.isFinite(start)) return null;
    if (start <= offsets[i - 1]) return null; // 순서가 어긋났다
    offsets.push(start);
    cursor = startChar + 1;
  }
  return offsets;
}

export interface Silence {
  start: number;
  end: number;
}

/**
 * 경계를 근처 **무음 끝**으로 당긴다.
 *
 * STT가 주는 시각은 «말이 이미 시작된» 지점이라 몇십~몇백 ms 늦다(실측 0.18s·0.16s).
 * 무음 끝으로 당기면 글이 소리와 정확히 같이 뜬다.
 *
 * 🔴 **뒤로는 절대 안 민다.** 늦게 뜨는 건 자연스럽지만 이르게 뜨면 «아직 안 한 말이
 *    화면에 먼저» 나온다 — 그쪽이 훨씬 나쁘다. 그래서 후보는 `[t - tol, t]` 안의 무음 끝뿐이다.
 */
export function snapToSilence(
  offsets: readonly number[],
  silences: readonly Silence[],
  tolSec = 0.5,
): number[] {
  return offsets.map((t, i) => {
    if (i === 0) return 0; // 첫 버블은 항상 0
    // 후보 = [t - tol, t] 안에 끝나는 무음. 그중 t에 **가장 가까운** 것.
    // 앞 경계(원본 기준)보다 뒤여야 한다 — 스냅은 뒤로 안 밀므로 이걸로 단조성이 보장된다.
    const prev = offsets[i - 1] ?? 0;
    let best = t;
    let bestDist = Infinity;
    for (const s of silences) {
      if (s.end > t || s.end < t - tolSec || s.end <= prev) continue;
      const d = t - s.end;
      if (d < bestDist) {
        bestDist = d;
        best = s.end;
      }
    }
    return best;
  });
}

/**
 * ffmpeg `silencedetect`의 stderr → 무음 구간 (순수).
 *
 * ⚠️ 호출부는 `-v error`를 쓰면 안 된다 — silencedetect는 **info 레벨**로 찍혀서
 *    통째로 삼켜지고, 그러면 "무음이 0개"라는 잘못된 결론이 나온다(2026-08-27에 실제로 겪음).
 *
 * start만 있고 end가 없는 마지막 구간(파일 끝까지 무음)은 버린다 — 경계로 쓸 수 없다.
 */
export function parseSilences(stderr: string): Silence[] {
  const starts = [...stderr.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  return starts
    .map((start, i) => ({ start, end: ends[i] ?? NaN }))
    .filter((x) => Number.isFinite(x.end) && x.end > x.start);
}
